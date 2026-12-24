import "server-only";

/**
 * The people who run the shop: every address in OWNER_EMAIL, whatever is typed
 * between them. They hear about new orders, and can open the admin.
 */
export const ownerEmails = [
  ...new Set(process.env.OWNER_EMAIL?.toLowerCase().match(/[^\s,;:|/&<>()"']+@[^\s,;:|/&<>()"']+\.[^\s,;:|/&<>()"'.]+/g)),
];
