"use client";

import { useSyncExternalStore } from "react";
import { SIGNED_IN_COOKIE } from "./signed-in";

const read = () => document.cookie.includes(`${SIGNED_IN_COOKIE}=1`);
const subscribe = (listener: () => void) => {
  window.addEventListener(SIGNED_IN_COOKIE, listener);
  return () => window.removeEventListener(SIGNED_IN_COOKIE, listener);
};

/** Whether to show someone as signed in. For looks only; the server decides. */
export const useSignedIn = () => useSyncExternalStore(subscribe, read, () => false);

/** Call after signing in or out, so the header follows at once. */
export const sessionChanged = () => window.dispatchEvent(new Event(SIGNED_IN_COOKIE));
