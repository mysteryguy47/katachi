// Connects the shop to Zoho Payments. It asks for the keys only the owner can
// see, has Zoho make the lasting one, tries it, and copies every setting, ready
// to paste into Vercel. It never shows them or saves them.
// Run: node scripts/zoho-keys.mjs
//
// https://www.zoho.com/in/payments/developerdocs/web-integration/org-oauth/
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";

const { values: given } = parseArgs({
  options: { account: { type: "string" }, back: { type: "string" }, sandbox: { type: "boolean" } },
});
const product = given.sandbox ? "ZohoPaySandbox" : "ZohoPay";
const HOST = given.sandbox ? "https://paymentssandbox.zoho.in" : "https://payments.zoho.in";
const LOGIN = "https://accounts.zoho.in/oauth/v2";
const SHOP = "https://katachi.blackmonkey.in";

const isMac = process.platform === "darwin";
const say = (...lines) => console.log(lines.join("\n"));

function stop(...lines) {
  say("", ...lines, "Nothing was copied.");
  process.exit(1);
}

/* ----------------------------------------------------------------- asking */

let hidden = false;
const screen = new Writable({
  write(text, _, done) {
    if (!hidden) process.stdout.write(text);
    done();
  },
});
screen.columns = process.stdout.columns; // so a long answer wraps where the window does
const keyboard = createInterface({ input: process.stdin, output: screen, terminal: true, historySize: 0 });
keyboard.on("close", () => stop("Stopped."));

async function ask(question, { secret = false, optional = false } = {}) {
  for (;;) {
    if (secret) process.stdout.write(question);
    hidden = secret;
    const answer = (await keyboard.question(secret ? "" : question)).trim();
    hidden = false;
    if (secret) say(answer && "••••••••");
    if (answer || optional) return answer;
  }
}

/* ------------------------------------------------------------ asking Zoho */

async function zoho(url, options) {
  try {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
    return await response.json();
  } catch {
    return stop("Zoho didn’t answer. Check the internet connection, then run this again.");
  }
}

const getToken = (grant) =>
  zoho(`${LOGIN}/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...grant }),
  });

/** What to put right, for the refusals that asking again won't. */
const REFUSALS = {
  invalid_client: "Zoho doesn’t know that client ID. Copy it again, then run this again.",
  invalid_client_secret: "That isn’t this client’s secret. Copy it again, then run this again.",
  invalid_redirect_uri: "Zoho has a different redirect address for this client. Run this again with that one.",
};

/* --------------------------------------------------------------- the steps */

say("Connecting the shop to Zoho Payments. Secrets stay hidden as you paste them.", "");

const account = given.account ?? (await ask("Account ID (Zoho Payments, Settings, Account Details): "));
const clientId = await ask("Client ID (api-console.zoho.in): ");
const clientSecret = await ask("Client secret, beside it: ", { secret: true });
const back = given.back ?? ((await ask(`Its redirect address (Enter for ${SHOP}): `, { optional: true })) || SHOP);
const webhookKey = await ask("The webhook’s own signing key (Enter to leave it for later): ", { secret: true, optional: true });

const consent = `${LOGIN}/org/auth?${new URLSearchParams({
  scope: `${product}.payments.CREATE,${product}.payments.READ`,
  client_id: clientId,
  soid: `${product.toLowerCase()}.${account}`,
  response_type: "code",
  redirect_uri: back,
  access_type: "offline",
  // Without this, Zoho makes a lasting key only the first time a client is accepted.
  prompt: "consent",
})}`;

let refreshToken;
while (!refreshToken) {
  const opened = isMac && spawnSync("open", [consent]).status === 0;
  say(
    "",
    opened ? "Zoho is open in your browser. Press Accept there." : `Open this and press Accept:\n${consent}\n`,
    "Then copy the whole address of the page you land on, and paste it here within a minute.",
  );
  const address = await ask("Address (Enter to open Zoho again): ", { optional: true });
  if (!address) continue;
  const code = URL.canParse(address) && new URL(address).searchParams.get("code");
  if (!code) {
    say("", "There’s no code in that address. It needs all of it, from https:// to the end.");
    continue;
  }
  const answer = await getToken({ grant_type: "authorization_code", redirect_uri: back, code });
  if (REFUSALS[answer.error]) stop(REFUSALS[answer.error]);
  if (answer.error === "invalid_code") say("", "That code was more than a minute old, or already used. Once more:");
  else if (!answer.refresh_token) stop(`Zoho made no lasting key${answer.error ? `: “${answer.error}”` : ""}. A new client at api-console.zoho.in will get one.`);
  refreshToken = answer.refresh_token;
}

// The same two steps the shop takes, on a list that only reads.
const { access_token: token, error } = await getToken({ grant_type: "refresh_token", refresh_token: refreshToken });
if (!token) stop(`Zoho made the key, then refused it: “${error}”.`);
const tried = await zoho(`${HOST}/api/v1/payments?${new URLSearchParams({ account_id: account, per_page: "1" })}`, {
  headers: { Authorization: `Zoho-oauthtoken ${token}` },
});
if (tried.code !== 0) stop(`Zoho made the key, but not for account ${account}: “${tried.message}”.`);

const settings = Object.entries({
  ZOHO_PAYMENTS_ACCOUNT_ID: account,
  ZOHO_PAYMENTS_CLIENT_ID: clientId,
  ZOHO_PAYMENTS_CLIENT_SECRET: clientSecret,
  ZOHO_PAYMENTS_REFRESH_TOKEN: refreshToken,
  ZOHO_PAYMENTS_WEBHOOK_SIGNING_KEY: webhookKey,
  ZOHO_PAYMENTS_SANDBOX: given.sandbox && "true",
}).filter(([, value]) => value);
const lines = settings.map((setting) => setting.join("=")).join("\n");
const copied = isMac && spawnSync("pbcopy", { input: lines }).status === 0;

say(
  "",
  copied ? `It works, and all ${settings.length} settings are copied.` : `It works. Keep these private:\n\n${lines}\n`,
  "In Vercel, open the project’s Environment Variables, press Add, and paste them into the",
  "first Key box. Save, redeploy, then press “Try a payment” in the shop’s admin.",
);
process.exit(0);
