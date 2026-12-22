"use client";

import { useOptimistic } from "react";
import { Toggle } from "@/components/ui/toggle";
import { setShown } from "@/lib/actions/products";
import { cn } from "@/lib/utils";
import { PROBLEM, useChange } from "./use-change";

/** Whether customers can see it. Saves by itself. */
export function ShownToggle({ id, name, shown }: { id: string; name: string; shown: boolean }) {
  const { problem, run } = useChange();
  const [now, expect] = useOptimistic(shown);
  return (
    <div>
      <Toggle
        label={now ? "In the shop" : "Hidden"}
        aria-label={`Show ${name} in the shop`}
        checked={now}
        onChange={() =>
          run(() => {
            expect(!now);
            return setShown(id, !now);
          })
        }
      />
      <p role="alert" className={cn("mt-1", PROBLEM)}>
        {problem}
      </p>
    </div>
  );
}
