"use client";

import { sendEmailAgain } from "@/lib/actions/orders";
import { PROBLEM, useChange } from "./use-change";

type Letter = { kind: "confirmation" | "shipped"; name: string; sent: string };

/** Which letters the customer has had, and a way to send one again. */
export function OrderEmails({ id, letters }: { id: string; letters: Letter[] }) {
  const { pending, problem, run } = useChange();
  return (
    <>
      <ul className="space-y-2">
        {letters.map(({ kind, name, sent }) => (
          <li key={kind} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <span>
              {name} <span className="text-ink-faint">{sent || "hasn’t gone out"}</span>
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => sendEmailAgain(id, kind))}
              className="py-1 text-ink-soft underline underline-offset-4 hover:text-ink disabled:opacity-50"
            >
              {pending ? "Sending…" : sent ? "Send again" : "Send it"}
            </button>
          </li>
        ))}
      </ul>
      <p role="alert" className={`mt-3 ${PROBLEM}`}>
        {problem}
      </p>
    </>
  );
}
