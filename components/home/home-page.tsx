import { ButtonLink } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { FirstFive } from "@/components/home/first-five";
import { NoteCard } from "@/components/home/note-card";
import { HomeStage } from "@/components/stage/home-stage";
import { WaveEdge } from "@/components/wave-edge";
import { FIRST_FIVE } from "@/lib/data/first-five";
import { getProducts } from "@/lib/data/products";

/** The home page, optionally opening on a name someone shared. */
export async function HomePage({ name }: { name?: string }) {
  const lamps = await getProducts();
  const alsoInShop = lamps.filter((p) => !FIRST_FIVE.some((lamp) => lamp.slug === p.slug)).slice(0, 4);

  return (
    <>
      <HomeStage initialName={name} />
      <div className="relative z-10 bg-paper pb-8">
        <WaveEdge className="text-paper" />
        <FirstFive products={lamps} />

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
