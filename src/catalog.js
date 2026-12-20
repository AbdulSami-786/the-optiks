// ============================================================
//  Everything the UI needs to know about categories, filters,
//  sorting and contact lens collections is DERIVED from the data.
//  Add a product and menus, filters and pages update on their own.
// ============================================================
import products, { categoryDetails } from "./data/index.js";

const unique = (list) => [...new Set(list.filter(Boolean))];
export const slugify = (s) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/(^-+|-+$)/g, "");

export const LENS_CATEGORY = "Contact Lenses";
export const isLens = (p) => p.category === LENS_CATEGORY;
export const lenses = products.filter(isLens);

export const getCategories = () => unique(products.map((p) => p.category));
export const getGenders = (category) =>
  unique(products.filter((p) => !category || p.category === category).map((p) => p.gender));

export const categoryUrl = (name) =>
  name === LENS_CATEGORY ? "/contact-lenses" : `/products?category=${encodeURIComponent(name)}`;
export const genderUrl = (name, category) =>
  `/products?${new URLSearchParams({ ...(category && { category }), gender: name })}`;
export const getColors = () => unique(products.map((p) => p.color)).sort();

export const productUrl = (p) => `/product/${p.slug || p.id}`;
export const productImages = (p) => (p.images?.length ? p.images : [p.image]).filter(Boolean);

export function getCategoryInfo(name) {
  const list = products.filter((p) => p.category === name);
  return { name, count: list.length, image: list[0] && productImages(list[0])[0], to: categoryUrl(name) };
}

// Homepage "Shop by category": Men/Women cards for frames, Clear/Coloured cards for
// contact lenses. Photos come from categoryDetails, otherwise
// /images/category-<category>-<name>.jpg, otherwise the neutral placeholder.
export function getCategoryGroups() {
  return getCategories().map((name) => {
    const custom = categoryDetails[name] || {};
    const card = (label, to) => ({
      key: label,
      label,
      to,
      image: custom.images?.[label] || custom.image || `/images/category-${slugify(name)}${label === name ? "" : `-${slugify(label)}`}.jpg`,
    });
    const cards =
      name === LENS_CATEGORY
        ? lensGroup("type").map((c) => card(c.label, c.url))
        : getGenders(name).map((g) => card(g, genderUrl(g, name)));
    return { name, cards: cards.length > 1 ? cards : [card(name, categoryUrl(name))] };
  });
}

// ---------- Contact lens collections (each one has its own URL) ----------
const DURATION_ORDER = ["Daily", "Monthly", "Three months", "Six months", "Yearly"];
const DURATION_LABEL = {
  Daily: "Daily disposable",
  Monthly: "Monthly",
  "Three months": "Three months",
  "Six months": "Six months",
  Yearly: "Yearly",
};
const present = (list, key, order) => {
  const values = unique(list.flatMap((p) => p[key]));
  return order ? order.filter((v) => values.includes(v)) : values.sort();
};

function buildLensCollections() {
  const list = [
    {
      path: "",
      group: "all",
      label: "All lenses",
      heading: "Contact lenses",
      text: "Discover premium clear and coloured contact lenses from trusted optical brands. Explore different colours, lens durations and prescription options.",
      match: () => true,
    },
  ];
  const add = (path, group, label, heading, match) =>
    list.push({ path, group, label, heading, match, text: `Compare ${heading.toLowerCase()} by price, replacement schedule and specification.` });

  for (const [type, slug] of [["Clear", "clear"], ["Coloured", "colored"]]) {
    const ofType = lenses.filter((p) => p.productType === type);
    if (!ofType.length) continue;
    add(slug, "type", `${type} lenses`, `${type} contact lenses`, (p) => p.productType === type);
    present(ofType, "duration", DURATION_ORDER).forEach((d) =>
      add(`${slug}/${slugify(d)}`, `${slug}-duration`, DURATION_LABEL[d], `${DURATION_LABEL[d]} ${type.toLowerCase()} lenses`, (p) => p.productType === type && p.duration === d)
    );
    if (ofType.some((p) => p.focalType === "Toric"))
      add(`${slug}/toric`, `${slug}-duration`, "Toric", `Toric ${type.toLowerCase()} lenses`, (p) => p.productType === type && p.focalType === "Toric");
  }
  const coloured = lenses.filter((p) => p.productType === "Coloured");
  present(coloured, "colors").forEach((c) =>
    add(`colored/${slugify(c)}`, "colour", c, `${c} contact lenses`, (p) => p.colors.includes(c))
  );
  present(lenses, "duration", DURATION_ORDER).forEach((d) =>
    add(slugify(d), "duration", DURATION_LABEL[d], `${DURATION_LABEL[d]} contact lenses`, (p) => p.duration === d)
  );
  present(lenses, "brand").forEach((b) => {
    const types = unique(lenses.filter((p) => p.brand === b).map((p) => p.productType));
    list.push({
      path: `brand/${slugify(b)}`,
      group: types.includes("Clear") ? "brand-clear" : "brand-colour",
      label: b,
      heading: `${b} contact lenses`,
      text: `See every ${b} lens we list, with prices and specifications.`,
      match: (p) => p.brand === b,
    });
  });
  return list.map((c) => ({ ...c, url: `/contact-lenses${c.path ? `/${c.path}` : ""}`, count: lenses.filter(c.match).length }));
}
export const lensCollections = buildLensCollections();
export const lensGroup = (group) => lensCollections.filter((c) => c.group === group);

// ---------- Filters ----------
const inOrder = (order) => (a, b) => order.indexOf(a) - order.indexOf(b);

export const FACETS = [
  { key: "category", label: "Category", get: (p) => [p.category] },
  { key: "gender", label: "Shop for", get: (p) => [p.gender] },
  { key: "type", label: "Lens type", get: (p) => [p.productType] },
  { key: "brand", label: "Brand", get: (p) => [p.brand] },
  { key: "color", label: "Colour", get: (p) => p.colors || [p.color] },
  { key: "duration", label: "Replacement", get: (p) => [p.duration], sort: inOrder(DURATION_ORDER) },
  { key: "focal", label: "Focal type", get: (p) => [p.focalType] },
];
const passes = (p, facet, picked) => !picked.length || facet.get(p).some((v) => picked.includes(v));

export function applyFilters(list, selected, q = "") {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((p) => {
    if (!FACETS.every((f) => passes(p, f, selected[f.key] || []))) return false;
    if (!tokens.length) return true;
    const hay = [p.name, p.model, p.brand, p.category, p.gender, p.color, p.colors?.join(" "), p.duration, p.productType, p.material, p.frameType, p.description]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

// Chip filters for a lens page: only those with at least two choices on that page
export const getLensFilters = (list) =>
  FACETS.filter((f) => ["brand", "color", "duration"].includes(f.key))
    .map((f) => ({ ...f, options: unique(list.flatMap(f.get)).sort(f.sort) }))
    .filter((f) => f.options.length > 1);

export function queryProducts({ category = "All", gender = "All", color = "All", q = "", sort = "featured" } = {}) {
  const selected = Object.fromEntries(Object.entries({ category, gender, color }).filter(([, v]) => v !== "All").map(([k, v]) => [k, [v]]));
  return sortProducts(applyFilters(products, selected, q), sort);
}

export const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
];
export function sortProducts(list, sort) {
  const by = {
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => b.id - a.id,
  }[sort];
  return by ? [...list].sort(by) : list;
}
// Same brand / gender first, then the same category, then anything else
export function getRelated(product, count = 4) {
  const score = (p) =>
    (p.category === product.category ? 4 : 0) +
    (product.brand && p.brand === product.brand ? 2 : 0) +
    (product.productType && p.productType === product.productType ? 1 : 0) +
    (product.gender && p.gender === product.gender ? 1 : 0);
  return products
    .filter((p) => p.id !== product.id && p.available)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count);
}
