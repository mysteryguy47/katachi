import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { tokens } from "@/lib/db/schema";

/*
 * Zoho Payments, India. We open a payment, the shopper pays on Zoho's own
 * page, and then we ask Zoho what happened. Only that answer counts: the
 * address they come back on, and Zoho's messages to us, just tell us to ask.
 *
 * https://www.zoho.com/in/payments/developerdocs/web-integration/hosted-checkout/
 */
const accountId = process.env.ZOHO_PAYMENTS_ACCOUNT_ID?.trim();
const clientId = process.env.ZOHO_PAYMENTS_CLIENT_ID?.trim();
const clientSecret = process.env.ZOHO_PAYMENTS_CLIENT_SECRET?.trim();
const refreshToken = process.env.ZOHO_PAYMENTS_REFRESH_TOKEN?.trim();
const webhookKey = process.env.ZOHO_PAYMENTS_WEBHOOK_SIGNING_KEY?.trim();

/** Whether the shop can take money yet. */
export const paymentsOpen = Boolean(accountId && clientId && clientSecret && refreshToken);
export const webhookHasKey = Boolean(webhookKey);
/** Zoho's practice version looks like a working shop, but no money moves. */
export const paymentsAreTests = process.env.ZOHO_PAYMENTS_SANDBOX === "true";

const HOST = paymentsAreTests ? "https://paymentssandbox.zoho.in" : "https://payments.zoho.in";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Zoho answered, and said no: to our keys, or to what we asked for with them. */
export class ZohoRefusal extends Error {
  constructor(readonly about: "keys" | "request", readonly said: string) {
    super(`Zoho refused our ${about}: ${said}`);
  }
}

/* -------------------------------------------------------------- getting in */

type Token = { value: string; expiresAt: Date };
let ours: Token | undefined;
let asking: Promise<Token> | undefined;

// Named after the keys it came from, so changing any of them leaves the old token behind.
const keys = [accountId, clientId, clientSecret, refreshToken].join();
const tokenName = `zoho ${createHash("sha256").update(keys).digest("hex").slice(0, 16)}`;

function isGood(token: Token | undefined, refused?: Token): token is Token {
  if (!token || token.value === refused?.value) return false;
  const left = token.expiresAt.getTime() - Date.now();
  // None lasts longer than an hour, so one that says it does was written down wrongly.
  return left > MINUTE && left <= HOUR + MINUTE;
}

/**
 * A token lasts an hour, and Zoho gives out only ten in ten minutes. So every
 * copy of the server shares one, through the database: a busy evening can't
 * use them up and close the checkout.
 *
 * https://www.zoho.com/accounts/protocol/oauth/token-limits.html
 */
async function getToken(refused?: Token): Promise<Token> {
  if (isGood(ours, refused)) return ours;
  const [shared] = await db.select().from(tokens).where(eq(tokens.name, tokenName));
  if (isGood(shared, refused)) return (ours = shared);
  asking ??= newToken().finally(() => (asking = undefined));
  return (ours = await asking);
}

async function newToken(): Promise<Token> {
  const response = await fetch("https://accounts.zoho.in/oauth/v2/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken!,
      client_id: clientId!,
      client_secret: clientSecret!,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json().catch(() => null);
  if (!data?.access_token) throw new ZohoRefusal("keys", data?.error_description ?? data?.error ?? `status ${response.status}`);
  // Its guide counts the hour in seconds, but it really answers 3600000. An hour is the most it can be.
  const seconds = Math.min(Number(data.expires_in) || 3600, 3600);
  const token = { value: String(data.access_token), expiresAt: new Date(Date.now() + seconds * 1000) };
  await db.insert(tokens).values({ name: tokenName, ...token }).onConflictDoUpdate({ target: tokens.name, set: token });
  return token;
}

async function zoho<T>(path: string, body?: object): Promise<T> {
  const ask = ({ value }: Token) =>
    fetch(`${HOST}/api/v1/${path}?account_id=${accountId}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Zoho-oauthtoken ${value}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  const token = await getToken();
  let response = await ask(token);
  // Zoho can withdraw a token before its hour is up. If it refuses one that's
  // only minutes old, another won't help, and would use up the ten.
  const isOld = token.expiresAt.getTime() < Date.now() + 55 * MINUTE;
  if (response.status === 401 && isOld) response = await ask(await getToken(token));
  const data = await response.json().catch(() => null);
  if (data?.code !== 0) throw new ZohoRefusal("request", data?.message ?? `status ${response.status}`);
  return data;
}

/* ---------------------------------------------------------------- payments */

type Session = {
  payments_session_id: string;
  access_key?: string;
  status?: "created" | "in_progress" | "succeeded" | "failed";
  payments?: { payment_id: string; status: string }[];
};

type NewPayment = {
  orderNumber: string;
  amountPaise: number;
  /** Shown to the shopper on Zoho's page, and to the owner in its dashboard. */
  description: string;
  /** Only saves the shopper typing it again on Zoho's page. */
  customer?: { name: string; email: string; phone?: string };
  /** Where Zoho sends the shopper afterwards, however it went. */
  backTo: string;
};

/**
 * Zoho turns a whole payment away over one character it dislikes, such as "×",
 * and doesn't say which it takes. Letters, digits and spaces always pass.
 */
export const plain = (text: string) =>
  text.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^A-Za-z0-9]+/g, " ").trim();

/** Opens a payment, and says where the shopper goes to pay it. It stays open for fifteen minutes. */
export async function openPayment(payment: NewPayment) {
  try {
    return await open(payment);
  } catch (error) {
    if (!(error instanceof ZohoRefusal) || error.about !== "request") throw error;
    // Nobody should be kept from paying by how their name or email is written, so ask for no more than Zoho needs.
    console.error("Zoho refused a payment, so we're asking again without the customer's details:", error.said);
    return open({ ...payment, description: "Katachi order", customer: undefined });
  }
}

async function open({ orderNumber, amountPaise, description, customer, backTo }: NewPayment) {
  const about = plain(description);
  const name = plain(customer?.name ?? "");
  const { payments_session: session } = await zoho<{ payments_session?: Session }>("paymentsessions", {
    amount: amountPaise / 100,
    currency: "INR",
    description: about,
    reference_number: orderNumber,
    // A mistyped card can be tried again without leaving the page.
    max_retry_count: 3,
    configurations: {
      hosted_checkout_parameters: {
        description: about,
        ...(name && { name }),
        ...(customer && { email: customer.email }),
        ...(customer?.phone && { phone: customer.phone, phone_country_code: "IN" }),
        success_url: backTo,
        failure_url: backTo,
      },
    },
  });
  if (!session?.payments_session_id || !session.access_key) throw new ZohoRefusal("request", "it opened no payment page");
  return { id: String(session.payments_session_id), url: `${HOST}/hostedcheckout/${encodeURIComponent(session.access_key)}` };
}

export type Payment = { state: "paid"; id: string | null } | { state: "waiting" | "unpaid" };

/** What has become of a payment. "Waiting" is a bank that hasn't answered yet, so it can still go through. */
export async function findPayment(sessionId: string): Promise<Payment> {
  const { payments_session: session } = await zoho<{ payments_session: Session }>(`paymentsessions/${encodeURIComponent(sessionId)}`);
  const tries = session.payments ?? [];
  const paid = tries.find((payment) => payment.status === "succeeded" || payment.status === "partially_refunded");
  const givenBack = tries.some((payment) => payment.status === "refunded");
  if (paid || (session.status === "succeeded" && !givenBack)) return { state: "paid", id: paid?.payment_id ?? null };
  const waiting = session.status === "in_progress" || tries.some((payment) => payment.status === "initiated");
  return { state: waiting ? "waiting" : "unpaid" };
}

/** Whether all of a payment has gone back to whoever made it. */
export async function isRefunded(paymentId: string) {
  const { payment } = await zoho<{ payment: { status: string; amount: string; amount_refunded?: string } }>(
    `payments/${encodeURIComponent(paymentId)}`,
  );
  return payment.status === "refunded" || Number(payment.amount_refunded ?? 0) >= Number(payment.amount);
}

/** Whether Zoho signed this message. Null when we've no key to check it with. */
export function isFromZoho(body: string, signature: string | null) {
  if (!webhookKey) return null;
  const time = signature?.match(/\bt=(\d+)/)?.[1];
  const given = signature?.match(/\bv=([0-9a-f]{64})\b/i)?.[1];
  if (!time || !given) return false;
  const expected = createHmac("sha256", webhookKey).update(`${time}.${body}`).digest();
  return timingSafeEqual(Buffer.from(given, "hex"), expected);
}
