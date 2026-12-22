/**
 * Brings a database up to date with lib/db/schema.ts. Safe to run again and
 * again, on an empty database or a live one: it only ever adds things.
 *
 *   npm run db:migrate
 */
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const sql = neon(url);

const enumType = (name: string, values: string[]) =>
  `DO $$ BEGIN CREATE TYPE ${name} AS ENUM (${values.map((v) => `'${v}'`).join(", ")}); EXCEPTION WHEN duplicate_object THEN NULL; END $$`;

const columns = (table: string, definitions: string[]) =>
  definitions.map((d) => `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${d}`);

const unique = (table: string, column: string) =>
  `DO $$ BEGIN ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_unique UNIQUE (${column}); EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$`;

const steps = [
  enumType("product_category", ["lamps", "desks"]),
  enumType("order_status", ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"]),

  `CREATE TABLE IF NOT EXISTS products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL CONSTRAINT products_slug_unique UNIQUE,
    name text NOT NULL,
    category product_category NOT NULL,
    tagline text NOT NULL,
    description text NOT NULL,
    price_paise integer NOT NULL,
    compare_at_paise integer,
    hsn_code text NOT NULL,
    gst_rate integer NOT NULL DEFAULT 18,
    material text NOT NULL,
    dimensions jsonb NOT NULL DEFAULT '{"length":0,"breadth":0,"height":0,"unit":"cm"}',
    weight jsonb NOT NULL DEFAULT '{"value":0,"unit":"g"}',
    packaging_includes jsonb NOT NULL DEFAULT '[]',
    lead_time_days integer NOT NULL DEFAULT 5,
    stock_qty integer NOT NULL DEFAULT 0,
    is_new boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    images jsonb NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid text NOT NULL CONSTRAINT users_firebase_uid_unique UNIQUE,
    phone text,
    email text,
    display_name text,
    is_admin boolean NOT NULL DEFAULT false,
    created_at timestamp NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text NOT NULL CONSTRAINT orders_order_number_unique UNIQUE,
    user_id uuid CONSTRAINT orders_user_id_users_id_fk REFERENCES users(id),
    status order_status NOT NULL DEFAULT 'pending_payment',
    contact_name text NOT NULL,
    contact_phone text NOT NULL,
    contact_email text NOT NULL,
    shipping_address_line1 text NOT NULL,
    shipping_address_line2 text,
    shipping_city text NOT NULL,
    shipping_state text NOT NULL,
    shipping_pincode text NOT NULL,
    subtotal_paise integer NOT NULL,
    gst_paise integer NOT NULL,
    shipping_paise integer NOT NULL DEFAULT 0,
    total_paise integer NOT NULL,
    payment_provider text,
    payment_reference_id text,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL CONSTRAINT order_items_order_id_orders_id_fk REFERENCES orders(id) ON DELETE CASCADE,
    product_id uuid,
    product_name text NOT NULL,
    unit_price_paise integer NOT NULL,
    qty integer NOT NULL,
    hsn_code text NOT NULL,
    gst_rate integer NOT NULL
  )`,

  // December 2026: order numbers, private links, payments, delivery, emails.
  `CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1`,
  ...columns("orders", [
    "number integer",
    "access_key uuid NOT NULL DEFAULT gen_random_uuid()",
    "gateway_order_id text",
    "gateway_payment_id text",
    "courier text",
    "tracking_number text",
    "tracking_url text",
    "owner_note text",
    "paid_at timestamp",
    "shipped_at timestamp",
    "delivered_at timestamp",
    "closed_at timestamp",
    "confirmation_sent_at timestamp",
    "owner_notified_at timestamp",
    "shipped_sent_at timestamp",
  ]),
  unique("orders", "number"),
  unique("orders", "gateway_order_id"),
  ...columns("order_items", ["image_url text"]),
  // A product that has been ordered can now be deleted; the order keeps its details.
  `ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_product_id_products_id_fk`,
  `ALTER TABLE order_items ADD CONSTRAINT order_items_product_id_products_id_fk
     FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`,
  `CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders (user_id)`,
  `CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at)`,
  `CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id)`,
  `CREATE TABLE IF NOT EXISTS tokens (
    name text PRIMARY KEY,
    value text NOT NULL,
    expires_at timestamp NOT NULL
  )`,
];

// All of it or none of it.
await sql.transaction(steps.map((step) => sql.query(step)));
console.log(`${new URL(url).hostname} is up to date.`);
