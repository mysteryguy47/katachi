import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

type Who = { uid: string; email?: string; name?: string; phone_number?: string };

export const findUser = (firebaseUid: string) => db.query.users.findFirst({ where: eq(users.firebaseUid, firebaseUid) });

/** Adds them, or brings their name and email up to date. Safe to run twice at once. */
export async function saveUser(who: Who) {
  const [user] = await db
    .insert(users)
    .values({ firebaseUid: who.uid, email: who.email, displayName: who.name, phone: who.phone_number })
    .onConflictDoUpdate({
      target: users.firebaseUid,
      set: {
        email: sql`coalesce(excluded.email, ${users.email})`,
        displayName: sql`coalesce(excluded.display_name, ${users.displayName})`,
      },
    })
    .returning();
  return user;
}
