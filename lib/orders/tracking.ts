import { z } from "zod";

const optional = (max: number) => z.string().trim().max(max, `Please keep this under ${max} characters.`);

/** How to follow a parcel. All of it optional: a local delivery has none. */
export const trackingSchema = z.object({
  courier: optional(60),
  trackingNumber: optional(60),
  // Customers click this, so it has to be an ordinary web address.
  trackingUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Paste the whole address, starting with https://" })]),
});
export type Tracking = z.infer<typeof trackingSchema>;
