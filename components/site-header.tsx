"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { useCart } from "@/lib/cart";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/products", label: "Lamps" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const ICON =
  "relative flex h-11 w-11 items-center justify-center rounded-full transition-[background-color] hover:bg-navy-50 night:hover:bg-paper/10";

/** Light on dark over a stage (see `night:` in globals.css), dark on paper elsewhere. */
export function SiteHeader() {
  const pathname = usePathname();
  const { count } = useCart();
  const signedIn = useSignedIn();
  const [open, setOpen] = useState(false);
  const [pastStage, setPastStage] = useState(false);

  // Follow whichever part of the page is under the header.
  useEffect(() => {
    const check = () => {
      const stage = document.querySelector("[data-stage]");
      setPastStage(stage !== null && stage.getBoundingClientRect().bottom < 40);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [pathname]);

  // And have the phone's own bar follow what's around the page (see globals.css).
  useEffect(() => {
    const around = getComputedStyle(document.body).backgroundColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", around);
  }, [pathname, pastStage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      data-past-stage={pastStage || undefined}
      className={cn(
        "sticky top-0 z-50 bg-paper/90 text-ink backdrop-blur-md transition-[color,background-color,opacity,visibility] duration-500 night:text-paper night:backdrop-blur-none",
        "lifted:invisible lifted:opacity-0 lifted:duration-200",
        // Over a stage there's no bar, only a shade for the words to fade into.
        "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-linear-to-b before:from-night before:from-35% before:to-night/0 before:opacity-0 before:transition-opacity before:duration-500 night:before:opacity-100",
        open ? "night:bg-night" : "night:bg-transparent",
      )}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between pl-6 pr-4 sm:px-8">
        <Link href="/" aria-label="Katachi, home" className="flex h-11 items-center" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-10 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="py-2 text-sm text-ink-soft transition-colors hover:text-ink night:text-paper/75 night:hover:text-paper"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center md:gap-1">
          <Link href="/account" aria-label={signedIn ? "Your account" : "Sign in"} className={ICON}>
            <User className="h-5 w-5" strokeWidth={1.5} />
            {signedIn && (
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-navy-700 night:bg-glow" />
            )}
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
            className={ICON}
          >
            <ShoppingBag className="h-5 w-5" strokeWidth={1.5} />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                {count}
              </span>
            )}
          </Link>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-menu"
            className={cn(ICON, "md:hidden")}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        id="site-menu"
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-settle md:hidden",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <nav aria-label="Main" className="flex flex-col px-6 pb-6 pt-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="py-3 font-display text-2xl"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
