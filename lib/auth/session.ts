import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ownerEmails } from "@/lib/owners";
import { SIGNED_IN_COOKIE } from "./signed-in";

const SESSION_COOKIE = "katachi_session";
const TWO_WEEKS = 60 * 60 * 24 * 14; // the longest Firebase allows

export const isAuthConfigured = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT);

export type SessionUser = {
  /** Our own id for them. Empty only when there's no database. */
  id: string | null;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
};

/** Swaps Firebase's one-hour proof of sign-in for a two-week cookie of ours. */
export async function startSession(idToken: string) {
  const { adminAuth } = await import("@/lib/firebase/admin");
  const session = await adminAuth.createSessionCookie(idToken, { expiresIn: TWO_WEEKS * 1000 });
  const who = await adminAuth.verifyIdToken(idToken);
  if (process.env.DATABASE_URL) {
    const { saveUser } = await import("@/lib/data/users");
    await saveUser(who);
  }

  const store = await cookies();
  const shared = {
    maxAge: TWO_WEEKS,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  } as const;
  store.set(SESSION_COOKIE, session, { ...shared, httpOnly: true });
  // Says only that someone is signed in, so the header can show it on pages
  // that are the same for everybody.
  store.set(SIGNED_IN_COOKIE, "1", shared);
}

/** Signs them out everywhere, so a copy of the cookie is worth nothing. */
export async function endSession() {
  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  store.delete(SESSION_COOKIE);
  store.delete(SIGNED_IN_COOKIE);
  if (!isAuthConfigured || !session) return;
  try {
    const { adminAuth } = await import("@/lib/firebase/admin");
    const { sub, auth_time } = await adminAuth.verifySessionCookie(session);
    // Firebase counts in whole seconds, so a session can't be cancelled in the
    // same second it began.
    const untilNextSecond = Math.min(1000, (auth_time + 1) * 1000 - Date.now());
    if (untilNextSecond > 0) await new Promise((resolve) => setTimeout(resolve, untilNextSecond));
    await adminAuth.revokeRefreshTokens(sub);
  } catch (error) {
    // Their own browser has forgotten it either way.
    console.error("Couldn't cancel a session:", error);
  }
}

/** Who is asking, or null. Checked once per request, however often it's called. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!isAuthConfigured || !session) return null;

  const { adminAuth } = await import("@/lib/firebase/admin");
  const who = await adminAuth.verifySessionCookie(session, true).catch((error) => {
    // An old or cancelled session is ordinary. Anything else is worth knowing.
    if (!/session-cookie-(expired|revoked)|user-(disabled|not-found)|argument-error/.test(error?.code)) console.error("Session check failed:", error);
    return null;
  });
  if (!who) return null;
  if (!process.env.DATABASE_URL) return { id: null, email: who.email ?? null, name: who.name ?? null, isAdmin: false };

  const { findUser, saveUser } = await import("@/lib/data/users");
  const user = (await findUser(who.uid)) ?? (await saveUser(who));
  // Anyone can open an account with someone else's address and a password.
  // Google has checked it's really theirs, so the admin asks for that.
  const runsTheShop = user.isAdmin || ownerEmails.includes(who.email?.toLowerCase() ?? "");
  const isAdmin = runsTheShop && who.email_verified === true;
  return { id: user.id, email: user.email, name: user.displayName, isAdmin };
});

/**
 * Admin is open without signing in only on a developer's own computer, before
 * Firebase is set up. A live site with a missing key stays shut.
 */
const openForDevelopment = !isAuthConfigured && process.env.NODE_ENV !== "production";

/** For server actions and route handlers, which anyone on the internet can call. */
export async function isAdminRequest() {
  return openForDevelopment || Boolean((await getSessionUser())?.isAdmin);
}

/**
 * For every admin page, not just their layout: Next can render a page without
 * its layout, so a check there protects nothing.
 */
export async function requireAdmin() {
  if (!(await isAdminRequest())) redirect("/admin/login");
}
