// Draws the opening scene ahead of time: for visitors with JavaScript off, and
// for the "not found" and error pages, which must never depend on anything.
// Run: node scripts/export-stills.mjs
import path from "node:path";
import sharp from "sharp";
import { drawLamp } from "../lib/form/draw.ts";
import { formFromName } from "../lib/form/form.ts";

const out = path.join(import.meta.dirname, "../public/lamps");

// The same places the page itself stands the lamp on a laptop and a phone.
const WIDE = { width: 1920, height: 1200, shiftX: 0.48, shiftY: -0.04, fill: 0.73 };
const PHONE = { width: 780, height: 1688, shiftX: 0, shiftY: -0.296, fill: 0.37 };
// The other pages size the lamp to the room they have, so it sits in the middle.
const MIDDLE = { width: 1500, height: 1600, shiftX: 0, shiftY: 0, fill: 0.4 };

const PICTURES = {
  "still-wide": ["Noor", WIDE],
  "still-tall": ["Noor", PHONE],
  "lost-wide": ["Lost", WIDE],
  "lost-tall": ["Lost", MIDDLE],
  "oops-wide": ["Oops", WIDE],
  "oops-tall": ["Oops", MIDDLE],
};

for (const [file, [word, view]] of Object.entries(PICTURES)) {
  const { width, height } = view;
  const info = await sharp(drawLamp(formFromName(word), view), { raw: { width, height, channels: 4 } })
    .removeAlpha()
    .webp({ quality: 84, effort: 6, smartSubsample: true })
    .toFile(path.join(out, `${file}.webp`));
  console.log(`${file}.webp`, Math.round(info.size / 1024), "KB");
}
