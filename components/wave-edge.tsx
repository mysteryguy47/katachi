import { cn } from "@/lib/utils";

const PITCH = 68;
const DEPTH = 22;
const WAVES = 100;

/** One continuous path, so there are no seams between repeats at any zoom. */
const PATH = (() => {
  const half = PITCH / 2;
  const reach = half * 0.3642; // the closest a Bézier comes to a sine
  let d = `M0 ${DEPTH}C${reach} ${DEPTH} ${half - reach} 0 ${half} 0`;
  for (let i = 1; i < WAVES * 2; i++) {
    const x = half * (i + 1);
    d += `S${x - reach} ${i % 2 ? DEPTH : 0} ${x} ${i % 2 ? DEPTH : 0}`;
  }
  return `${d}V${DEPTH + 2}H0Z`;
})();

/**
 * The edge of the note card, which is also the rim of a pleated lamp seen
 * from above. Sits on top of a section and takes its colour from `text-*`.
 */
export function WaveEdge({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-x-0 bottom-full -mb-px overflow-hidden", className)}
      style={{ height: DEPTH }}
    >
      <svg
        className="absolute left-1/2 top-0 max-w-none -translate-x-1/2"
        width={PITCH * WAVES}
        height={DEPTH + 2}
        fill="currentColor"
      >
        <path d={PATH} />
      </svg>
    </div>
  );
}
