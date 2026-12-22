"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** How many times bigger the photo gets. */
const GROWTH = 2.5;

/**
 * A photo that grows under the mouse, around whatever it points at. The copy
 * already on the page grows at once. The full-size one is only fetched when
 * somebody looks closer, and sharpens it. Fingers have pinching for this.
 */
export function ProductZoom({ url, alt, className }: { url: string; alt: string; className?: string }) {
  const photo = useRef<HTMLImageElement>(null);
  const [near, setNear] = useState(false);
  const [at, setAt] = useState({ x: 0, y: 0 });
  /** The copy on the page, known once somebody has looked closer. */
  const [copy, setCopy] = useState<string>();

  function look(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const box = e.currentTarget.getBoundingClientRect();
    setAt({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height });
    setCopy(photo.current?.currentSrc);
    setNear(true);
  }

  // Moving the big layer by this share of itself keeps the spot under the
  // pointer where it was.
  const shift = 100 * (1 / GROWTH - 1);

  return (
    <div
      className={cn("relative cursor-zoom-in overflow-hidden rounded-card bg-paper-soft", className)}
      onPointerEnter={look}
      onPointerMove={look}
      onPointerLeave={() => setNear(false)}
    >
      <Image
        ref={photo}
        src={url}
        alt={alt}
        fill
        sizes="(min-width: 1280px) 683px, (min-width: 1024px) 54vw, 92vw"
        loading="eager"
        fetchPriority="high"
        className="object-cover"
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-0 top-0 bg-cover bg-center opacity-0 transition-opacity duration-150",
          near && "opacity-100",
        )}
        style={{
          width: `${100 * GROWTH}%`,
          height: `${100 * GROWTH}%`,
          transform: `translate(${shift * at.x}%, ${shift * at.y}%)`,
          backgroundImage: copy && `url("${url}"), url("${copy}")`,
        }}
      />
    </div>
  );
}
