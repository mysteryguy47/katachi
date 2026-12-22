import type { Metadata, Viewport } from "next";
import { Geist, Kalam, Playfair_Display, Playfair_Display_SC } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

// The wordmark, on every page.
const playfairCaps = Playfair_Display_SC({
  variable: "--font-playfair-sc",
  subsets: ["latin"],
  weight: "700",
});

// Its lighter weight signs the note card. Only fetched when that's on the page.
const playfairCapsLight = Playfair_Display_SC({
  variable: "--font-playfair-sc-light",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});

// The handwriting on the note card. Covers Devanagari as well as Latin, so a
// name looks handwritten in either. Only fetched when something uses it.
const kalam = Kalam({
  variable: "--font-kalam",
  subsets: ["latin", "devanagari"],
  weight: ["300", "400"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Katachi: 3D-printed lamps, made one at a time",
    template: "%s | Katachi",
  },
  description:
    "Katachi prints lamps in India, one at a time. Type a name and watch it become a lamp.",
};

export const viewport: Viewport = {
  themeColor: "#02040d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${playfair.variable} ${playfairCaps.variable} ${playfairCapsLight.variable} ${kalam.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}
