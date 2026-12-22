import { Kanji } from "@/components/logo";
import { cn } from "@/lib/utils";

/** 形, laid down from the table up in fine layers, the way everything here is made. */
export function PrintedKanji({ className }: { className?: string }) {
  return (
    <div role="img" aria-label="形, the Japanese character for form" className={cn("relative aspect-[10.05/9.85]", className)}>
      <Kanji className="printed h-full w-full" />
      <span aria-hidden className="printed-edge" />
    </div>
  );
}
