import Image from "next/image";
import { Kanji } from "@/components/logo";
import type { ProductImage } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A product's photo or video. Without one, a quiet card with our mark on it. */
export function ProductVisual({
  image, name, sizes = "(min-width: 1024px) 40vw, 90vw", priority, className,
}: {
  image?: ProductImage;
  name: string;
  sizes?: string;
  /** Load straight away: it's on screen when the page opens. */
  priority?: boolean;
  className?: string;
}) {
  const box = cn("relative overflow-hidden rounded-card bg-paper-soft", className);

  if (image?.type === "video") {
    return (
      <div className={box}>
        <video src={`${image.url}#t=0.001`} controls playsInline preload="metadata" aria-label={image.alt || name} className="h-full w-full object-cover" />
      </div>
    );
  }
  if (image) {
    return (
      <div className={box}>
        <Image
          src={image.url}
          alt={image.alt || name}
          fill
          sizes={sizes}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          className="object-cover"
        />
      </div>
    );
  }
  return (
    <div role="img" aria-label={`${name}, photo coming`} className={cn(box, "flex items-center justify-center")}>
      <Kanji className="w-1/4 text-ink/20" />
    </div>
  );
}
