import Link from "next/link";
import { Check } from "lucide-react";
import { LatePayments } from "@/components/admin/late-payments";
import { OrderList } from "@/components/admin/order-list";
import { TryButton } from "@/components/admin/try-button";
import { sendTest, tryPayment } from "@/lib/actions/orders";
import { requireAdmin } from "@/lib/auth/session";
import { getProductsForOwner } from "@/lib/data/products";
import { emailsOn } from "@/lib/email/send";
import { getOrdersByStatus, getOrderTotals } from "@/lib/orders/orders";
import { setupSteps } from "@/lib/setup";
import { formatINR } from "@/lib/utils";
import { paymentsAreTests, paymentsOpen } from "@/lib/zoho/payments";

const HEADING = "font-display text-2xl leading-tight";

export default async function AdminToday() {
  await requireAdmin();
  const [toDo, totals, products] = await Promise.all([
    getOrdersByStatus(["paid", "processing"]),
    getOrderTotals(),
    getProductsForOwner(),
  ]);
  const low = products.filter((p) => p.isActive && p.pricePaise > 0 && p.stockQty <= 2).sort((a, b) => a.stockQty - b.stockQty);
  const steps = setupSteps();
  const missing = steps.filter((step) => !step.done);

  return (
    <div className="space-y-16">
      <LatePayments />
      <section>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">
          {toDo.length === 0 ? "Nothing to print." : `${toDo.length} to print.`}
        </h1>
        <p className="mt-4 text-ink-soft">
          {totals.monthOrders === 0
            ? "No orders in the last 30 days."
            : `${totals.monthOrders} ${totals.monthOrders === 1 ? "order" : "orders"} in the last 30 days, ${formatINR(totals.monthPaise)} in all.`}
          {totals.count.shipped > 0 && ` ${totals.count.shipped} on the way.`}
        </p>
        {toDo.length > 0 && (
          <div className="mt-9">
            <OrderList orders={[...toDo].reverse()} />
          </div>
        )}
      </section>

      {low.length > 0 && (
        <section>
          <h2 className={HEADING}>Running low</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {low.map((product) => (
              <li key={product.id}>
                <Link href={`/admin/products/${product.id}`} className="flex justify-between gap-6 py-4 hover:underline hover:underline-offset-4">
                  <span className="min-w-0 break-words">{product.name}</span>
                  <span className={product.stockQty < 0 ? "text-red-600" : "text-ink-soft"}>
                    {product.stockQty > 0 ? `${product.stockQty} left` : product.stockQty === 0 ? "Sold out" : `${-product.stockQty} sold that you don’t have`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className={HEADING}>{missing.length === 0 ? "All the settings are in." : "Still to set up"}</h2>
        {paymentsAreTests && (
          <p className="mt-4 max-w-xl leading-relaxed text-red-600">
            Payments are in test mode. Orders go through, but no money moves. Take ZOHO_PAYMENTS_SANDBOX out of Vercel, and put in the real keys, to start selling.
          </p>
        )}
        {missing.length > 0 && (
          <>
            <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
              Each of these is a setting in Vercel, under Settings, Environment Variables. Redeploy after changing one.
            </p>
            <dl className="mt-6 divide-y divide-line border-y border-line">
              {missing.map((step) => (
                <div key={step.name} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[13rem_1fr]">
                  <dt>{step.name}</dt>
                  <dd className="min-w-0 break-words text-[15px] leading-relaxed text-ink-soft">{step.how}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {missing.length < steps.length && (
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-ink-soft">
            {steps.filter((step) => step.done).map((step) => (
              <span key={step.name} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-navy-700" aria-hidden />
                {step.name}
              </span>
            ))}
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-4">
          {paymentsOpen && <TryButton label="Try a payment" trying="Asking Zoho…" action={tryPayment} />}
          {emailsOn && <TryButton label="Send a test email" trying="Sending…" action={sendTest} />}
        </div>
      </section>
    </div>
  );
}
