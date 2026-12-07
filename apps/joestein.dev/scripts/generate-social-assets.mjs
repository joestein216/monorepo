import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { ImageResponse } = require("next/og");
const { createElement: h } = require("react");

// Fixed dimensions belong to exported artwork, not application layout. Embedded
// OFL fonts keep rasterization independent of host fonts and network access.
export async function generateSocialAssets({ root, sharp, ink, paper, muted, border }) {
  const config = JSON.parse(await readFile(path.join(root, "assets/brand/social-cards.json"), "utf8"));
  const { width, height } = config;
  const fonts = await Promise.all([
    ["Instrument Serif", "InstrumentSerif-Regular.ttf"], ["JetBrains Mono", "JetBrainsMono.ttf"],
  ].map(async ([name, file]) => ({ name, data: await readFile(path.join(root, "assets/brand/fonts", file)), weight: 400, style: "normal" })));
  const logo = `data:image/png;base64,${(await readFile(path.join(root, "public/brand/logo-dark.png"))).toString("base64")}`;
  const logoSize = await sharp(path.join(root, "public/brand/logo-dark.png")).metadata();
  const grid = Array.from({ length: 21 }, (_, i) => `<path d="M${i * 60} 0V${height}"/>`).join("")
    + Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i * 60}H${width}"/>`).join("");
  const background = `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${paper}"/><g stroke="${ink}" opacity=".04">${grid}</g></svg>`).toString("base64")}`;
  await mkdir(path.join(root, "public/social"), { recursive: true });
  for (const card of Object.values(config.cards)) {
    // Curated editorial artwork is already rendered. Copy the exact source
    // instead of reconstructing its typography and composition.
    if (card.source) {
      const source = path.join(root, card.source);
      const image = await sharp(source).metadata();
      if (image.format !== "png" || image.width !== width || image.height !== height || !(await sharp(source).stats()).isOpaque) {
        throw new Error(`Invalid curated social card: ${card.source}`);
      }
      await writeFile(path.join(root, "public", card.src), await readFile(source));
      continue;
    }
    const text = (value, style) => h("span", { style: { position: "absolute", ...style } }, value);
    const artwork = h("div", { style: { width, height, display: "flex", color: ink, background: paper, fontFamily: "JetBrains Mono" } },
      h("img", { src: background, alt: "", width, height, style: { position: "absolute", top: 0, left: 0 } }),
      text(card.eyebrow, { top: 64, left: 64, fontSize: 18, color: muted }),
      ...card.headline.map((line, index) => text(line, { top: 162 + index * 93, left: 64, fontSize: 84, fontFamily: "Instrument Serif" })),
      h("img", { src: logo, alt: "", width: Math.round(330 * logoSize.width / logoSize.height), height: 330, style: { position: "absolute", top: 124, left: 868 } }),
      text(card.footer, { top: 452, left: 64, fontSize: 16, color: muted }),
      h("div", { style: { position: "absolute", top: 505, left: 64, width: 1072, height: 1, background: border } }),
      text(config.siteName, { top: 543, left: 64, fontSize: 23 }),
      text(card.path === "/" ? "ASK · EXPLORE" : "READ · EXPLORE", { top: 549, right: 64, fontSize: 16, color: muted }),
    );
    const response = new ImageResponse(artwork, { width, height, fonts });
    await writeFile(path.join(root, "public", card.src), Buffer.from(await response.arrayBuffer()));
  }
}
