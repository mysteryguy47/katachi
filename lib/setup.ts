import "server-only";
import { getBlobToken } from "@/lib/blob/token";
import { hasDatabase } from "@/lib/db";
import { isAuthConfigured } from "@/lib/auth/session";
import { emailsOn } from "@/lib/email/send";
import { ownerEmails } from "@/lib/owners";
import { SITE } from "@/lib/site";
import { paymentsOpen, webhookHasKey } from "@/lib/zoho/payments";

export type SetupStep = { name: string; done: boolean; how: string };

/** What the shop still needs before it can sell, in the order it matters. */
export function setupSteps(): SetupStep[] {
  return [
    { name: "Database", done: hasDatabase, how: "Set DATABASE_URL. Until then nothing can be saved." },
    { name: "Sign-in", done: isAuthConfigured, how: "Set FIREBASE_SERVICE_ACCOUNT. Until then nobody can sign in or order." },
    {
      name: "Payments",
      done: paymentsOpen,
      how: "Set ZOHO_PAYMENTS_ACCOUNT_ID, ZOHO_PAYMENTS_CLIENT_ID, ZOHO_PAYMENTS_CLIENT_SECRET and ZOHO_PAYMENTS_REFRESH_TOKEN. Until then checkout is closed.",
    },
    {
      name: "Payment messages",
      done: webhookHasKey,
      how: `Set ZOHO_PAYMENTS_WEBHOOK_SIGNING_KEY to the signing key of the webhook that writes to ${SITE.url}. With it, we can tell Zoho’s messages from anyone else’s.`,
    },
    { name: "Emails to customers", done: emailsOn, how: "Set ZEPTOMAIL_TOKEN and EMAIL_FROM. Until then nobody gets an email about their order." },
    { name: "New-order emails to you", done: emailsOn && ownerEmails.length > 0, how: "Set OWNER_EMAIL to the address you read. For more people, put commas between their addresses." },
    { name: "Photo uploads", done: Boolean(getBlobToken()), how: "Connect the Blob store under Storage. Until then products can’t have photos." },
  ];
}
