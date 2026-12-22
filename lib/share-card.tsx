import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { KANJI } from "@/components/brand-art";
import { CARD_SIZE } from "@/lib/form/card";
import { drawLamp } from "@/lib/form/draw";
import { formFromName } from "@/lib/form/form";
import { emWidth } from "@/lib/form/width";

const [playfair, playfairCaps] = await Promise.all([
  readFile(join(process.cwd(), "assets/PlayfairDisplay-Regular.ttf")),
  readFile(join(process.cwd(), "assets/PlayfairDisplaySC-Bold.ttf")),
]);

/** Letters these fonts can draw. Any other script shows the lamp alone, and
    the link's title carries the name. */
const DRAWABLE = /^[A-Za-zÀ-ÖØ-öø-ÿŒœı'’ .-]+$/;

/**
 * The picture that appears when a link is shared: the name's own lamp, lit,
 * with the sentence it completes. A JPEG well under the size WhatsApp allows.
 */
export async function shareCard(name: string): Promise<Response> {
  const { width, height } = CARD_SIZE;
  const written = DRAWABLE.test(name);
  const picture = drawLamp(formFromName(name), {
    width, height, shiftX: written ? 0.46 : 0, shiftY: 0.02, fill: 0.82,
  });

  const words = await new ImageResponse(<Words name={written ? name : ""} />, {
    ...CARD_SIZE,
    fonts: [
      { name: "Playfair", data: playfair, weight: 400, style: "normal" },
      { name: "Playfair SC", data: playfairCaps, weight: 700, style: "normal" },
    ],
  }).arrayBuffer();

  const card = await sharp(picture, { raw: { width, height, channels: 4 } })
    .composite([{ input: Buffer.from(words) }])
    .removeAlpha()
    .jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(card), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=31536000" },
  });
}

function Words({ name }: { name: string }) {
  const size = Math.min(150, 590 / Math.max(1, emWidth(name)));
  return (
    <div
      style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
        padding: "64px 72px", color: "#f7f7f3", fontFamily: "Playfair",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", marginTop: 118 }}>
        {name && <div style={{ fontSize: 46, opacity: 0.9 }}>Light, in the form of</div>}
        {name && <div style={{ fontSize: size, lineHeight: 1.2, marginTop: 6 }}>{name}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center" }}>
        <svg width="34" height="34" viewBox={KANJI.viewBox} fill="#f7f7f3">
          <path d={KANJI.path} />
        </svg>
        <div style={{ marginLeft: 18, fontFamily: "Playfair SC", fontWeight: 700, fontSize: 26, letterSpacing: "0.42em" }}>KATACHI</div>
      </div>
    </div>
  );
}
