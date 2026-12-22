"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { usePaintedLamp } from "./use-painted-lamp";

/** A name's lamp, lit, as one still picture that fills its box. */
export function LampPicture({ name, className }: { name: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  usePaintedLamp(canvas, name, { pixels: 600_000 });
  return (
    <div className={cn("overflow-hidden rounded-card bg-night", className)}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`A lamp in the form of ${name}`}
        className="h-full w-full opacity-0 transition-opacity duration-700"
      />
    </div>
  );
}
