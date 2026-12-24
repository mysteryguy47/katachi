import "server-only";
import { SITE } from "@/lib/site";

const token = process.env.ZEPTOMAIL_TOKEN;
const from = process.env.EMAIL_FROM;
// Zoho CPaaS, which used to be called ZeptoMail. This is its address for accounts in India.
const endpoint = process.env.ZEPTOMAIL_URL || "https://cpaas.zoho.in/v1.1/email";

export const emailsOn = Boolean(token && from);

export type Email = { to: string; toName?: string; subject: string; html: string; text: string };

/** Sends one email, or throws with the reason it couldn't. */
export async function sendEmail({ to, toName, subject, html, text }: Email) {
  if (!token || !from) throw new Error("ZEPTOMAIL_TOKEN and EMAIL_FROM aren't both set.");
  const [, senderName, sender] = from.match(/^\s*"?(.*?)"?\s*<(.+)>\s*$/) ?? [null, SITE.name, from.trim()];
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: token.startsWith("Zoho-enczapikey") ? token : `Zoho-enczapikey ${token}`,
    },
    body: JSON.stringify({
      from: { address: sender, name: senderName || SITE.name },
      to: [{ email_address: { address: to, name: toName } }],
      // The owner's own address stays private: replies go to the shop's.
      reply_to: [{ address: SITE.email, name: SITE.name }],
      subject,
      htmlbody: html,
      textbody: text,
      track_clicks: false,
      track_opens: false,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.ok) return;
  const answer = await response.text();
  throw new Error(`Zoho wouldn’t send it. It said: “${reasonIn(answer) || `status ${response.status}`}”.`, { cause: answer.slice(0, 600) });
}

type Trouble = { message?: string; inner_error?: { message?: string } };

/** Zoho's reason, in its own words. It keeps the useful part well inside its answer. */
function reasonIn(answer: string) {
  try {
    const { error } = JSON.parse(answer) as { error?: Trouble & { details?: Trouble[] } };
    const details = error?.details?.map((one) => [one.message, one.inner_error?.message].filter(Boolean).join(": ")).filter(Boolean);
    return details?.length ? details.join(", ") : error?.message;
  } catch {
    return answer.slice(0, 200);
  }
}
