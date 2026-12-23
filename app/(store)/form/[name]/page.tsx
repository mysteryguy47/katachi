import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { HomePage } from "@/components/home/home-page";
import { CARD_SIZE, cardPath } from "@/lib/form/card";
import { NIGHT } from "@/lib/site";
import { sharedName } from "./shared-name";

/** A shared link: the home page, already lit with the name in the address. */

// Made again within the hour, so a sale that ends leaves the page too.
export const revalidate = 3600;

export const viewport: Viewport = { themeColor: NIGHT };

// Each name is drawn the first time someone opens it, then kept.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/form/[name]">): Promise<Metadata> {
  const name = sharedName((await params).name);
  if (!name) return {};
  const title = `${name}, as a lamp`;
  const description = `This is the lamp the name ${name} makes. Type yours.`;
  return {
    title,
    description,
    // People's names don't belong in search results.
    robots: { index: false, follow: true },
    openGraph: { title, description, siteName: "Katachi", type: "website", images: [{ url: cardPath(name), ...CARD_SIZE, alt: title }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function SharedForm({ params }: PageProps<"/form/[name]">) {
  const name = sharedName((await params).name);
  if (!name) redirect("/");
  return <HomePage name={name} />;
}
