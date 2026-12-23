"use client";

/**
 * Runs while the page is still arriving, before anything of it is shown. Made
 * by React in the browser instead, it does nothing: see Next's guide on
 * preventing a flash before hydration.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
