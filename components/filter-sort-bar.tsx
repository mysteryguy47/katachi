"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { ProductCategory, ProductSort } from "@/lib/types";
import { cn } from "@/lib/utils";

type Shown = "all" | ProductCategory;

const LABELS: Record<Shown, string> = { all: "All", lamps: "Lamps", desks: "Desk" };
const SORTS: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
];

export function FilterSortBar({
  categories, category, sort,
}: {
  categories: ProductCategory[];
  category: Shown;
  sort: ProductSort;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const address = (next: { category?: Shown; sort?: ProductSort }) => {
    const query = new URLSearchParams();
    const c = next.category ?? category, s = next.sort ?? sort;
    if (c !== "all") query.set("category", c);
    if (s !== "featured") query.set("sort", s);
    return query.size ? `${pathname}?${query}` : pathname;
  };

  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
      {categories.length > 1 ? (
        <nav aria-label="Kind" className="flex gap-6">
          {(["all", ...categories] as const).map((c) => (
            <Link
              key={c}
              href={address({ category: c })}
              scroll={false}
              aria-current={c === category ? "page" : undefined}
              className={cn(
                "border-b py-2.5 text-[15px] transition-colors",
                c === category ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink",
              )}
            >
              {LABELS[c]}
            </Link>
          ))}
        </nav>
      ) : (
        <span />
      )}
      <label className="flex items-center gap-3 text-sm text-ink-soft">
        Sort by
        <span className="relative">
          <select
            value={sort}
            onChange={(e) => router.push(address({ sort: e.target.value as ProductSort }), { scroll: false })}
            className="h-11 appearance-none rounded-full border border-ink/20 bg-paper pl-4 pr-10 text-sm text-ink transition-colors hover:border-ink/40"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" strokeWidth={1.5} />
        </span>
      </label>
    </div>
  );
}
