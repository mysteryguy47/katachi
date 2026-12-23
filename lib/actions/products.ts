"use server";

import { eq, inArray, like, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getBlobToken } from "@/lib/blob/token";
import { FIRST_FIVE } from "@/lib/data/first-five";
import { db } from "@/lib/db";
import { orderItems, products } from "@/lib/db/schema";
import { newProductSchema, productSchema, shelfSchema, type ProductDraft } from "@/lib/products/input";
import { change, Refusal, type Result } from "./change";

const id = z.uuid();
const GONE = "This product isn’t here any more. It may have been deleted in another tab.";

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  // The form checks the same rules first, so this is rarely seen.
  if (!result.success) throw new Refusal(result.error.issues[0].message);
  return result.data;
}

const toRow = ({ price, oldPrice, ...details }: z.output<typeof productSchema>) => ({
  ...details,
  pricePaise: price * 100,
  compareAtPaise: oldPrice ? oldPrice * 100 : null,
});

/** `start` is the one of the first five it's for, which it stays even under another name. */
export async function addProduct(draft: ProductDraft, start?: string) {
  return change(async () => {
    const { stockQty, isActive, ...details } = parse(newProductSchema, draft);
    const wanted = FIRST_FIVE.find((lamp) => lamp.slug === start || slugOf(lamp.name) === slugOf(details.name));
    const [added] = await db
      .insert(products)
      .values({ ...toRow(details), slug: await freeSlug(wanted?.slug ?? slugOf(details.name)), stockQty, isActive })
      .returning({ id: products.id });
    return added;
  });
}

/** Saves what a product says, never its stock, which may have sold meanwhile. */
export async function updateProduct(productId: string, draft: ProductDraft, discarded: string[]): Promise<Result> {
  return change(async () => {
    const [before] = await db.select({ images: products.images }).from(products).where(eq(products.id, parse(id, productId)));
    if (!before) throw new Refusal(GONE);
    const row = toRow(parse(productSchema, draft));
    await db.update(products).set({ ...row, updatedAt: new Date() }).where(eq(products.id, productId));
    const kept = new Set(row.images.map((image) => image.url));
    removeFiles([...before.images.map((image) => image.url), ...discarded].filter((url) => !kept.has(url)));
  });
}

/**
 * Adds to a product's stock, or takes away. A difference rather than a new
 * number, so a sale that happens at the same moment still counts.
 */
export async function changeStock(productId: string, by: number): Promise<Result> {
  return change(async () => {
    parse(id, productId);
    parse(z.number().int().min(-20_000).max(20_000), by);
    const changed = await db
      .update(products)
      // Taking away stops at zero, unless it's below that already.
      .set({ stockQty: sql`greatest(${products.stockQty} + ${by}, least(${products.stockQty}, 0))`, updatedAt: new Date() })
      .where(eq(products.id, productId))
      .returning({ id: products.id });
    if (changed.length === 0) throw new Refusal(GONE);
  });
}

export async function setShown(productId: string, shown: boolean): Promise<Result> {
  return change(async () => {
    const changed = await db
      .update(products)
      .set({ isActive: parse(shelfSchema.shape.isActive, shown), updatedAt: new Date() })
      .where(eq(products.id, parse(id, productId)))
      .returning({ id: products.id });
    if (changed.length === 0) throw new Refusal(GONE);
  });
}

/** Past orders keep the name, price and photo of what was bought. */
export async function deleteProduct(productId: string): Promise<Result> {
  const result = await change(async () => {
    const [gone] = await db.delete(products).where(eq(products.id, parse(id, productId))).returning({ images: products.images });
    if (gone) removeFiles(gone.images.map((image) => image.url));
  });
  if (result.ok) redirect("/admin/products");
  return result;
}

/* ------------------------------------------------------------------- parts */

/** "Black Hole" → "black-hole". */
const slugOf = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "piece"; // a name in another alphabet

/** The same, or "black-hole-2" if that's taken. */
async function freeSlug(base: string) {
  const rows = await db.select({ slug: products.slug }).from(products).where(like(products.slug, `${base}%`));
  const taken = new Set(rows.map((row) => row.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Deletes photos nothing shows any more, once the owner has their answer. */
function removeFiles(urls: string[]) {
  const token = getBlobToken();
  const ours = urls.filter((url) => URL.canParse(url) && new URL(url).hostname.endsWith(".blob.vercel-storage.com"));
  if (!token || ours.length === 0) return;
  after(async () => {
    try {
      const inOrders = await db.select({ url: orderItems.imageUrl }).from(orderItems).where(inArray(orderItems.imageUrl, ours));
      const unused = ours.filter((url) => !inOrders.some((row) => row.url === url));
      if (unused.length === 0) return;
      const { del } = await import("@vercel/blob");
      await del(unused, { token });
    } catch (error) {
      console.error("Couldn't delete old photos:", ours, error);
    }
  });
}
