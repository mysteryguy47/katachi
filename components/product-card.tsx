import Link from "next/link";
import { Price } from "@/components/price";
import { ProductVisual } from "@/components/product-visual";
import type { Product } from "@/lib/types";
import { isUpcoming, photosOf } from "@/lib/utils";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const upcoming = isUpcoming(product);
  const badge = upcoming ? "Coming soon" : product.available === 0 ? "Sold out" : product.isNew ? "New" : "";

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-card">
        <ProductVisual
          image={photosOf(product)[0]}
          name={product.name}
          priority={priority}
          sizes="(min-width: 1280px) 400px, (min-width: 1024px) 31vw, 47vw"
          className="h-full w-full transition-transform duration-700 ease-settle group-hover:scale-[1.02]"
        />
        {badge && (
          <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink sm:left-4 sm:top-4">
            {badge}
          </span>
        )}
      </div>
      <h3 className="mt-4 font-display text-xl leading-tight sm:text-2xl">{product.name}</h3>
      <p className="mt-1.5 hidden text-[15px] leading-relaxed text-ink-soft sm:block">{product.tagline}</p>
      {!upcoming && (
        <p className="mt-2 text-[15px] text-ink">
          <Price product={product} />
        </p>
      )}
    </Link>
  );
}
