import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { priceAt, saleOn } from "@/lib/sale";
import { MAX_QTY, type Product, type ProductSort } from "@/lib/types";
import { FIRST_FIVE, type FirstLamp } from "./first-five";

type Row = typeof products.$inferSelect;

/**
 * What to show of it. Until there are photos, each of the first five has our
 * two drawings of it, lit and unlit.
 */
function pictures({ slug, name, images }: Row): Pick<Product, "images" | "isDrawn"> {
  const real = images.filter((image) => image.url);
  const lamp = real.length === 0 && FIRST_FIVE.find((lamp) => lamp.slug === slug);
  if (!lamp) return { images: real, isDrawn: false };
  return {
    images: [
      { url: `/lamps/${slug}-on.webp`, alt: lamp.alt },
      { url: `/lamps/${slug}-off.webp`, alt: `${name}, switched off.` },
    ],
    isDrawn: true,
  };
}

/** A product as the shop shows it, at today's price. */
function forShop(row: Row): Product {
  const now = Date.now();
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    tagline: row.tagline,
    description: row.description,
    pricePaise: priceAt(row.pricePaise, now),
    usualPaise: row.pricePaise,
    compareAtPaise: (saleOn(now) ? row.pricePaise : row.compareAtPaise) ?? undefined,
    hsnCode: row.hsnCode,
    gstRate: row.gstRate,
    material: row.material,
    dimensions: row.dimensions,
    weight: row.weight,
    packagingIncludes: row.packagingIncludes,
    available: Math.min(Math.max(row.stockQty, 0), MAX_QTY),
    isNew: row.isNew,
    ...pictures(row),
  };
}

/** The same product with what only the owner sees, and the prices they typed: a sale is never saved over them. */
const forOwner = (row: Row) => ({
  ...forShop(row),
  pricePaise: row.pricePaise,
  compareAtPaise: row.compareAtPaise ?? undefined,
  stockQty: row.stockQty,
  isActive: row.isActive,
});
export type OwnedProduct = ReturnType<typeof forOwner>;

const ORDER = {
  featured: [desc(products.isNew), desc(products.createdAt)],
  newest: [desc(products.createdAt)],
  "price-asc": [asc(products.pricePaise), desc(products.createdAt)],
  "price-desc": [desc(products.pricePaise), desc(products.createdAt)],
} satisfies Record<ProductSort, unknown[]>;

export async function getProducts(sort: ProductSort = "featured") {
  if (!hasDatabase) return [];
  const rows = await db.select().from(products).where(eq(products.isActive, true)).orderBy(...ORDER[sort]);
  return rows.map((row) => forShop(row));
}

export async function getProductBySlug(slug: string) {
  if (!hasDatabase) return undefined;
  const [row] = await db.select().from(products).where(and(eq(products.slug, slug), eq(products.isActive, true)));
  return row && forShop(row);
}

/** What the shop has right now of these. Leaves out anything hidden or gone. */
export async function getProductsByIds(ids: string[]) {
  if (!hasDatabase || ids.length === 0) return [];
  const rows = await db.select().from(products).where(and(inArray(products.id, ids), eq(products.isActive, true)));
  return rows.map((row) => forShop(row));
}

/** One of the first five, as the owner has it now. */
export type HomeLamp = FirstLamp & { product?: Product };

/**
 * The first five, by the names the owner gave them. Those not in the shop yet
 * are still to come, and those the owner has hidden are left out.
 */
export async function getFirstFive(): Promise<HomeLamp[]> {
  const slugs = FIRST_FIVE.map((lamp) => lamp.slug);
  const rows = hasDatabase ? await db.select().from(products).where(inArray(products.slug, slugs)) : [];
  return FIRST_FIVE.flatMap((lamp) => {
    const row = rows.find((row) => row.slug === lamp.slug);
    if (!row) return [lamp];
    return row.isActive ? [{ ...lamp, name: row.name, line: row.tagline, product: forShop(row) }] : [];
  });
}

export async function getProductsForOwner() {
  if (!hasDatabase) return [];
  return (await db.select().from(products).orderBy(desc(products.createdAt))).map(forOwner);
}

export async function getProductForOwner(id: string) {
  if (!hasDatabase || !isId(id)) return undefined;
  const [row] = await db.select().from(products).where(eq(products.id, id));
  return row && forOwner(row);
}

/** Ids come from the address bar, and the database rejects anything else. */
export const isId = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
