import { useEffect, type RefObject } from "react";
import { measureLayout } from "./layout";
import { paintLamp } from "./paint";

/**
 * Keeps a canvas showing a name's lamp, drawn again only when its size
 * changes. With a slot the lamp stands there; without one, in the middle.
 */
export function usePaintedLamp(
  canvas: RefObject<HTMLCanvasElement | null>,
  name: string,
  { slot, pixels }: { slot?: RefObject<HTMLElement | null>; pixels?: number } = {},
) {
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    let drawing: AbortController | undefined;
    const draw = () => {
      const place = slot?.current
        ? measureLayout(el.getBoundingClientRect(), slot.current)
        : { shiftX: 0, shiftY: -0.04, fill: 0.68 };
      drawing = new AbortController();
      void paintLamp(el, name, place, drawing.signal, pixels);
    };
    const sizes = new ResizeObserver(() => {
      clearTimeout(timer);
      // Straight away the first time, then once a resize has settled.
      timer = setTimeout(draw, drawing ? 160 : 0);
      drawing?.abort();
    });
    sizes.observe(el);
    return () => {
      clearTimeout(timer);
      drawing?.abort();
      sizes.disconnect();
    };
  }, [canvas, name, slot, pixels]);
}
