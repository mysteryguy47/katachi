import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ShownToggle } from "@/components/admin/shown-toggle";
import { StockEditor } from "@/components/admin/stock-editor";
import { ProductVisual } from "@/components/product-visual";
import { ButtonLink } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/session";
import { FIRST_FIVE } from "@/lib/data/first-five";
import { getProductsForOwner } from "@/lib/data/products";
import { SALE, saleOn, salePrice } from "@/lib/sale";
import { cn, formatINR, isUpcoming, photosOf } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProducts() {
  await requireAdmin();
  const products = await getProductsForOwner();
  const waiting = FIRST_FIVE.filter((lamp) => !products.some((product) => product.slug === lamp.slug));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Products</h1>
        <ButtonLink href="/admin/products/new">Add a product</ButtonLink>
      </div>
      {saleOn() && (
        <p className="mt-6 max-w-xl leading-relaxed text-ink-soft">
          The {SALE.name} is on. The shop takes {SALE.percent}% off every price by itself, until the end of {SALE.lastDay}, so keep
          the usual prices here.
        </p>
      )}

      {products.length > 0 && (
        <ul className="mt-9 divide-y divide-line border-y border-line">
          {products.map((product) => (
            <li key={product.id} className="grid grid-cols-[4.5rem_1fr] gap-x-5 gap-y-4 py-5 md:grid-cols-[4.5rem_1fr_9rem_9.5rem] md:items-center">
              <Link href={`/admin/products/${product.id}`} tabIndex={-1} aria-hidden className={cn(!product.isActive && "opacity-45")}>
                <ProductVisual image={photosOf(product)[0]} name={product.name} sizes="72px" className="aspect-[4/5] w-full" />
              </Link>
              <div className="min-w-0 self-center">
                <Link href={`/admin/products/${product.id}`} className="break-words font-display text-xl leading-tight hover:underline hover:underline-offset-4">
                  {product.name}
                </Link>
                <p className="mt-1 text-[15px] text-ink-soft">
                  {isUpcoming(product) ? "No price yet, so it says Coming soon" : formatINR(product.pricePaise)}
                  {!isUpcoming(product) && saleOn() && `, ${formatINR(salePrice(product.pricePaise))} in the sale`}
                </p>
                {product.stockQty < 0 && (
                  <p className="mt-1 text-sm text-red-600">
                    {-product.stockQty} sold that you don&rsquo;t have
                  </p>
                )}
              </div>
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:contents">
                <StockEditor id={product.id} name={product.name} stockQty={product.stockQty} />
                <ShownToggle id={product.id} name={product.name} shown={product.isActive} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {waiting.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-2xl leading-tight">{products.length === 0 ? "Start with the first five" : "Still to come from the first five"}</h2>
          <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
            These are on the home page, marked Coming soon. Add one with a price and it goes on sale there by itself. Our
            drawings stand in until you upload photos.
          </p>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {waiting.map((lamp) => (
              <li key={lamp.slug}>
                <Link href={`/admin/products/new?start=${lamp.slug}`} className="group block">
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-card">
                    <Image src={`/lamps/${lamp.slug}-on.webp`} alt="" fill sizes="(min-width: 1024px) 180px, 45vw" className="object-cover" />
                  </span>
                  <span className="mt-3 block text-[15px] group-hover:underline group-hover:underline-offset-4">Add {lamp.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
