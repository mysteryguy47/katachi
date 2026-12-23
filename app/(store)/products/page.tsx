import type { Metadata } from "next";
import { FilterSortBar } from "@/components/filter-sort-bar";
import { FirstFiveLamps } from "@/components/home/first-five";
import { WhileOnSale } from "@/components/price";
import { ProductCard } from "@/components/product-card";
import { getFirstFive, getProducts } from "@/lib/data/products";
import { SALE, saleOn } from "@/lib/sale";
import type { ProductCategory, ProductSort } from "@/lib/types";

export const metadata: Metadata = {
  title: "Lamps",
  description: "3D-printed lamps by designers we admire, made one at a time in India.",
  alternates: { canonical: "/products" },
};

const TITLES: Record<ProductCategory, string> = { lamps: "Lamps.", desks: "For the desk." };
const SORTS: ProductSort[] = ["featured", "newest", "price-asc", "price-desc"];

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  // The address bar can say anything; only act on what we know.
  const params = await searchParams;
  const sort = SORTS.find((s) => s === [params.sort].flat()[0]) ?? "featured";

  const all = await getProducts(sort);
  const categories = [...new Set(all.map((p) => p.category))];
  const category = categories.find((c) => c === [params.category].flat()[0]) ?? "all";
  const shown = category === "all" ? all : all.filter((p) => p.category === category);

  if (all.length === 0) {
    const lamps = await getFirstFive();
    return (
      <div className="pt-10 sm:pt-16">
        <div className="mx-auto max-w-7xl px-6 sm:px-8">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">Lamps.</h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
            {lamps.length === 5 ? "The shop opens with these five. Until then, each one has a switch." : "The shop opens soon."}
          </p>
          <OnSale />
        </div>
        <FirstFiveLamps lamps={lamps} eager />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">
        {category !== "all" ? TITLES[category] : categories.length > 1 ? "Everything we make." : TITLES[categories[0]]}
      </h1>
      <OnSale />
      {all.length > 1 && <FilterSortBar categories={categories} category={category} sort={sort} />}
      <h2 className="sr-only">In the shop now</h2>
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-14 lg:grid-cols-3">
        {shown.map((product, i) => (
          <ProductCard key={product.id} product={product} priority={i < 3} />
        ))}
      </div>
    </div>
  );
}

function OnSale() {
  return (
    <WhileOnSale whenMade={saleOn()}>
      <p className="mt-4 font-hand text-[1.375rem] leading-snug text-red-600">
        Flat {SALE.percent}% off everything for Christmas, until {SALE.lastDay}. It&rsquo;s already off the price.
      </p>
    </WhileOnSale>
  );
}
