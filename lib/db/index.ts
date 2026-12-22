import "server-only";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { fetch as plainFetch } from "undici";
import * as schema from "./schema";

// Next saves what the built-in fetch returns while it builds, and hands it to
// the next build too, so a new deploy could show last month's products. This
// fetch is the same one without that memory: it always asks the database.
neonConfig.fetchFunction = plainFetch;

const url = process.env.DATABASE_URL;

/** Check this first. Without a database the site still runs, with an empty shop. */
export const hasDatabase = Boolean(url);

// Nothing connects until the first question is asked, so a made-up address is
// harmless here and lets the site build without a database.
export const db = drizzle(neon(url || "postgresql://none:none@no-database.invalid/none"), { schema });
