/**
 * Whether a request came from our own pages. Browsers send these headers and
 * scripts on other sites can't fake them, so this stops another site from
 * acting as a signed-in visitor.
 */
export function isSameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  return !origin || new URL(origin).host === request.headers.get("host");
}
