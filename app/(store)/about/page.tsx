import type { Metadata } from "next";
import Image from "next/image";
import { PrintedKanji } from "@/components/printed-kanji";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About",
  description: "Two friends, one 3D printer, and the lamps that came out of it.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-12 lg:gap-16 lg:pt-20">
        <PrintedKanji className="w-[min(58vw,16rem)] text-navy-800 lg:col-span-5 lg:w-full lg:max-w-md" />
        <div className="lg:col-span-7">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">Katachi means form.</h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-soft">
            It began as two friends and a single 3D printer, learning what it takes to turn a digital
            model into something worth putting on a table. Every piece still goes out the way the first
            one did: numbered, packed by hand, with a handwritten note inside.
          </p>
        </div>
      </section>

      <div className="relative mt-20 aspect-[4/5] bg-night sm:mt-28 sm:aspect-[2/1]">
        <Image
          src="/about/layers.webp"
          alt="An illustration of a brass nozzle laying one glowing line of plastic on top of hundreds of others."
          fill
          loading="eager"
          sizes="(min-width: 640px) 100vw, 200vw"
          className="object-cover object-[68%_50%]"
        />
      </div>

      <section className="mx-auto grid max-w-7xl gap-12 px-6 pt-20 sm:px-8 sm:pt-28 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-display text-3xl leading-tight sm:text-4xl">You can see how it was made.</h2>
          <p className="mt-5 max-w-lg leading-relaxed text-ink-soft lg:text-lg">
            A printer builds a lamp from the table up, one thin layer on the last, hundreds of them
            before it&rsquo;s done. Look closely and you&rsquo;ll find every one. With the light off
            they&rsquo;re a texture. With the light on, they glow.
          </p>
        </div>
        <div>
          <h2 className="font-display text-3xl leading-tight sm:text-4xl">And who drew it.</h2>
          <p className="mt-5 max-w-lg leading-relaxed text-ink-soft lg:text-lg">
            Our first lamps are drawn by five designers whose work we admire, and you&rsquo;ll find
            their names beside them. We print them, and check each one by hand before it leaves us.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/products">See our lamps</ButtonLink>
            <ButtonLink href="/" variant="outline">
              Turn a name into one
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
