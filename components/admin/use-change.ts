"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";

type Outcome = { ok: true } | { ok: false; message: string };

/** Runs one change in the admin: waits for it, and says what went wrong if anything did. */
export function useChange() {
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState("");

  function run<T extends Outcome>(work: () => Promise<T>, then?: (result: Extract<T, { ok: true }>) => void) {
    setProblem("");
    start(async () => {
      try {
        const result = await work();
        if (result.ok) then?.(result as Extract<T, { ok: true }>);
        else setProblem(result.message);
      } catch (error) {
        unstable_rethrow(error); // a redirect, not a failure
        setProblem("That didn’t go through. Check your connection and try again.");
      }
    });
  }
  return { pending, problem, run };
}

/** Where a change reports what went wrong. */
export const PROBLEM = "text-sm leading-relaxed text-red-600 empty:hidden";
