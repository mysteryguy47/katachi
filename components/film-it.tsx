import Link from "next/link";
import { KANJI } from "@/components/brand-art";
import { UNBOXING } from "@/lib/orders/promises";
import { cn } from "@/lib/utils";

/**
 * Asks people to film themselves opening the box. Refunds, replacements and
 * the warranty all depend on that video, so this goes wherever they'd see it
 * before the box is open.
 */
export function FilmIt({ className, link = true }: { className?: string; link?: boolean }) {
  return (
    <div className={cn("flex items-center gap-5 sm:gap-8", className)}>
      <Viewfinder className="w-22 shrink-0 sm:w-32" />
      <div className="min-w-0">
        <h2 className="font-display text-2xl leading-tight">{UNBOXING.title}</h2>
        <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-soft">
          {UNBOXING.how} {UNBOXING.why}
        </p>
        {link && (
          <Link href="/shipping" className="tap mt-3 inline-block text-[15px] underline underline-offset-4 hover:text-navy-700">
            Returns and warranty
          </Link>
        )}
      </div>
    </div>
  );
}

/** A sealed box, through a camera that's already recording. */
function Viewfinder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 108" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 20V9a5 5 0 0 1 5-5h11M100 4h11a5 5 0 0 1 5 5v11M116 88v11a5 5 0 0 1-5 5h-11M20 104H9a5 5 0 0 1-5-5V88" />
      <circle cx="17.5" cy="17.5" r="3.5" stroke="none" className="fill-red-600 motion-safe:animate-pulse" />
      <g className="text-navy-800">
        <path d="m60 28 30 13v30L60 84 30 71V41zM30 41l30 13 30-13M60 54v30" />
        <path d="m41.9 35.9 6.2-2.7 30 13v9l-6.2 2.7v-9z" className="fill-navy-100" />
        <path d="m71.9 48.9 6.2-2.7" />
        <path d={KANJI.path} transform="matrix(1 .433 0 1 45 62.5) scale(1.35) translate(-5.225 3.825)" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
