/**
 * The key to the photo store. Vercel names the one it adds after the store,
 * so `katachi_READ_WRITE_TOKEN` is the store that's connected now. The plain
 * name is what a new project, or another computer, would use.
 */
export function getBlobToken(): string | undefined {
  return process.env.katachi_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN || undefined;
}
