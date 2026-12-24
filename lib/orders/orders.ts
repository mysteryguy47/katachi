import "server-only";
import { randomInt } from "node:crypto";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { orderItems, orders, orderStatusEnum, type Order, type OrderStatus } from "@/lib/db/schema";
import { getProductsByIds, isId } from "@/lib/data/products";
import { priceAt } from "@/lib/sale";
import { gstIncluded, photosOf } from "@/lib/utils";
import { openPayment, plain } from "@/lib/zoho/payments";
import type { Details } from "./details";
import { BACK, NEXT, returnsStock } from "./status";
import type { Tracking } from "./tracking";

/* ------------------------------------------------------------- placing one */

// No I, L, O, U, 0 or 1, so it can be read out over the phone.
const LETTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const newOrderNumber = () => `K${Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

type Wanted = { productId: string; qty: number };

/** More than anyone shopping would need, and few enough to stop a script. */
const MOST_AT_ONCE = 15;

/** How long a sale's price is still good for: time to finish typing an address. */
const GRACE = 20 * 60 * 1000;

type NewOrder = {
  userId: string;
  details: Details;
  wanted: Wanted[];
  /** What the shopper was told they'd pay. */
  shownTotalPaise: number;
  /** The address of the site they're on, which Zoho sends them back to. */
  origin: string;
};

/**
 * Opens an order and its payment. Prices and stock come from the database,
 * never from the browser; if they aren't what the shopper was shown, nothing
 * is created and we say so.
 */
export async function placeOrder({ userId, details, wanted, shownTotalPaise, origin }: NewOrder) {
  const found = await getProductsByIds(wanted.map((line) => line.productId));
  const chosen = wanted.flatMap(({ productId, qty }) => {
    const product = found.find((p) => p.id === productId);
    return product && product.usualPaise > 0 && product.available >= qty ? [{ product, qty }] : [];
  });
  const cost = (at: number) => {
    const lines = chosen.map(({ product, qty }) => ({ product, qty, each: priceAt(product.usualPaise, at) }));
    return { lines, totalPaise: lines.reduce((sum, { each, qty }) => sum + each * qty, 0) };
  };
  // If the sale ends while they're typing their address, they still get the price they were shown.
  const now = cost(Date.now()), before = cost(Date.now() - GRACE);
  const { lines, totalPaise } = before.totalPaise < now.totalPaise && before.totalPaise === shownTotalPaise ? before : now;
  if (lines.length !== wanted.length || totalPaise !== shownTotalPaise) return { problem: "changed" } as const;

  const unpaid = await db.$count(
    orders,
    and(eq(orders.userId, userId), eq(orders.status, "pending_payment"), sql`${orders.createdAt} > now() - interval '10 minutes'`),
  );
  if (unpaid >= MOST_AT_ONCE) return { problem: "busy" } as const;

  const orderNumber = newOrderNumber();
  const payment = await openPayment({
    orderNumber,
    amountPaise: totalPaise,
    description: `Katachi order of ${lines.map(({ product, qty }) => `${qty} ${plain(product.name) || "lamp"}`).join(" and ")}`.slice(0, 200),
    customer: { name: details.fullName, email: details.email, phone: details.phone },
    backTo: `${origin}/api/orders/${orderNumber}/back`,
  });

  // The order and its lines are saved together or not at all.
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(orders).values({
      id,
      orderNumber,
      userId,
      contactName: details.fullName,
      contactPhone: details.phone,
      contactEmail: details.email,
      shippingAddressLine1: details.addressLine1,
      shippingAddressLine2: details.addressLine2 || null,
      shippingCity: details.city,
      shippingState: details.state,
      shippingPincode: details.pincode,
      subtotalPaise: lines.reduce((sum, { product, qty }) => sum + product.usualPaise * qty, 0), // before any sale
      gstPaise: lines.reduce((sum, { product, qty, each }) => sum + gstIncluded(each * qty, product.gstRate), 0),
      shippingPaise: 0, // delivery is free
      totalPaise,
      paymentProvider: "zoho",
      gatewayOrderId: payment.id,
    }),
    db.insert(orderItems).values(
      lines.map(({ product, qty, each }) => ({
        orderId: id,
        productId: product.id,
        productName: product.name,
        imageUrl: photosOf(product)[0]?.url,
        unitPricePaise: each,
        qty,
        hsnCode: product.hsnCode,
        gstRate: product.gstRate,
      })),
    ),
  ]);
  return { orderNumber, payAt: payment.url } as const;
}

/* ------------------------------------------------------------ paying for it */

/**
 * Records a payment: the order is paid, takes the next number, and its pieces
 * leave the shelf. One statement, so all of it happens or none of it, and only
 * the first call does anything, however many reach us. Returns whether this
 * was that call.
 *
 * Stock can go below zero if two people pay for the last piece at the same
 * moment. That is deliberate: the money is real, and the owner sees "−1".
 */
export async function recordPayment(gatewayOrderId: string, paymentId: string | null) {
  const { rows } = await db.execute(sql`
    with paid as (
      update orders set
        status = 'paid', number = nextval('order_number_seq'), paid_at = now(), updated_at = now(),
        gateway_payment_id = ${paymentId}
      where gateway_order_id = ${gatewayOrderId} and status = 'pending_payment'
      returning id
    ), sold as (
      select product_id, sum(qty)::int as qty from order_items
      where order_id in (select id from paid) and product_id is not null
      group by product_id
    ), taken as (
      update products set stock_qty = stock_qty - sold.qty, updated_at = now()
      from sold where products.id = sold.product_id
    )
    select id from paid`);
  return rows.length > 0;
}

/* ------------------------------------------------------- everything after it */

/**
 * Moves an order along, or one step back. Refused if it isn't where the owner thought it was,
 * so two open tabs can't put the same stock back twice.
 */
export async function moveOrder(id: string, from: OrderStatus, to: OrderStatus, tracking: Partial<Tracking> = {}) {
  const forward = NEXT[from].includes(to);
  if (!forward && BACK[from] !== to) return false;
  const stamp = forward && { shipped: "shipped_at", delivered: "delivered_at", cancelled: "closed_at", refunded: "closed_at" }[to as string];
  const { rows } = await db.execute(sql`
    with moved as (
      update orders set
        status = ${to}::order_status, updated_at = now(),
        courier = coalesce(${tracking.courier ?? null}, courier),
        tracking_number = coalesce(${tracking.trackingNumber ?? null}, tracking_number),
        tracking_url = coalesce(${tracking.trackingUrl ?? null}, tracking_url)
        ${stamp ? sql.raw(`, ${stamp} = now()`) : sql``}
      where id = ${id} and status = ${from}::order_status
      returning id
    ), returned as (
      select product_id, sum(qty)::int as qty from order_items
      where ${returnsStock(from, to)} and order_id in (select id from moved) and product_id is not null
      group by product_id
    ), restocked as (
      update products set stock_qty = stock_qty + returned.qty, updated_at = now()
      from returned where products.id = returned.product_id
    )
    select id from moved`);
  return rows.length > 0;
}

/* ---------------------------------------------------------- looking them up */

export async function getOrder(orderNumber: string) {
  if (!hasDatabase) return undefined;
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber));
  if (!order) return undefined;
  return { order, items: await db.select().from(orderItems).where(eq(orderItems.orderId, order.id)) };
}

/** The order a payment at Zoho is for, by the payment we opened or the one that went through. */
export async function getOrderByPayment(at: { opened: string } | { paid: string }) {
  const match = "opened" in at ? eq(orders.gatewayOrderId, at.opened) : eq(orders.gatewayPaymentId, at.paid);
  const [order] = await db.select().from(orders).where(match);
  return order as Order | undefined;
}

/** A customer's orders, without the checkouts they never paid for. */
export async function getOrdersOf(userId: string) {
  if (!hasDatabase) return [];
  const paid = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), sql`${orders.status} <> 'pending_payment'`))
    .orderBy(desc(orders.createdAt));
  return withItems(paid);
}

/* ------------------------------------------------------------- the owner's */

const newestFirst = desc(sql`coalesce(${orders.paidAt}, ${orders.createdAt})`);

export async function getOrdersByStatus(statuses: OrderStatus[], limit = 200) {
  if (!hasDatabase) return [];
  return withItems(await db.select().from(orders).where(inArray(orders.status, statuses)).orderBy(newestFirst).limit(limit));
}

/** Finds orders by number, name, phone, email or tracking number. */
export async function findOrders(words: string) {
  if (!hasDatabase) return [];
  const like = `%${words.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = words.replace(/\D/g, "");
  const matches = [
    ilike(orders.contactName, like),
    ilike(orders.contactEmail, like),
    ilike(orders.orderNumber, like),
    ilike(orders.trackingNumber, like),
    ...(digits.length >= 4 ? [ilike(orders.contactPhone, `%${digits.slice(-10)}%`)] : []),
    ...(/^#?\d{1,9}$/.test(words) ? [eq(orders.number, Number(digits))] : []),
  ];
  return withItems(await db.select().from(orders).where(or(...matches)).orderBy(newestFirst).limit(50));
}

export async function getOrderForOwner(id: string) {
  if (!hasDatabase || !isId(id)) return undefined;
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  return order && (await withItems([order]))[0];
}

/** Checkouts from the last day that we never heard the end of. */
export async function getUnsettled() {
  return db
    .select()
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), sql`${orders.createdAt} > now() - interval '1 day'`))
    .orderBy(desc(orders.createdAt))
    .limit(30);
}

/** How many orders are at each step, and what the last 30 days brought in. */
export async function getOrderTotals() {
  const count = Object.fromEntries(orderStatusEnum.enumValues.map((status) => [status, 0])) as Record<OrderStatus, number>;
  if (!hasDatabase) return { count, monthOrders: 0, monthPaise: 0 };
  const recent = sql`${orders.paidAt} > now() - interval '30 days' and ${orders.status} not in ('cancelled', 'refunded')`;
  const rows = await db
    .select({
      status: orders.status,
      all: sql<number>`count(*)::int`,
      recent: sql<number>`(count(*) filter (where ${recent}))::int`,
      paise: sql<number>`coalesce(sum(${orders.totalPaise}) filter (where ${recent}), 0)::float8`,
    })
    .from(orders)
    .groupBy(orders.status);
  for (const row of rows) count[row.status] = row.all;
  return {
    count,
    monthOrders: rows.reduce((sum, row) => sum + row.recent, 0),
    monthPaise: rows.reduce((sum, row) => sum + row.paise, 0),
  };
}

async function withItems(list: Order[]) {
  if (list.length === 0) return [];
  const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, list.map((o) => o.id)));
  return list.map((order) => ({ order, items: items.filter((item) => item.orderId === order.id) }));
}

/** Where they had their last order sent, to save typing it again. */
export async function getLastDetails(userId: string) {
  if (!hasDatabase) return undefined;
  const [last] = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)).limit(1);
  return last && {
    fullName: last.contactName,
    phone: last.contactPhone,
    email: last.contactEmail,
    addressLine1: last.shippingAddressLine1,
    addressLine2: last.shippingAddressLine2 ?? "",
    city: last.shippingCity,
    state: last.shippingState,
    pincode: last.shippingPincode,
  };
}
