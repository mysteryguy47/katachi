import { cn } from "@/lib/utils";
import { KANJI } from "@/components/brand-art";

export function Kanji({ className }: { className?: string }) {
  return (
    <svg viewBox={KANJI.viewBox} className={className} fill="currentColor" aria-hidden>
      <path d={KANJI.path} />
    </svg>
  );
}

/** The wordmark as it's printed on the note card. Takes the text colour around it. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <Kanji className="h-[1.3em] w-[1.3em]" />
      <span className="-mr-[0.42em] font-caps text-[1em] font-bold leading-none tracking-[0.42em]">
        KATACHI
      </span>
    </span>
  );
}
