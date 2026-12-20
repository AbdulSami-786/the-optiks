// Creates WebP sizes for the images the storefront uses, plus a manifest the
// <Img> component reads. Run after adding photos:  npm run images:optimize
import { existsSync } from "node:fs";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const images = resolve(root, "public/images");
const out = resolve(images, "opt");
const WIDTHS = [480, 960];
const NAMED = ["men-eye.jpg", "woman-eye.jpg", "shop-1.jpg", "shop-3.jpg", "category-clear-lenses.jpg", "category-coloured-lenses.jpg"];
await mkdir(out, { recursive: true });

const lensDir = resolve(images, "lenses");
const sources = [
  ...(await readdir(images)).filter((f) => /^img.*\.jpe?g$/i.test(f) || NAMED.includes(f)),
  ...(existsSync(lensDir) ? (await readdir(lensDir)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `lenses/${f}`) : []),
].sort();

const manifest = {};
for (const file of sources) {
  const input = resolve(images, file);
  const { width, height } = await sharp(input).metadata();
  const key = file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const variants = [];
  for (const target of [...new Set(WIDTHS.map((w) => Math.min(w, width)))]) {
    const name = `${key}-${target}.webp`;
    const output = resolve(out, name);
    if (!existsSync(output) || (await stat(output)).mtimeMs < (await stat(input)).mtimeMs)
      await sharp(input).resize(target).webp({ quality: 82 }).toFile(output);
    variants.push([`/images/opt/${name}`, target]);
  }
  manifest[`/images/${file}`] = { width, height, variants };
}
await writeFile(resolve(root, "src/data/imageManifest.json"), JSON.stringify(manifest) + "\n");
console.log(`Optimised ${sources.length} images.`);
