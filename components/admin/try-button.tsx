"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Trial } from "@/lib/actions/orders";
import { PROBLEM, useChange } from "./use-change";

/** Tries one of the shop's connections, and says how it went, below all the buttons beside it. */
export function TryButton({ label, trying, action }: { label: string; trying: string; action: () => Promise<Trial> }) {
  const { pending, problem, run } = useChange();
  const [went, setWent] = useState<Extract<Trial, { ok: true }>>();
  const shown = !pending && !problem && went;
  return (
    <div className="contents">
      <Button variant="outline" disabled={pending} onClick={() => run(action, setWent)}>
        {pending ? trying : label}
      </Button>
      <div role="status" className="order-1 basis-full empty:hidden">
        {shown && (
          <p className="max-w-xl text-[15px] leading-relaxed text-ink-soft">
            {shown.message}{" "}
            {shown.link && (
              <a href={shown.link.href} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4">
                {shown.link.text}
              </a>
            )}
          </p>
        )}
      </div>
      <div role="alert" className="order-1 basis-full empty:hidden">
        {problem && <p className={`max-w-xl ${PROBLEM}`}>{problem}</p>}
      </div>
    </div>
  );
}
