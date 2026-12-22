import "server-only";
import { revalidatePath } from "next/cache";
import { isAdminRequest } from "@/lib/auth/session";
import { hasDatabase } from "@/lib/db";

export type Result = { ok: true } | { ok: false; message: string };

/** Something the owner needs to be told, in words meant for them. */
export class Refusal extends Error {}

/**
 * Runs one change for the owner. Anyone on the internet can call a server
 * action, so this is where we make sure it's them, every time.
 */
export async function change<T extends object>(work: () => Promise<T | void>): Promise<(T & { ok: true }) | { ok: false; message: string }> {
  if (!(await isAdminRequest())) {
    return { ok: false, message: "You’ve been signed out. Sign in again in another tab, then press this once more." };
  }
  if (!hasDatabase) return { ok: false, message: "There’s no database connected, so nothing can be saved." };
  try {
    const result = await work();
    // Products and stock show on the home page, the shop and their own pages.
    revalidatePath("/", "layout");
    return { ok: true, ...(result as T) };
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, message: error.message };
    console.error("An admin change failed:", error);
    return { ok: false, message: "That didn’t save. Please try again." };
  }
}
