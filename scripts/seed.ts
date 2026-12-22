import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { products } from "@/lib/db/schema";
import { products as seedProducts } from "./seed-products";

const db = drizzle(neon(process.env.DATABASE_URL!));

async function main() {
  // These are invented products. Make sure nobody fills the real shop with them.
  if (!process.argv.includes("--test-data")) {
    const host = new URL(process.env.DATABASE_URL ?? "postgres://none").hostname;
    console.error(`This adds ${seedProducts.length} invented products to ${host}.`);
    console.error("Only do that on a test database: npm run db:seed -- --test-data");
    process.exit(1);
  }
  await db
    .insert(products)
    .values(seedProducts)
    .onConflictDoUpdate({
      target: products.slug,
      set: {
        name: sql`excluded.name`,
        category: sql`excluded.category`,
        tagline: sql`excluded.tagline`,
        description: sql`excluded.description`,
        pricePaise: sql`excluded.price_paise`,
        compareAtPaise: sql`excluded.compare_at_paise`,
        hsnCode: sql`excluded.hsn_code`,
        gstRate: sql`excluded.gst_rate`,
        material: sql`excluded.material`,
        dimensions: sql`excluded.dimensions`,
        weight: sql`excluded.weight`,
        packagingIncludes: sql`excluded.packaging_includes`,
        stockQty: sql`excluded.stock_qty`,
        isNew: sql`excluded.is_new`,
        images: sql`excluded.images`,
        updatedAt: sql`now()`,
      },
    });

  console.log(`Seeded ${seedProducts.length} products.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
