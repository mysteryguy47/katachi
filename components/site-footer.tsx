import Link from "next/link";
import { Logo } from "@/components/logo";
import { WaveEdge } from "@/components/wave-edge";
import { THANKS } from "@/components/brand-art";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/products", label: "Lamps" },
      { href: "/account", label: "Your orders" },
    ],
  },
  {
    title: "Katachi",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/shipping", label: "Shipping and returns" },
      { href: "/care", label: "Looking after your lamp" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

/** The navy border of the note card: every page ends the way the card does. */
export function SiteFooter() {
  return (
    <footer className="relative mt-24 bg-navy-800 text-paper waiting:invisible">
      <WaveEdge className="text-navy-800" />
      <div className="mx-auto max-w-7xl px-6 pb-10 pt-16 sm:px-8 sm:pt-20">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Logo />
            <p className="mt-5 max-w-60 text-sm leading-relaxed text-paper/75">
              3D-printed lamps, made one at a time.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="font-display text-lg">{column.title}</h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-block py-1.5 text-sm text-paper/75 transition-colors hover:text-paper"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-center gap-6">
          <svg
            viewBox={THANKS.viewBox}
            className="h-4"
            fill="currentColor"
            role="img"
            aria-label="Arigatou gozaimasu. Thank you."
          >
            <path d={THANKS.path} />
          </svg>
          <p className="text-xs text-paper/70">© Katachi</p>
        </div>
      </div>
    </footer>
  );
}
