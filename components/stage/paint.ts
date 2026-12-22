import { drawRows, type View } from "@/lib/form/draw";
import { formFromName } from "@/lib/form/form";

/** Let taps, scrolling and other drawing have a turn. */
const breathe = () =>
  new Promise<void>((go) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      go();
    };
    port2.postMessage(0);
  });

/** Pixels in the first picture, and the most there will be in the second. */
const QUICK = 340_000;
const FINE = 2_400_000;

/**
 * Draws a name's lamp into a canvas: quickly first, then again as sharp as the
 * screen. That's a few seconds' work for a slow phone, so it's done in small
 * pieces, and the canvas keeps what it had until each picture is whole.
 */
export async function paintLamp(
  canvas: HTMLCanvasElement,
  name: string,
  place: Pick<View, "shiftX" | "shiftY" | "fill">,
  signal: AbortSignal,
) {
  const box = canvas.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return;
  const scaleFor = (pixels: number) => Math.sqrt(pixels / (box.width * box.height));
  const fine = Math.min(window.devicePixelRatio || 1, 2, scaleFor(FINE));
  const quick = scaleFor(QUICK);
  const form = formFromName(name);

  for (const scale of quick < fine * 0.8 ? [quick, fine] : [fine]) {
    const width = Math.round(box.width * scale);
    const height = Math.round(box.height * scale);
    const rows = drawRows(form, { width, height, ...place });
    let rest = performance.now() + 8;
    let step = rows.next();
    while (!step.done) {
      if (performance.now() > rest) {
        await breathe();
        if (signal.aborted) return;
        rest = performance.now() + 8;
      }
      step = rows.next();
    }
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.putImageData(new ImageData(step.value, width, height), 0, 0);
    canvas.style.opacity = "1";
  }
}
