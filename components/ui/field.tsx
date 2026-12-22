import { useId, type ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// 16px text: anything smaller makes iPhones zoom in when the field is tapped.
const BOX =
  "h-13 w-full rounded-card border border-ink/20 bg-white/60 px-4 text-base text-ink outline-offset-0 transition-colors hover:border-ink/40 aria-invalid:border-red-600";

type Extras = { label: string; error?: string; hint?: string; aside?: React.ReactNode };

function Frame({ id, label, error, hint, aside, className, children }: Extras & { id: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm text-ink-soft">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={cn("mt-1.5 text-sm", error ? "text-red-600" : "text-ink-faint")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

const about = (id: string, { error, hint }: Extras) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error || hint ? `${id}-note` : undefined,
});

export function Field({ label, error, hint, aside, className, ...input }: Extras & ComponentProps<"input">) {
  const id = useId();
  const extras = { label, error, hint, aside };
  return (
    <Frame id={id} className={className} {...extras}>
      <input {...about(id, extras)} className={BOX} {...input} />
    </Frame>
  );
}

export function SelectField({ label, error, hint, aside, className, children, ...select }: Extras & ComponentProps<"select">) {
  const id = useId();
  const extras = { label, error, hint, aside };
  return (
    <Frame id={id} className={className} {...extras}>
      <span className="relative block">
        <select {...about(id, extras)} className={cn(BOX, "appearance-none truncate pr-11")} {...select}>
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" strokeWidth={1.5} />
      </span>
    </Frame>
  );
}

export function TextField({ label, error, hint, aside, className, ...textarea }: Extras & ComponentProps<"textarea">) {
  const id = useId();
  const extras = { label, error, hint, aside };
  return (
    <Frame id={id} className={className} {...extras}>
      <textarea {...about(id, extras)} className={cn(BOX, "h-auto py-3 leading-relaxed")} rows={5} {...textarea} />
    </Frame>
  );
}
