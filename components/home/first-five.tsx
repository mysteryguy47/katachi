import Image from "next/image";
import Link from "next/link";
import { FIRST_FIVE, type FirstLamp } from "@/lib/data/first-five";
import type { Product } from "@/lib/types";
import { cn, formatINR, isUpcoming } from "@/lib/utils";

/**
 * Five lamps, each with a working switch. The switch is a real checkbox and
 * the light is CSS, so it works before (and without) any JavaScript.
 */
export function FirstFive({ products }: { products: Product[] }) {
  return (
    <section id="lamps" aria-labelledby="lamps-title" className="scroll-mt-10 overflow-x-clip pt-24 sm:pt-32">
      <div className="mx-auto max-w-7xl px-6 sm:px-8">
        <div className="lg:grid lg:grid-cols-2 lg:gap-16">
          <h2 id="lamps-title" className="font-display text-[clamp(2.25rem,9vw,3rem)] leading-[1.1] lg:text-[4rem]">
            The first five.
          </h2>
          <p className="mt-4 max-w-md text-balance text-ink-soft lg:text-lg lg:leading-relaxed">
            Drawn by five designers we admire, printed and finished by us, one at a time. Each one
            has a switch. Go on.
          </p>
        </div>
      </div>
      <FirstFiveLamps products={products} />
    </section>
  );
}

/** The five themselves, wherever they're shown. */
export function FirstFiveLamps({ products, eager }: { products: Product[]; eager?: boolean }) {
  return (
    <ul className="mx-auto mt-10 flex max-w-7xl snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 [scrollbar-width:none] sm:mt-16 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-16 sm:overflow-visible sm:px-8 lg:grid-cols-12 [&::-webkit-scrollbar]:hidden">
      {FIRST_FIVE.map((lamp, i) => (
        <li
          key={lamp.slug}
          className={cn(
            "w-[80vw] shrink-0 snap-center sm:w-auto",
            ["lg:col-span-7", "lg:col-span-5 lg:self-end", "lg:col-span-4", "lg:col-span-4", "lg:col-span-4"][i],
          )}
        >
          <Lamp
            lamp={lamp}
            product={products.find((p) => p.slug === lamp.slug)}
            eager={eager && i === 0}
            sizes={
              i === 0
                ? "(min-width: 1280px) 700px, (min-width: 1024px) 57vw, (min-width: 640px) 48vw, 80vw"
                : "(min-width: 1280px) 500px, (min-width: 1024px) 40vw, (min-width: 640px) 48vw, 80vw"
            }
          />
        </li>
      ))}
    </ul>
  );
}

function Lamp({ lamp, product, sizes, eager }: { lamp: FirstLamp; product?: Product; sizes: string; eager?: boolean }) {
  return (
    <div className="group/lamp">
      <label className="relative block cursor-pointer select-none">
        <input
          type="checkbox"
          role="switch"
          defaultChecked={lamp.startsLit}
          aria-label={`Light ${lamp.name}`}
          className="peer sr-only"
        />
        <span className="relative block aspect-[4/5] overflow-hidden rounded-card outline-offset-4 outline-ink in-[label:has(:focus-visible)]:outline-2">
          <Image
            src={`/lamps/${lamp.slug}-off.webp`}
            alt=""
            fill
            sizes={sizes}
            className="object-cover transition-opacity delay-150 duration-500 group-has-checked/lamp:opacity-0"
          />
          <Image
            src={`/lamps/${lamp.slug}-on.webp`}
            alt={lamp.alt}
            fill
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
            sizes={sizes}
            className="object-cover opacity-0 transition-opacity duration-700 ease-out group-has-checked/lamp:opacity-100"
          />
        </span>
        <span className="mt-5 flex items-start justify-between gap-6">
          <span>
            <span className="block font-display text-2xl leading-tight">{lamp.name}</span>
            <span className="mt-1.5 block text-[15px] leading-relaxed text-ink-soft">{lamp.line}</span>
          </span>
          <Switch />
        </span>
      </label>
      <p className="mt-3 flex items-baseline justify-between gap-4 text-sm text-ink-faint">
        <span>Designed by {lamp.designer}</span>
        {product ? (
          <Link href={`/products/${product.slug}`} className="py-1 text-ink underline underline-offset-4 hover:text-navy-700">
            {isUpcoming(product) ? "Coming soon" : formatINR(product.pricePaise)}
          </Link>
        ) : (
          <span className="py-1">Coming soon</span>
        )}
      </p>
    </div>
  );
}

function Switch() {
  return (
    <span
      aria-hidden
      className="relative mt-1 h-7 w-12 shrink-0 rounded-full border border-ink/30 transition-colors duration-300 group-has-checked/lamp:border-navy-800 group-has-checked/lamp:bg-navy-800"
    >
      <span className="absolute left-1 top-1/2 h-4.5 w-4.5 -translate-y-1/2 rounded-full bg-ink/45 transition-all duration-300 ease-settle group-has-checked/lamp:translate-x-5 group-has-checked/lamp:bg-glow group-has-checked/lamp:shadow-[0_0_14px_2px_var(--color-glow)]" />
    </span>
  );
}
