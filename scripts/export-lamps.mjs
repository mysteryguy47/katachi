// Turns the full-size renders in ~/Desktop/Katachi/art into the web versions
// in public/lamps. Run: node scripts/export-lamps.mjs [path to art folder]
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import sharp from "sharp";

const art = process.argv[2] ?? path.join(homedir(), "Desktop/Katachi/art");
const out = path.join(import.meta.dirname, "../public/lamps");
mkdirSync(out, { recursive: true });

const NIGHT = "#03060f";
const LAMPS = { lotus: "lotus", "the-wave": "the-wave", pebble: "stoned", "black-hole": "black-hole", pagoda: "pagoda" };

await Promise.all(
  Object.entries(LAMPS).flatMap(([slug, file]) =>
    ["", "-day"].map(async (time) => {
      const from = path.join(art, `${file}-hero${time}.png`);
      if (!existsSync(from)) return console.log("missing", path.basename(from));
      const to = path.join(out, `${slug}-${time ? "off" : "on"}.webp`);
      const image = sharp(from).resize(1440, 1800, { kernel: "lanczos3" });
      // The switched-off lamps keep their transparency and stand on the page itself.
      // The lit ones sit in the same blue-black night as the stage, not pure black.
      const lit = () =>
        image.removeAlpha().composite([
          { input: { create: { width: 1440, height: 1800, channels: 3, background: NIGHT } }, blend: "screen" },
        ]);
      const info = await (time ? image : lit())
        .webp({ quality: 86, alphaQuality: 88, effort: 6, smartSubsample: true })
        .toFile(to);
      console.log(path.basename(to), Math.round(info.size / 1024), "KB");
    }),
  ),
);
