// Draws the browser-tab, home-screen and app icons: 形 in paper on navy.
// Run: node scripts/export-icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { KANJI } from "../components/brand-art.ts";

const root = path.join(import.meta.dirname, "..");
mkdirSync(path.join(root, "public/icons"), { recursive: true });

/** `room` is how much of the square the character fills, `corner` its rounding. */
function icon(room, corner, thicken = 0) {
  const [x, y, w, h] = KANJI.viewBox.split(/[\s,]+/).map(Number);
  const scale = (64 * room) / Math.max(w, h);
  const left = 32 - (x + w / 2) * scale, top = 32 - (y + h / 2) * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${64 * corner}" fill="#193a70"/><path transform="translate(${left.toFixed(3)} ${top.toFixed(3)}) scale(${scale.toFixed(4)})" d="${KANJI.path}" fill="#f7f7f3"${thicken ? ` stroke="#f7f7f3" stroke-width="${thicken}"` : ""}/></svg>`;
}
const png = (svg, size) => sharp(Buffer.from(svg), { density: 72 * Math.max(1, size / 64) * 2 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

// Tabs. A touch heavier and larger when tiny, so the strokes stay readable.
writeFileSync(path.join(root, "app/icon.svg"), icon(0.7, 0.2));
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(icon(s === 16 ? 0.82 : 0.74, 0.18, s === 16 ? 0.12 : 0.05), s)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size, at);
  header.writeUInt8(size, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync(path.join(root, "app/favicon.ico"), Buffer.concat([header, ...images]));

// Phones round the corners themselves, so these are full squares.
writeFileSync(path.join(root, "app/apple-icon.png"), await png(icon(0.58, 0), 180));
for (const size of [192, 512]) writeFileSync(path.join(root, `public/icons/icon-${size}.png`), await png(icon(0.58, 0), size));
console.log("icons written");
