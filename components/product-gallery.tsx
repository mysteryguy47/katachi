"use client";

import { useState } from "react";
import Image from "next/image";
import { Video } from "lucide-react";
import { ProductVisual } from "@/components/product-visual";
import { ProductZoom } from "@/components/product-zoom";
import type { ProductImage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const current: ProductImage | undefined = images[active] ?? images[0];

  return (
    <div>
      {current && current.type !== "video" ? (
        <ProductZoom
          url={current.url}
          alt={current.alt || name}
          className="aspect-square w-full"
        />
      ) : (
        <ProductVisual image={current} name={name} className="aspect-square w-full" />
      )}

      {images.length > 1 && (
        <div className="mt-4 grid grid-cols-5 gap-3">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              aria-label={`${img.type === "video" ? "Video" : "Photo"} ${i + 1} of ${images.length}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-card bg-paper-soft transition-opacity",
                i === active ? "ring-1 ring-ink ring-offset-2 ring-offset-paper" : "opacity-75 hover:opacity-100",
              )}
            >
              {img.type === "video" ? (
                <div className="flex h-full w-full items-center justify-center bg-navy-900">
                  <Video className="h-4 w-4 text-white/70" strokeWidth={1.5} />
                </div>
              ) : (
                <Image src={img.url} alt="" fill sizes="(min-width: 1024px) 8vw, 18vw" className="object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
