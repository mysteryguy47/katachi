import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
  pgSequence,
  index,
} from "drizzle-orm/pg-core";

export const productCategoryEnum = pgEnum("product_category", [
  "lamps",
  "desks",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: productCategoryEnum("category").notNull(),
  tagline: text("tagline").notNull(),
  description: text("description").notNull(),
  pricePaise: integer("price_paise").notNull(),
  compareAtPaise: integer("compare_at_paise"),
  hsnCode: text("hsn_code").notNull(),
  gstRate: integer("gst_rate").notNull().default(18),
  material: text("material").notNull(),
  dimensions: jsonb("dimensions")
    .notNull()
    .default({ length: 0, breadth: 0, height: 0, unit: "cm" })
    .$type<{ length: number; breadth: number; height: number; unit: "mm" | "cm" | "in" }>(),
  weight: jsonb("weight")
    .notNull()
    .default({ value: 0, unit: "g" })
    .$type<{ value: number; unit: "g" | "kg" }>(),
  // Shown to customers as e.g. "1 x Lamp Body", "2 x Lights".
  packagingIncludes: jsonb("packaging_includes")
    .notNull()
    .default([])
    .$type<{ item: string; qty: number }[]>(),
  // Internal only — not shown to customers.
  leadTimeDays: integer("lead_time_days").notNull().default(5),
  stockQty: integer("stock_qty").notNull().default(0),
  isNew: boolean("is_new").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  // Photos and videos in the order they're shown.
  images: jsonb("images").notNull().$type<{ url: string; alt?: string; type?: "image" | "video" }[]>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  firebaseUid: text("firebase_uid").notNull().unique(),
  phone: text("phone"),
  email: text("email"),
  displayName: text("display_name"),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** The number on the note card. Each order takes the next one as it's paid, from #000001. */
export const orderNumberSeq = pgSequence("order_number_seq", { startWith: 1 });

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // The order's name in web addresses and at Zoho. Random, so nobody can
    // guess another customer's.
    orderNumber: text("order_number").notNull().unique(),
    // What people see: 1 is shown as #000001. Empty until it's paid.
    number: integer("number").unique(),
    // Lets a customer open the order from their email without signing in.
    accessKey: uuid("access_key").notNull().defaultRandom(),
    userId: uuid("user_id").references(() => users.id),
    status: orderStatusEnum("status").notNull().default("pending_payment"),

    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    contactEmail: text("contact_email").notNull(),

    shippingAddressLine1: text("shipping_address_line1").notNull(),
    shippingAddressLine2: text("shipping_address_line2"),
    shippingCity: text("shipping_city").notNull(),
    shippingState: text("shipping_state").notNull(),
    shippingPincode: text("shipping_pincode").notNull(),

    subtotalPaise: integer("subtotal_paise").notNull(),
    // The part of the total that is GST. Zero if it was sold without any.
    gstPaise: integer("gst_paise").notNull(),
    shippingPaise: integer("shipping_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),

    paymentProvider: text("payment_provider"),
    // From the first version of the site. No longer used.
    paymentReferenceId: text("payment_reference_id"),
    // What the payment company calls the payment we opened, and the one that went through.
    gatewayOrderId: text("gateway_order_id").unique(),
    gatewayPaymentId: text("gateway_payment_id"),

    courier: text("courier"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    // For the owner's eyes only.
    ownerNote: text("owner_note"),

    paidAt: timestamp("paid_at"),
    shippedAt: timestamp("shipped_at"),
    deliveredAt: timestamp("delivered_at"),
    // Cancelled or refunded.
    closedAt: timestamp("closed_at"),

    // When each email went out, so none is ever sent twice.
    confirmationSentAt: timestamp("confirmation_sent_at"),
    ownerNotifiedAt: timestamp("owner_notified_at"),
    shippedSentAt: timestamp("shipped_sent_at"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("orders_user_id_idx").on(t.userId), index("orders_created_at_idx").on(t.createdAt)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    // Goes empty if the product is deleted. What was bought stays below.
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    imageUrl: text("image_url"),
    unitPricePaise: integer("unit_price_paise").notNull(),
    qty: integer("qty").notNull(),
    hsnCode: text("hsn_code").notNull(),
    gstRate: integer("gst_rate").notNull(),
  },
  (t) => [index("order_items_order_id_idx").on(t.orderId)],
);

/** Keys that last an hour or so, which every copy of the server shares. */
export const tokens = pgTable("tokens", {
  name: text("name").primaryKey(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderStatus = Order["status"];
