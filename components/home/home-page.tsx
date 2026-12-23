import { ChristmasBanner } from "@/components/christmas/banner";
import { ButtonLink } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { FirstFive } from "@/components/home/first-five";
import { NoteCard } from "@/components/home/note-card";
import { HomeStage } from "@/components/stage/home-stage";
import { WaveEdge } from "@/components/wave-edge";
import { FIRST_FIVE } from "@/lib/data/first-five";
import { getFirstFive, getProducts } from "@/lib/data/products";
import { nightsLeft, saleOver } from "@/lib/sale";
import { isUpcoming } from "@/lib/utils";

/** The home page, optionally opening on a name someone shared. */
export async function HomePage({ name }: { name?: string }) {
  const [products, lamps] = await Promise.all([getProducts(), getFirstFive()]);
  const alsoInShop = products.filter((p) => !FIRST_FIVE.some((lamp) => lamp.slug === p.slug)).slice(0, 4);

  return (
    <>
      {/* A name someone shared is what they came to see. */}
      {!name && !saleOver() && (
        <ChristmasBanner whenMade={nightsLeft()} lamps={lamps} open={products.some((p) => !isUpcoming(p) && p.available > 0)} />
      )}
      <HomeStage initialName={name} />
      <div className="relative z-10 bg-paper pb-8">
        <WaveEdge className="text-paper" />
        <div id="lamps" className="scroll-mt-10">
          {lamps.length > 0 && <FirstFive lamps={lamps} />}
        </div>

        {alsoInShop.length > 0 && (
          <section aria-labelledby="shop-title" className="mx-auto max-w-7xl px-6 pt-28 sm:px-8 sm:pt-40">
            <div className="flex items-end justify-between gap-6">
              <h2 id="shop-title" className="font-display text-[clamp(2.25rem,9vw,3rem)] leading-[1.1]">
                In the shop.
              </h2>
              <ButtonLink href="/products" variant="link" className="px-0">
                See all
              </ButtonLink>
            </div>
            <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
              {alsoInShop.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}

        <NoteCard presetName={name} />
      </div>
    </>
  );
}
