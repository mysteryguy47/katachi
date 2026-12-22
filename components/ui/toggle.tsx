import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** An on/off switch: the same one the lamps on the home page have. */
export function Toggle({ label, className, ...input }: { label: string } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={cn("group/toggle inline-flex min-h-11 cursor-pointer select-none items-center gap-3 text-[15px]", className)}>
      <input type="checkbox" role="switch" className="peer sr-only" {...input} />
      <span
        aria-hidden
        className="relative h-7 w-12 shrink-0 rounded-full border border-ink/30 outline-offset-2 outline-ink transition-colors duration-300 group-has-checked/toggle:border-navy-800 group-has-checked/toggle:bg-navy-800 peer-focus-visible:outline-2"
      >
        <span className="absolute left-1 top-1/2 h-4.5 w-4.5 -translate-y-1/2 rounded-full bg-ink/45 transition-all duration-300 ease-settle group-has-checked/toggle:translate-x-5 group-has-checked/toggle:bg-paper" />
      </span>
      {label}
    </label>
  );
}
