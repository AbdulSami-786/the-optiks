// ============================================================
//  Contact lens catalogue importer (safe to run repeatedly)
//
//    node scripts/import-contact-lenses.mjs                     dry run from the saved snapshot
//    node scripts/import-contact-lenses.mjs --write             regenerate the catalogue
//    node scripts/import-contact-lenses.mjs --feed f.json       dry run from a new product feed export
//
//  Reads   data/contact-lenses/source-snapshot.json   supplier facts (never shipped to the browser)
//          data/contact-lenses/overrides.json         YOUR corrections, stock, powers (always win)
//          data/contact-lenses/published.json         which lenses the website shows, in order
//          public/images/lenses/<slug>.jpg|webp|png   authorised photos, optional <slug>-2, -3 ...
//  Writes  src/data/contactLenses.js, id-map.json, audit.csv, report.json, images-needed.csv
// ============================================================
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (p) => resolve(root, p);
const FILES = {
  snapshot: at("data/contact-lenses/source-snapshot.json"),
  overrides: at("data/contact-lenses/overrides.json"),
  published: at("data/contact-lenses/published.json"),
  idMap: at("data/contact-lenses/id-map.json"),
  audit: at("data/contact-lenses/audit.csv"),
  report: at("data/contact-lenses/report.json"),
  imagesNeeded: at("data/contact-lenses/images-needed.csv"),
  output: at("src/data/contactLenses.js"),
  imagesDir: at("public/images/lenses"),
};
const FIRST_ID = 1001; // frames keep 1-999
const args = process.argv.slice(2);
const write = args.includes("--write");
const feedPath = args.includes("--feed") ? args[args.indexOf("--feed") + 1] : null;
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

// ---------- 1. Feed -> snapshot (facts only, no marketing copy) ----------
const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&nbsp;|\u00a0/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
function readSpecs(html = "") {
  const text = decode(html.replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, ""));
  const specs = {};
  const labels = [
    [/^(?:lens )?material$/i, "material"],
    [/^water content$/i, "waterContent"],
    [/^base curve$/i, "baseCurve"],
    [/^(?:lens )?diameter$/i, "diameter"],
    [/^(?:modality|duration)$/i, "modality"],
    [/^power range$/i, "powerRange"],
  ];
  for (const line of text.split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = labels.find(([re]) => re.test(line.slice(0, i).trim()))?.[1];
    const value = line.slice(i + 1).replace(/\s+/g, " ").trim();
    if (key && value) specs[key] = value;
  }
  return specs;
}
function snapshotFromFeed(feed) {
  return {
    collection: "https://gabaoptical.com/collections/contact-lenses",
    retrieved: new Date().toISOString().slice(0, 10),
    products: feed.products.map((p) => ({
      handle: p.handle,
      title: p.title,
      url: `https://gabaoptical.com/products/${p.handle}`,
      tags: p.tags,
      variants: p.variants.map((v) => ({
        title: v.title,
        price: v.price,
        compareAtPrice: v.compare_at_price,
        available: v.available,
      })),
      imageCount: p.images.length,
      specs: readSpecs(p.body_html),
    })),
  };
}

// ---------- 2. Normalisation rules ----------
const BRANDS = [
  [/^acuity/i, "Acuity", "Clear"],
  [/^acuvue/i, "Acuvue", "Clear"],
  [/^avaira/i, "Avaira", "Clear"],
  [/^bausch/i, "Bausch & Lomb", "Clear"],
  [/^biomedic/i, "Biomedics", "Clear"],
  [/^flexcon/i, "Flexcon", "Clear"],
  [/^freshkon 58/i, "Freshkon", "Clear"],
  [/^hoya/i, "Hoya", "Clear"],
  [/^seed/i, "Seed", "Clear"],
  [/^visicon/i, "Visicon", "Clear"],
  [/^bella/i, "Bella", "Coloured"],
  [/^dahab/i, "Dahab", "Coloured"],
  [/^freshkon/i, "Freshkon", "Coloured"],
  [/^freshlook/i, "FreshLook Air Optix", "Coloured"],
  [/^joli/i, "Joli", "Coloured"],
  [/^optiano/i, "Optiano", "Coloured"],
];
const COLOR_WORDS = [
  [/\bbrown\b/i, "Brown"],
  [/\bgr[ae]y\b/i, "Grey"],
  [/\bgreen\b/i, "Green"],
  [/\bblue\b/i, "Blue"],
  [/\bhazel(nut)?\b/i, "Hazel"],
  [/\b(aqua|turqu[ao]ise)\b/i, "Turquoise"],
  [/\b(violet|amethyst)\b/i, "Violet"],
];
const TYPOS = [
  [/biomedices/i, "Biomedics"],
  [/turquaise/i, "Turquoise"],
];
const MATERIAL_TYPOS = { "Methafilon A": "Methafilcon A", "Fanfilcom A": "Fanfilcon A" };
const DURATIONS = [
  [/^daily/i, "Daily"],
  [/^monthly/i, "Monthly"],
  [/^(3|three) months/i, "Three months"],
  [/^(6|six) months/i, "Six months"],
  [/^yearly/i, "Yearly"],
];
const KEEP_UPPER = new Set(["UV", "DW", "N"]);
const slugify = (s) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/(^-+|-+$)/g, "");

function displayName(title) {
  let name = title.replace(/™/g, "").replace(/\s+/g, " ").trim();
  TYPOS.forEach(([re, to]) => (name = name.replace(re, to)));
  name = name
    .split(" ")
    .map((part) =>
      part.replace(/[A-Za-z]+/g, (w) => (KEEP_UPPER.has(w) ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    )
    .join(" ");
  return name.replace(/^Freshlook/, "FreshLook").replace(" Of ", " of ").replace(/\s*-\s*/, " – ");
}
const withUnit = (v, unit) => (v && /^\d+(\.\d+)?(mm)?$/i.test(v) ? `${Number(v.replace(/mm/i, "")).toFixed(1)} ${unit}` : v);

function photosFor(slug, files) {
  const re = new RegExp(`^${slug}(?:-(\\d+))?\\.(?:jpe?g|png|webp)$`, "i");
  return files
    .filter((f) => re.test(f))
    .sort((a, b) => Number(a.match(re)[1] || 1) - Number(b.match(re)[1] || 1))
    .map((f) => `/images/lenses/${f}`);
}

function normalise(src, identity, override, files) {
  const flags = [];
  const brandRow = BRANDS.find(([re]) => re.test(src.title));
  if (!brandRow) return { error: `No brand rule for "${src.title}"` };
  const [, brand, productType] = brandRow;

  const prices = [...new Set(src.variants.map((v) => Number(v.price)))];
  if (prices.length !== 1 || !Number.isInteger(prices[0]) || prices[0] <= 0)
    return { error: `Price needs review for "${src.title}": ${prices.join(", ")}` };

  const name = displayName(src.title);
  if (TYPOS.some(([re]) => re.test(src.title))) flags.push(`Source title spelling corrected from "${src.title}"`);

  // colour: source tag first, then an unambiguous colour word in the product name
  let colors = [];
  if (productType === "Coloured") {
    const tagged = src.tags.filter((t) => ["Brown", "Grey", "Green", "Blue"].includes(t));
    const named = COLOR_WORDS.filter(([re]) => re.test(src.title)).map(([, c]) => c);
    const basic = named.filter((c) => ["Brown", "Grey", "Green", "Blue"].includes(c));
    colors = tagged.length ? tagged : named;
    if (tagged.length && basic.length && !tagged.some((t) => basic.includes(t))) {
      colors = basic;
      flags.push(`Source colour tag "${tagged.join("/")}" contradicts the name; name used`);
    }
    if (/mix \d+ colors/i.test(src.title)) colors = ["Multicolour"];
    if (!colors.length) {
      colors = ["Other shades"];
      flags.push("Colour group not given by source; shade name only");
    }
  }

  const s = src.specs;
  const missing = ["material", "waterContent", "baseCurve", "diameter", "modality"].filter((k) => !s[k]);
  if (missing.length) flags.push(`Missing from source: ${missing.join(", ")}`);

  const pack = src.title.match(/\((\d+ pairs)\)/i)?.[1].toLowerCase() || src.title.match(/pack of \d+/i)?.[0] || (/mix 5 colors box/i.test(src.title) ? "5-colour box" : "");
  if (!pack) flags.push("Pack size not given by source");

  let duration = s.modality ? DURATIONS.find(([re]) => re.test(s.modality))?.[1] : "";
  if (s.modality && !duration) return { error: `Unknown modality "${s.modality}" for "${src.title}"` };
  if (src.handle === "avaira-vitality-pack-of-6") {
    duration = "Monthly";
    flags.push('Source says "6 Months" for the 6-pack but "Monthly" for the same single lens; Monthly used');
  }
  if (["acuvue-2", "acuvue-oasys"].includes(src.handle))
{
    duration = "";
    flags.push('Source says "Monthly" but the maker specifies two-week replacement; left blank, check the box');
  }

  let material = s.material || "";
  if (MATERIAL_TYPOS[material]) {
    flags.push(`Material spelling corrected from "${material}"`);
    material = MATERIAL_TYPOS[material];
  }
  if (/^Hydroxyethy /.test(material)) {
    flags.push(`Material spelling corrected from "${material}"`);
    material = material.replace("Hydroxyethy ", "Hydroxyethyl ");
  }
  const polymer = Number(material.match(/(\d+)%/)?.[1]);
  if (polymer && polymer + parseFloat(s.waterContent) !== 100)
    flags.push(`Source material (${material}) and water content (${s.waterContent}) do not add up`);
  if (s.baseCurve && !/\d/.test(s.baseCurve)) flags.push(`Base curve given only as "${s.baseCurve}"`);
  let baseCurve = withUnit(s.baseCurve, "mm");
  if (/8\.6\(-\) \/ 8\.8\(\s*\+?\s*\)/.test(baseCurve || "")) {
    baseCurve = "8.6 mm (minus powers) / 8.8 mm (plus powers)";
    flags.push('Source base curve reads "8.6(-) / 8.8( )"; plus sign assumed for 8.8, verify');
  }

  const compare = Number(src.variants[0].compareAtPrice) || null;
  if (compare && compare < prices[0]) flags.push(`Source compare-at price (${compare}) is below its selling price`);
  if (!s.powerRange) flags.push("Prescription powers not published in source feed");

  const specs = {
    ...(material && { material }),
    ...(s.waterContent && { waterContent: s.waterContent }),
    ...(baseCurve && { baseCurve }),
    ...(s.diameter && { diameter: withUnit(s.diameter, "mm") }),
  };
  const toric = /toric/i.test(src.title);
  const article = productType === "Clear" ? "a clear" : "a coloured";
  const kind = `${article} ${toric ? "toric " : ""}contact lens from ${brand}`;
  const facts = [
    duration && `${duration === "Daily" ? "daily disposable" : `${duration.toLowerCase()} replacement`}`,
    specs.waterContent && `${specs.waterContent} water content`,
    specs.diameter && `${specs.diameter} diameter`,
  ].filter(Boolean);
  const photos = photosFor(identity.slug, files);
  if (!photos.length) flags.push("Authorised product photo needed");

  const product = {
    id: identity.id,
    slug: identity.slug,
    name,
    brand,
    category: "Contact Lenses",
    productType,
    ...(toric && { focalType: "Toric" }),
    ...(duration && { duration }),
    colors,
    price: prices[0],
    compareAtPrice: null,
    description: `${name} is ${kind}${facts.length ? `: ${facts.join(", ")}` : ""}.`,
    ...(pack && { pack }),
    ...(s.powerRange && { powerRange: s.powerRange }),
    powers: [],
    specs,
    images: photos,
    inventory: "unverified",
    available: true,
    ...override,
  };
  if (!product.powers.every((p) => /^([+-]\d{1,2}\.(00|25|50|75)|0\.00)$/.test(p)))
    return { error: `Invalid power value in overrides for ${src.handle}` };
  return { product, flags, compare };
}

// ---------- 3. Run ----------
const snapshot = feedPath ? snapshotFromFeed(JSON.parse(readFileSync(resolve(feedPath), "utf8"))) : readJson(FILES.snapshot);
if (!snapshot) throw new Error("No snapshot found. Run once with --feed <file>.");
const overrides = readJson(FILES.overrides, {});
const idMap = readJson(FILES.idMap, {});
const published = readJson(FILES.published, []);
const photoFiles = existsSync(FILES.imagesDir) ? readdirSync(FILES.imagesDir) : [];
const previous = existsSync(FILES.output) ? (await import(pathToFileURL(FILES.output).href)).default : [];

const errors = [];
const dupes = snapshot.products.map((p) => p.handle).filter((h, i, a) => a.indexOf(h) !== i);
dupes.forEach((h) => errors.push(`Duplicate source handle: ${h}`));
Object.keys(overrides).filter((h) => !snapshot.products.some((p) => p.handle === h)).forEach((h) => errors.push(`Override for unknown handle: ${h}`));

published.filter((h) => !snapshot.products.some((p) => p.handle === h)).forEach((h) => errors.push(`Published handle not in snapshot: ${h}`));

let nextId = Math.max(FIRST_ID - 1, ...Object.values(idMap).map((v) => v.id)) + 1;
const slugs = new Set(Object.values(idMap).map((v) => v.slug));
const rows = [];
for (const src of snapshot.products) {
  if (!idMap[src.handle]) {
    const slug = slugify(displayName(src.title));
    if (slugs.has(slug)) { errors.push(`Duplicate slug: ${slug}`); continue; }
    slugs.add(slug);
    idMap[src.handle] = { id: nextId++, slug };
  }
  const result = normalise(src, idMap[src.handle], overrides[src.handle], photoFiles);
  if (result.error) errors.push(result.error);
  else rows.push({ src, ...result });
}

// The website shows only the published list; every other lens stays in the snapshot and audit.
const products = published.map((h) => rows.find((r) => r.src.handle === h)?.product).filter(Boolean);
const missingPhotos = products.filter((p) => !p.images.length).map((p) => p.slug);
if (write && missingPhotos.length) errors.push(`Published without a photo: ${missingPhotos.join(", ")}`);

const changes = { added: 0, updated: 0, unchanged: 0 };
for (const product of products) {
  const old = previous.find((p) => p.id === product.id);
  if (!old) changes.added++;
  else if (JSON.stringify(old) === JSON.stringify(product)) changes.unchanged++;
  else changes.updated++;
}

const tally = (get) => products.reduce((acc, p) => ([get(p)].flat().forEach((k) => (acc[k || "Not given"] = (acc[k || "Not given"] || 0) + 1)), acc), {});
const count = (re) => rows.filter((r) => r.flags.some((f) => re.test(f))).length;
const report = {
  sourceRetrieved: snapshot.retrieved,
  discovered: snapshot.products.length,
  processed: rows.length,
  published: products.length,
  errors,
  priceMatches: rows.filter((r) => r.product.price === Number(r.src.variants[0].price)).length,
  withPhotos: rows.filter((r) => r.product.images.length).length,
  withSourceVariants: rows.filter((r) => r.src.variants.length > 1).length,
  withVerifiedPowers: rows.filter((r) => r.product.powers.length).length,
  inventoryUnverified: rows.filter((r) => r.product.inventory === "unverified").length,
  sourceMarkedUnavailable: rows.filter((r) => !r.src.variants.some((v) => v.available)).length,
  missingSpecs: count(/^Missing from source/),
  missingPackSize: count(/^Pack size/),
  missingColourGroup: count(/^Colour group/),
  productType: tally((p) => p.productType),
  brand: tally((p) => p.brand),
  duration: tally((p) => p.duration),
  colour: tally((p) => p.colors),
  manualReview: rows
    .map((r) => ({ handle: r.src.handle, name: r.product.name, issues: r.flags.filter((f) => !/^(Pack size|Colour group|Prescription powers|Authorised)/.test(f)) }))
    .filter((r) => r.issues.length),
};
console.log(JSON.stringify({ ...report, manualReview: report.manualReview.length, changes }, null, 2));

if (errors.length) {
  console.error(`\n${errors.length} error(s): nothing written.`);
  process.exitCode = 1;
} else if (!write) {
  console.log("\nDry run only. Add --write to save.");
} else {
  const csv = (table) => "\ufeff" + table.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";
  const save = (file, text) => { if (!existsSync(file) || readFileSync(file, "utf8") !== text) writeFileSync(file, text); };
  const json = (v) => JSON.stringify(v, null, 2) + "\n";
  save(FILES.snapshot, json(snapshot));
  save(FILES.idMap, json(idMap));
  if (!existsSync(FILES.overrides)) save(FILES.overrides, "{}\n");
  save(FILES.report, json(report));
  save(
    FILES.output,
    "// GENERATED by scripts/import-contact-lenses.mjs - do not edit by hand.\n// Put corrections in data/contact-lenses/overrides.json, then run: npm run lenses:import\nconst contactLenses = [\n" +
      products.map((p) => `  ${JSON.stringify(p)},`).join("\n") +
      "\n];\n\nexport default contactLenses;\n"
  );
  save(FILES.audit, csv([
    ["On website", "ID", "Product", "Source title", "Brand", "Type", "Duration", "Colours", "GABA selling price", "The Optiks price", "Match", "GABA compare-at price", "GABA stock status (reference only)", "The Optiks inventory", "Photos", "Source URL", "Source read on", "Needs review"],
    ...rows.map(({ src, product: p, flags, compare }) => [published.includes(src.handle) ? "yes" : "", p.id, p.name, src.title, p.brand, p.productType, p.duration, p.colors.join(" / "), Number(src.variants[0].price), p.price, Number(src.variants[0].price) === p.price ? "yes" : "NO", compare, src.variants.some((v) => v.available) ? "available" : "sold out", p.inventory, p.images.length, src.url, snapshot.retrieved, flags.join("; ")]),
  ]));
  save(FILES.imagesNeeded, csv([
    ["Product", "Brand", "Save authorised photo as", "Source page for reference"],
    ...rows.filter((r) => !r.product.images.length).map(({ src, product: p }) => [p.name, p.brand, `public/images/lenses/${p.slug}.jpg`, src.url]),
  ]));
  console.log("\nCatalogue written.");
}
