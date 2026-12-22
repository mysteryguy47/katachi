"use client";

import { useOptimistic, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { changeStock } from "@/lib/actions/products";
import { cn } from "@/lib/utils";
import { PROBLEM, useChange } from "./use-change";

const STEP =
  "flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink disabled:pointer-events-none disabled:opacity-30";

/** How many there are. Saves by itself: tap, or type a number and leave the box. */
export function StockEditor({ id, name, stockQty }: { id: string; name: string; stockQty: number }) {
  const { problem, run } = useChange();
  const [stock, expect] = useOptimistic(stockQty, (now, by: number) => now + by);
  const [typed, setTyped] = useState<string | null>(null);
  const givenUp = useRef(false);

  const change = (by: number) => {
    if (by === 0) return;
    run(() => {
      expect(by);
      return changeStock(id, by);
    });
  };

  const finish = () => {
    const wanted = Number(typed);
    const usable = typed !== null && typed.trim() !== "" && Number.isInteger(wanted) && wanted >= 0 && wanted <= 9999;
    if (usable && !givenUp.current) change(wanted - stock);
    givenUp.current = false;
    setTyped(null);
  };

  return (
    <div>
      <div role="group" aria-label={`${name}, in stock`} className="flex w-fit items-center rounded-full border border-ink/20">
        <button type="button" aria-label="One fewer" disabled={stock <= 0} onClick={() => change(-1)} className={STEP}>
          <Minus className="h-4 w-4" />
        </button>
        <input
          inputMode="numeric"
          aria-label={`How many ${name}`}
          value={typed ?? stock}
          onFocus={(event) => {
            setTyped(String(stock));
            event.target.select();
          }}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== "Escape") return;
            givenUp.current = event.key === "Escape";
            event.currentTarget.blur();
          }}
          className={cn("h-11 w-12 bg-transparent text-center text-base tabular-nums", stock < 0 && typed === null && "text-red-600")}
        />
        <button type="button" aria-label="One more" onClick={() => change(1)} className={STEP}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <p role="alert" className={cn("mt-2", PROBLEM)}>
        {problem}
      </p>
    </div>
  );
}
