/** For people who have JavaScript switched off, instead of a blank page or a button that does nothing. */
export function NeedsJavaScript() {
  return (
    <noscript>
      <p className="my-6 max-w-md border-l-2 border-red-600 pl-5 text-base leading-relaxed text-ink">
        This part of the shop needs JavaScript. Please switch it on in your browser, then load the page again.
      </p>
    </noscript>
  );
}
