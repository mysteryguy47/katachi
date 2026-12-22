"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False in the page as we send it, true once it can answer to clicks. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
