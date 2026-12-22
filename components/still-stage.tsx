import { emWidth } from "@/lib/form/width";
import { cn } from "@/lib/utils";

/**
 * The opening scene, standing still, for the moments when there's nothing
 * else to show. The word gets its own lamp, drawn ahead of time by
 * scripts/export-stills.mjs, so this needs no JavaScript and can't fail.
 */
const PICTURES = {
  Lost: { wide: "wide:bg-[url(/lamps/lost-wide.webp)]", tall: "/lamps/lost-tall.webp" },
  Oops: { wide: "wide:bg-[url(/lamps/oops-wide.webp)]", tall: "/lamps/oops-tall.webp" },
};

export function StillStage({ word, title, children }: { word: keyof typeof PICTURES; title: string; children: React.ReactNode }) {
  return (
    <section data-stage="still" className={cn("relative isolate -mt-18 min-h-svh overflow-hidden bg-night bg-cover bg-center text-paper", PICTURES[word].wide)}>
      <div className="mx-auto flex min-h-svh max-w-7xl flex-col px-6 pb-10 pt-24 sm:px-8 wide:pt-[clamp(5rem,calc(38svh-6.5rem),27svh)]">
        <h1 className="sr-only">{title}</h1>
        <div className="flex flex-1 flex-col wide:w-[42%]">
          <div className="@container">
            <p aria-hidden className="font-display text-[clamp(1.5rem,6.4vw,2rem)] leading-tight text-paper/90 wide:text-[clamp(1.5rem,min(2.9vw,6.5svh),2.75rem)]">
              Light, in the form of
            </p>
            <p
              aria-hidden
              className="mt-2 font-display leading-[1.25] wide:mt-3"
              style={{ fontSize: `min(8.5rem, 23cqi, 24svh, ${(100 / (emWidth(word) + 0.2)).toFixed(2)}cqi)` }}
            >
              {word}
            </p>
          </div>
          {/* On a phone the lamp stands in whatever room the words leave it.
              It's 40% of the picture's height, so 230% makes it fill this box. */}
          <div aria-hidden className="relative -z-10 min-h-[clamp(9rem,28svh,15rem)] flex-1 wide:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- must work when nothing else does */}
            <img
              src={PICTURES[word].tall}
              alt=""
              loading="lazy" // so wide screens, which hide it, never fetch it
              className="absolute left-1/2 top-1/2 h-[230%] max-w-none -translate-x-1/2 -translate-y-1/2 mask-[linear-gradient(to_bottom,transparent,#000_22%_74%,transparent)]"
            />
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
