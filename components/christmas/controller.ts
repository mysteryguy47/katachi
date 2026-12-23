import { clamp } from "@/lib/form/math";
import { Town, type TownOptions } from "./town";

/**
 * Connects the page to the town: scrolling, the pointer, a changing window,
 * and rest when nobody is looking.
 */

export type TownParts = {
  /** The part of the page it's seen through. */
  screen: HTMLElement;
  /** As large as the whole picture, and where the picture is. */
  picture: HTMLElement;
  canvas: HTMLCanvasElement;
};

/** How much of the picture is in view, across: 0 is its left edge, 1 its right. */
export type InView = { from: number; to: number };

export type TownHandle = Pick<Town, "setLight" | "setNights" | "setStill" | "dispose">;

export async function mountTown(
  { screen, picture, canvas }: TownParts,
  options: TownOptions & { reducedMotion: boolean; onMeasure: (seen: InView) => void },
  signal: AbortSignal,
): Promise<TownHandle> {
  const town = await Town.create(canvas, options, signal);

  const measure = () => {
    const box = screen.getBoundingClientRect(), whole = picture.getBoundingClientRect();
    if (box.width === 0 || whole.width === 0) return;
    town.resize(box, whole, window.devicePixelRatio || 1);
    const from = (box.left - whole.left) / whole.width;
    options.onMeasure({ from, to: from + box.width / whole.width });
  };

  const scroll = () => {
    const { top, height } = screen.getBoundingClientRect();
    town.setLift(clamp(-top / height));
  };
  const look = (event: PointerEvent) => {
    if (event.pointerType === "mouse") town.look((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
  };

  let onScreen = true;
  const run = () => (onScreen && !document.hidden ? town.start() : town.stop());
  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    run();
  });
  const sizes = new ResizeObserver(measure);

  observer.observe(screen);
  sizes.observe(screen);
  sizes.observe(picture);
  document.addEventListener("visibilitychange", run);
  if (!options.reducedMotion) {
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", look, { passive: true });
  }
  measure();
  run();

  return {
    setLight: (lamp, on) => town.setLight(lamp, on),
    setNights: (nights) => town.setNights(nights),
    setStill: (still) => town.setStill(still),
    dispose: () => {
      observer.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", look);
      town.dispose();
    },
  };
}
