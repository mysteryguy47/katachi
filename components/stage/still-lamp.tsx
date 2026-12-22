"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Chapters, isNarrow } from "./layout";
import { usePaintedLamp } from "./use-painted-lamp";

/**
 * The same lamp in the same light, worked out once per name instead of sixty
 * times a second, for browsers that can't run the live stage.
 */
export function StillLamp({
  name, root, slot,
}: {
  name: string;
  root: RefObject<HTMLElement | null>;
  slot: RefObject<HTMLDivElement | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  usePaintedLamp(canvas, name, slot);

  useEffect(() => {
    if (!root.current) return;
    const chapters = new Chapters(root.current);
    const read = () => chapters.read(isNarrow());
    const measure = () => {
      chapters.measure();
      read();
    };
    measure();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", measure);
    };
  }, [root]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`A lamp in the form of ${name}`}
      className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000"
    />
  );
}
