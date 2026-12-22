import { NeedsJavaScript } from "@/components/needs-javascript";

/**
 * The start of a page whose contents only the browser knows: the cart is kept
 * there, not with us. It's as tall as whatever may come, so the Back button can
 * return people to the spot they left, and the footer waits out of sight.
 */
export function Waiting({ title }: { title: string }) {
  return (
    <div data-waiting className="mx-auto min-h-[400svh] max-w-7xl px-6 pt-10 noscript:min-h-0 sm:px-8 sm:pt-16">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">{title}</h1>
      <NeedsJavaScript />
    </div>
  );
}
