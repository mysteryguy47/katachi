/**
 * Waits until an element comes onto the screen, give or take a margin: "50%"
 * is up to half a screen before it does, "-2%" once it's a little way in.
 */
export const onScreen = (element: Element, margin: string, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        resolve();
      },
      { rootMargin: margin },
    );
    observer.observe(element);
    signal.addEventListener("abort", () => observer.disconnect());
  });
