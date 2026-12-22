"use client";

import { useRef } from "react";
import { usePaintedLamp } from "./use-painted-lamp";

/** The opening scene with someone's own lamp in it, still, and words of the page's choosing. */
export function LampScene({ name, children }: { name: string; children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  usePaintedLamp(canvas, name, { slot, pixels: 700_000 });
  return (
    <section data-stage="still" className="relative isolate -mt-18 overflow-hidden bg-night text-paper">
      <canvas
        ref={canvas}
        role="img"
        aria-label={`A lamp in the form of ${name}`}
        className="absolute inset-0 -z-10 h-full w-full opacity-0 transition-opacity duration-1000"
      />
      <div className="mx-auto flex min-h-[92svh] max-w-7xl flex-col px-6 pb-12 pt-24 sm:px-8 wide:justify-center wide:py-24">
        <div className="wide:w-[44%]">{children}</div>
        <div ref={slot} className="mt-8 min-h-72 flex-1 wide:absolute wide:bottom-[8svh] wide:left-[48%] wide:right-0 wide:top-[13svh] wide:mt-0" />
      </div>
    </section>
  );
}
