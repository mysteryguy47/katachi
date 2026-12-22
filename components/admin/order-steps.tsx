"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { askZoho, moveTo, saveTracking } from "@/lib/actions/orders";
import type { OrderStatus } from "@/lib/db/schema";
import { BACK, NEXT, returnsStock, STATUS } from "@/lib/orders/status";
import type { Tracking } from "@/lib/orders/tracking";
import { PROBLEM, useChange } from "./use-change";

type Props = {
  id: string;
  status: OrderStatus;
  /** Who to say will get the email. Empty when emails aren't set up. */
  emailTo: string;
  tracking: Tracking;
  paymentId: string | null;
};

/** What can be done with an order from here, most likely first. */
export function OrderSteps({ id, status, emailTo, tracking, paymentId }: Props) {
  const { pending, problem, run } = useChange();
  const [open, setOpen] = useState<"" | "sending" | "tracking" | "ending">("");
  const next = NEXT[status];
  const back = BACK[status];
  const move = (to: OrderStatus, details?: Tracking) => run(() => moveTo(id, status, to, details), () => setOpen(""));

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {status === "pending_payment" && (
          <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => askZoho(id))}>
            {pending ? "Asking…" : "Ask Zoho if it’s paid"}
          </Button>
        )}
        {next.includes("processing") && (
          <Button size="lg" disabled={pending} onClick={() => move("processing")}>
            Start printing
          </Button>
        )}
        {next.includes("shipped") && (
          <Button
            size="lg"
            variant={status === "processing" ? "primary" : "outline"}
            disabled={pending}
            aria-expanded={open === "sending"}
            onClick={() => setOpen(open === "sending" ? "" : "sending")}
          >
            It&rsquo;s sent
          </Button>
        )}
        {next.includes("delivered") && (
          <Button size="lg" disabled={pending} onClick={() => move("delivered")}>
            It&rsquo;s arrived
          </Button>
        )}
        {status === "shipped" && (
          <Button size="lg" variant="outline" disabled={pending} aria-expanded={open === "tracking"} onClick={() => setOpen(open === "tracking" ? "" : "tracking")}>
            Change the tracking
          </Button>
        )}
        {next.includes("refunded") && (
          <Button size="lg" variant="outline" disabled={pending} aria-expanded={open === "ending"} onClick={() => setOpen(open === "ending" ? "" : "ending")}>
            {next.includes("cancelled") ? "Cancel or refund" : "Refund"}
          </Button>
        )}
      </div>

      {(open === "sending" || open === "tracking") && (
        <TrackingForm
          tracking={tracking}
          pending={pending}
          button={open === "tracking" ? "Save" : emailTo ? `Mark as sent and email ${emailTo}` : "Mark as sent"}
          onSave={(details) => (open === "tracking" ? run(() => saveTracking(id, details), () => setOpen("")) : move("shipped", details))}
        />
      )}

      {open === "ending" && (
        <div className="mt-6 max-w-xl border-l-2 border-line pl-5 leading-relaxed text-ink-soft">
          <p>
            Marking an order here doesn&rsquo;t move any money. To give it back, open{" "}
            <a href="https://payments.zoho.in" target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4">
              Zoho Payments
            </a>
            , find this payment and refund it in full. The order then marks itself as refunded.
          </p>
          {paymentId && (
            <p className="mt-3 flex flex-wrap items-center gap-3">
              <code className="break-all text-sm text-ink">{paymentId}</code>
              <CopyButton text={paymentId} label="Copy" size="sm" />
            </p>
          )}
          {returnsStock(status, "cancelled") && <p className="mt-3">Either way, its pieces go back into stock.</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {next.includes("cancelled") && (
              <Button variant="outline" disabled={pending} onClick={() => move("cancelled")}>
                Cancel the order
              </Button>
            )}
            <Button variant="outline" disabled={pending} onClick={() => move("refunded")}>
              I&rsquo;ve refunded it
            </Button>
          </div>
        </div>
      )}

      <p role="alert" className={`mt-4 ${PROBLEM}`}>
        {problem}
      </p>
      {back && (
        <p className="mt-4 text-sm text-ink-faint">
          Wrong button?{" "}
          <button type="button" disabled={pending} onClick={() => move(back)} className="tap underline underline-offset-4 hover:text-ink">
            Move it back to {STATUS[back].owner}
          </button>
        </p>
      )}
    </div>
  );
}

function TrackingForm({
  tracking, pending, button, onSave,
}: {
  tracking: Tracking;
  pending: boolean;
  button: string;
  onSave: (tracking: Tracking) => void;
}) {
  return (
    <form
      method="post"
      className="mt-6 grid max-w-2xl gap-5 border-l-2 border-line pl-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const value = (name: keyof Tracking) => String(form.get(name)).trim();
        onSave({ courier: value("courier"), trackingNumber: value("trackingNumber"), trackingUrl: value("trackingUrl") });
      }}
    >
      <Field label="Courier" name="courier" defaultValue={tracking.courier} placeholder="Delhivery" maxLength={60} autoComplete="off" />
      <Field label="Tracking number" name="trackingNumber" defaultValue={tracking.trackingNumber} maxLength={60} autoComplete="off" />
      <Field
        label="Tracking link"
        name="trackingUrl"
        type="url"
        inputMode="url"
        defaultValue={tracking.trackingUrl}
        placeholder="https://"
        hint="All three can be left empty if you’re delivering it yourself."
        autoComplete="off"
        className="sm:col-span-2"
      />
      <Button type="submit" size="lg" disabled={pending} className="h-auto min-h-14 whitespace-normal py-3 sm:col-span-2 sm:justify-self-start">
        {pending ? "Saving…" : button}
      </Button>
    </form>
  );
}
