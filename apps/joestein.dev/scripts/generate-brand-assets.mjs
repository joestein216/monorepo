import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { generateSocialAssets } from "./generate-social-assets.mjs";

// Next already ships Sharp for image processing; no app/runtime package needed.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const root = fileURLToPath(new URL("../", import.meta.url));
const css = await readFile(path.join(root, "app/globals.css"), "utf8");
function token(name) {
  const value = css.match(new RegExp(`${name}:\\s*(#[\\da-f]+);`, "i"))?.[1];
  if (!value) throw new Error(`Expected a concrete theme color for ${name}`);
  return value;
}
const ink = token("--color-ink"), paper = token("--color-page-surface"), light = token("--color-cover-ink");
const source = await readFile(path.join(root, "assets/brand/mark.svg"), "utf8");
const icons = path.join(root, "public/icons"), brand = path.join(root, "public/brand");
await Promise.all([mkdir(icons, { recursive: true }), mkdir(brand, { recursive: true })]);
const variant = color => source.replaceAll("currentColor", color);
await writeFile(path.join(icons, "favicon-light.svg"), variant(ink));
await writeFile(path.join(icons, "favicon-dark.svg"), variant(light));
// Materialize each operation: trim runs before resize in a Sharp pipeline.
// Combining them with square resizing would crop this deliberately tall mark.
async function trimmed(color) {
  const raster = await sharp(Buffer.from(variant(color))).resize(1536, 1536).png().toBuffer();
  return sharp(raster).trim({ background: "#00000000", threshold: 1 }).png().toBuffer();
}
const rasters = new Map([[ink, await trimmed(ink)], [light, await trimmed(light)]]);
const mark = rasters.get(ink);
const info = await sharp(mark).metadata();
const aspect = info.width / info.height;
async function square(size, color, background, maskable = false) {
  // Maskable artwork's whole bounding rectangle fits inside the central 40%
  // radius circle, rather than relying on any particular launcher crop.
  const height = Math.round(maskable ? size * 0.8 / Math.hypot(aspect, 1) : size * 0.88);
  const width = Math.round(height * aspect);
  const glyph = await sharp(rasters.get(color)).resize(width, height).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: glyph, gravity: "centre" }]).png().toBuffer();
}
const brandMetadata = {};
for (const [name, color] of [["light", light], ["dark", ink]]) {
  await sharp(rasters.get(color)).resize({ height: 512 }).png().toFile(path.join(brand, `logo-${name}.png`));
  const dimensions = await sharp(path.join(brand, `logo-${name}.png`)).metadata();
  brandMetadata[name] = { src: `/brand/logo-${name}.png`, width: dimensions.width, height: dimensions.height };
}
await writeFile(path.join(root, "assets/brand/metadata.json"), JSON.stringify(brandMetadata, null, 2) + "\n");
for (const size of [32, 48]) {
  for (const [theme, color] of [["light", ink], ["dark", light]]) {
    await writeFile(path.join(icons, `favicon-${theme}-${size}.png`), await square(size, color, "#00000000"));
  }
}
for (const size of [192, 512]) await writeFile(path.join(icons, `app-${size}.png`), await square(size, ink, paper));
await writeFile(path.join(icons, "app-maskable-512.png"), await square(512, ink, paper, true));
await writeFile(path.join(icons, "apple-touch-icon.png"), await square(180, ink, paper));

// Modern ICO readers support PNG-encoded entries. Keep a contrasting paper
// background for clients that do not select the theme-specific SVG links.
const sizes = [16, 32, 48], images = await Promise.all(sizes.map(size => square(size, ink, paper)));
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2); directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
images.forEach((image, index) => {
  const entry = 6 + index * 16;
  directory[entry] = sizes[index]; directory[entry + 1] = sizes[index];
  directory.writeUInt16LE(1, entry + 4); directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(image.length, entry + 8); directory.writeUInt32LE(offset, entry + 12);
  offset += image.length;
});
await writeFile(path.join(root, "app/favicon.ico"), Buffer.concat([directory, ...images]));
await writeFile(path.join(root, "app/manifest.webmanifest"), JSON.stringify({
  id: "/", name: "Joe Stein — Engineering Portfolio", short_name: "joestein.dev",
  description: "Joe Stein’s engineering experience, projects, and conversational portfolio.",
  lang: "en", start_url: "/", scope: "/", display: "standalone", background_color: paper, theme_color: token("--color-cover-surface"),
  icons: [
    { src: "/icons/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2) + "\n");
await generateSocialAssets({ root, sharp, ink, paper, muted: token("--color-ink-tech"), border: token("--color-border") });

// A committed reference point for every generated deliverable, not a runtime API.
const social = JSON.parse(await readFile(path.join(root, "assets/brand/social-cards.json"), "utf8"));
const assets = [
  ...Object.entries(brandMetadata).map(([theme, asset]) => ({ file: `public${asset.src}`, purpose: `Transparent ${theme}-ink brand mark` })),
  ...["light", "dark"].flatMap(theme => [
    { file: `public/icons/favicon-${theme}.svg`, purpose: `${theme} browser theme favicon` },
    ...[32, 48].map(size => ({ file: `public/icons/favicon-${theme}-${size}.png`, purpose: `${theme} theme raster favicon alternative` })),
  ]),
  { file: "app/favicon.ico", purpose: "Legacy/browser fallback: 16, 32 and 48px entries" },
  { file: "public/icons/apple-touch-icon.png", purpose: "Apple home-screen icon" },
  ...[192, 512].map(size => ({ file: `public/icons/app-${size}.png`, purpose: "Manifest app icon" })),
  { file: "public/icons/app-maskable-512.png", purpose: "Manifest maskable icon with safe-zone padding" },
  { file: "app/manifest.webmanifest", purpose: "App install metadata; no offline service worker" },
  ...Object.values(social.cards).map(card => ({ file: `public${card.src}`, purpose: `Open Graph / large summary card for ${card.path}`, alt: card.alt })),
];
for (const asset of assets) {
  asset.bytes = (await stat(path.join(root, asset.file))).size;
  if (/\.(png|svg)$/.test(asset.file)) {
    const info = await sharp(path.join(root, asset.file)).metadata();
    Object.assign(asset, { width: info.width, height: info.height, format: info.format });
  }
}
await writeFile(path.join(root, "assets/brand/inventory.json"), JSON.stringify({
  generator: "pnpm --filter joestein.dev brand:generate",
  sources: ["assets/brand/mark.svg", "app/globals.css", "assets/brand/social-cards.json", "assets/brand/fonts/",
    ...Object.values(social.cards).flatMap(card => card.source ? [card.source] : []),
  ],
  assets,
}, null, 2) + "\n");
console.log(`Generated ${assets.length} brand, icon, manifest, and social assets; inventory: assets/brand/inventory.json`);
