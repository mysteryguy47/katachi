import { Minus, Plus } from "lucide-react";

const step =
  "flex h-13 w-12 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink disabled:pointer-events-none disabled:opacity-30";

/** One to `max`, a tap at a time. */
export function Stepper({
  value, max, onChange, label,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit shrink-0 items-center rounded-full border border-ink/20">
      <button type="button" aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)} className={step}>
        <Minus className="h-4 w-4" />
      </button>
      <span aria-live="polite" className="w-5 text-center font-medium tabular-nums">
        {value}
      </span>
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)} className={step}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
