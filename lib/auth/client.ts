import { getApps, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from "firebase/auth";

/**
 * Signing in, in the browser. Only the sign-in form loads this. Firebase says
 * who they are, the server swaps that for a cookie, and from then on the
 * cookie is the only thing that counts, so Firebase keeps nothing here.
 */
const [existing] = getApps();
const auth = existing
  ? getAuth(existing)
  : initializeAuth(
      initializeApp({
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      }),
      { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver },
    );

async function begin(user: User) {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Asked for afresh, so it carries a name that was only just added.
    body: JSON.stringify({ idToken: await user.getIdToken(true) }),
  });
  if (!response.ok) throw new Error("session");
}

export async function withGoogle() {
  await begin((await signInWithPopup(auth, new GoogleAuthProvider())).user);
}

export async function withPassword(email: string, password: string) {
  await begin((await signInWithEmailAndPassword(auth, email, password)).user);
}

export async function createAccount(name: string, email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  await begin(user);
}

export async function sendReset(email: string) {
  try {
    await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/account` });
  } catch (error) {
    // Without a link back to us, the letter is still worth sending.
    if (code(error) === "auth/unauthorized-continue-uri") return sendPasswordResetEmail(auth, email);
    // Say nothing about whether an account exists.
    if (code(error) !== "auth/user-not-found") throw error;
  }
}

const code = (error: unknown) => (error as { code?: string } | null)?.code ?? "";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password don’t match. Try again, or reset your password.",
  "auth/wrong-password": "That email and password don’t match. Try again, or reset your password.",
  "auth/user-not-found": "That email and password don’t match. Try again, or reset your password.",
  "auth/email-already-in-use": "There’s already an account with this email. Sign in instead, or reset your password.",
  "auth/weak-password": "Please choose a longer password.",
  "auth/password-does-not-meet-requirements": "Please choose a stronger password.",
  "auth/invalid-email": "That doesn’t look like an email address.",
  "auth/user-disabled": "This account has been closed. Write to us if that’s a surprise.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, or reset your password.",
  "auth/network-request-failed": "We can’t reach the sign-in service. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked Google’s window. Allow pop-ups for this site, or use your email below.",
  "auth/operation-not-allowed": "This way of signing in isn’t open yet. Please use the other one.",
  "auth/unauthorized-domain": "Google sign-in isn’t open on this address yet. Please use your email below.",
};

/** What to tell someone, or "" when they simply closed Google's window. */
export function explain(error: unknown) {
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(code(error))) return "";
  return MESSAGES[code(error)] ?? "Something went wrong on our side. Please try again.";
}
