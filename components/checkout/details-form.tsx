"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { useCart } from "@/lib/cart";
import { detailsSchema, stateForPin, STATES, type Details, type DetailsInput } from "@/lib/orders/details";
import { UNBOXING } from "@/lib/orders/promises";
import { startedPaying } from "@/lib/orders/unfinished";
import type { CartLine } from "@/lib/types";
import { formatINR } from "@/lib/utils";

/** What we already know about whoever is signed in. */
export type Known = { fullName: string; email: string; accountEmail?: string } & Partial<Record<keyof DetailsInput, string>>;

type Props = {
  known: Known;
  lines: CartLine[];
  totalPaise: number;
  /** What became of their last payment, if there's something to say. */
  notice?: string;
};

export function DetailsForm({ known, lines, totalPaise, notice }: Props) {
  const router = useRouter();
  const { refresh } = useCart();
  const [paying, setPaying] = useState(false);
  const [problem, setProblem] = useState("");
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<DetailsInput, unknown, Details>({
    resolver: zodResolver(detailsSchema),
    defaultValues: { ...known, state: STATES.find((state) => state === known.state) },
  });

  useEffect(() => {
    // The Back button can bring this page back exactly as it was left, still waiting to leave.
    const shown = (event: PageTransitionEvent) => event.persisted && setPaying(false);
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  const stop = (message: string) => {
    setProblem(message);
    setPaying(false);
  };

  async function pay(details: Details) {
    setPaying(true);
    setProblem("");
    const wanted = lines.map(({ productId, qty }) => ({ productId, qty }));
    let response: Response;
    try {
      response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details, totalPaise, lines: wanted }),
      });
    } catch {
      return stop("We couldn’t reach the shop. Check your connection and try again.");
    }
    const order = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 409) await refresh();
      if (response.status === 401) router.refresh();
      return stop(order.error ?? "Something went wrong on our side, and nothing was charged. Please try again.");
    }
    startedPaying(order.orderNumber, wanted);
    window.location.assign(order.payAt); // Zoho's page, which sends them back to us
  }

  return (
    <form method="post" noValidate onSubmit={handleSubmit(pay)}>
      <fieldset disabled={paying} className="space-y-5">
        <legend className="mb-6 font-display text-3xl leading-tight">Where should it go?</legend>
        <Field label="Full name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Mobile number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint="For the courier."
            error={errors.phone?.message}
            {...register("phone")}
          />
          <Field label="Email" type="email" inputMode="email" autoComplete="email" hint="For your order updates." error={errors.email?.message} {...register("email")} />
        </div>
        <Field label="Address" autoComplete="address-line1" error={errors.addressLine1?.message} {...register("addressLine1")} />
        <Field label="Landmark, floor or area (optional)" autoComplete="address-line2" error={errors.addressLine2?.message} {...register("addressLine2")} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field
            label="PIN code"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={7}
            error={errors.pincode?.message}
            {...register("pincode", {
              // The PIN already says which state it is, so don't ask twice.
              onChange: (event) => {
                const state = stateForPin(event.target.value.replace(/\s/g, ""));
                if (state) setValue("state", state, { shouldValidate: true });
              },
            })}
          />
          <Field label="Town or city" autoComplete="address-level2" error={errors.city?.message} {...register("city")} />
          <SelectField label="State" autoComplete="address-level1" defaultValue="" error={errors.state?.message} {...register("state")}>
            <option value="" disabled>
              Choose
            </option>
            {STATES.map((state) => (
              <option key={state}>{state}</option>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <p role="alert" className="mt-7 leading-relaxed text-red-600 empty:hidden">
        {problem || (!paying && notice)}
      </p>
      <Button type="submit" size="lg" className="mt-8 w-full sm:w-auto sm:min-w-64" disabled={paying}>
        {paying ? "Taking you to pay…" : `Pay ${formatINR(totalPaise)}`}
      </Button>
      <p className="mt-5 max-w-md text-sm leading-relaxed text-ink-faint">
        You&rsquo;ll pay on Zoho Payments&rsquo; own page, where our name shows as BlackMonkey. We never see your card or
        bank details.
      </p>
      <div className="mt-8 max-w-md border-t border-line pt-6 text-sm leading-relaxed text-ink-soft">
        <p>
          <strong className="font-medium text-ink">{UNBOXING.title}</strong> {UNBOXING.how} {UNBOXING.why}
        </p>
        <p className="mt-3">
          Each piece is printed for its order, so please read our{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/shipping" className="underline underline-offset-4 hover:text-ink">
            shipping and returns
          </Link>{" "}
          first.
        </p>
      </div>
    </form>
  );
}
