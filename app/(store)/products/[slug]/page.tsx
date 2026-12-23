import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { FilmIt } from "@/components/film-it";
import { Price, WhileOnSale } from "@/components/price";
import { ProductGallery } from "@/components/product-gallery";
import { ButtonLink } from "@/components/ui/button";
import { FIRST_FIVE } from "@/lib/data/first-five";
import { getProductBySlug, getProducts } from "@/lib/data/products";
import { SALE, saleOn } from "@/lib/sale";
import { SITE } from "@/lib/site";
import type { Product } from "@/lib/types";
import { formatDimensions, formatWeight, isUpcoming, photosOf } from "@/lib/utils";

// Made again within the hour, so a sale that ends leaves the page too.
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Page not found" };
  const photo = photosOf(product)[0]?.url;
  return {
    title: product.name,
    description: product.tagline,
    alternates: { canonical: `/products/${product.slug}` },
    ...(photo && { openGraph: { images: [photo] } }),
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();

  const upcoming = isUpcoming(product);
  const designer = FIRST_FIVE.find((lamp) => lamp.slug === product.slug)?.designer;
  const { length, breadth, height } = product.dimensions;
  const facts = [
    ["Designed by", designer],
    ["Material", product.material],
    ["Size", length && breadth && height ? formatDimensions(product.dimensions) : ""],
    ["Weight", product.weight.value ? formatWeight(product.weight) : ""],
    ["Printed in", "India"],
    ["Warranty", product.category === "lamps" ? "Six months" : ""],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <div className="mx-auto max-w-7xl px-6 pt-6 sm:px-8 sm:pt-12">
      {!upcoming && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(forSearch(product)).replace(/</g, "\\u003c") }}
        />
      )}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 lg:col-span-7">
          <ProductGallery images={product.images} name={product.name} />
          {product.isDrawn && (
            <p className="mt-4 text-sm leading-relaxed text-ink-faint">
              These pictures are our drawings of the design, lit and unlit. Photographs of it are on their way.
            </p>
          )}
        </div>

        <div className="min-w-0 self-start lg:sticky lg:top-26 lg:col-span-5">
          <h1 className="break-words font-display text-[clamp(2.25rem,9vw,3.5rem)] leading-[1.08]">{product.name}</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">{product.tagline}</p>

          {upcoming ? (
            <div className="mt-8 border-t border-line pt-7">
              <p className="max-w-md leading-relaxed text-ink-soft">
                Not ready yet. Write to us and we&rsquo;ll tell you the day it is.
              </p>
              <ButtonLink href="/contact" size="lg" className="mt-6">
                Write to us
              </ButtonLink>
            </div>
          ) : (
            <>
              <p className="mt-7 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span>
                  <Price product={product} className="font-display text-3xl" />
                </span>
                <span className="text-sm text-ink-faint">{SITE.gstin && "including GST, "}with free delivery</span>
              </p>
              <WhileOnSale whenMade={saleOn()}>
                <p className="mt-2 font-hand text-xl leading-snug text-red-600">
                  {SALE.percent}% off for Christmas, until {SALE.lastDay}.
                </p>
              </WhileOnSale>
              <div className="mt-7">
                <AddToCartButton product={product} />
              </div>
            </>
          )}

          <p className="mt-9 whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>

          <dl className="mt-9 border-t border-line text-[15px]">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 border-b border-line py-3.5">
                <dt className="shrink-0 text-ink-faint">{label}</dt>
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ))}
            {product.packagingIncludes.length > 0 && (
              <div className="flex justify-between gap-6 border-b border-line py-3.5">
                <dt className="shrink-0 text-ink-faint">In the box</dt>
                <dd className="min-w-0 text-right">
                  {product.packagingIncludes.map((row, i) => (
                    <span key={i} className="block break-words leading-relaxed">
                      {row.qty} × {row.item}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          {!upcoming && <FilmIt className="mt-9" />}
        </div>
      </div>
    </div>
  );
}

/** What search engines need to show the price and whether it's available. */
function forSearch(product: Product) {
  const url = `${SITE.url}/products/${product.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: photosOf(product).map((image) => new URL(image.url, SITE.url).href),
    url,
    brand: { "@type": "Brand", name: SITE.name },
    material: product.material,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: (product.pricePaise / 100).toFixed(2),
      ...(product.pricePaise < product.usualPaise && { priceValidUntil: new Date(SALE.until).toISOString() }),
      availability: `https://schema.org/${product.available > 0 ? "InStock" : "OutOfStock"}`,
      itemCondition: "https://schema.org/NewCondition",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "INR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
      },
    },
  };
}
