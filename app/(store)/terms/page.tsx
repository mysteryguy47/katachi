import type { Metadata } from "next";
import { PlainLink, PlainPage } from "@/components/plain-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms",
  description: "What you agree to when you buy a lamp from Katachi, in plain words.",
  alternates: { canonical: "/terms" },
};

const SECTIONS = [
  {
    title: "Who you’re buying from",
    body: `${SITE.business}. You can write to us at ${SITE.email}.`,
  },
  {
    title: "Your order",
    body: "It’s placed once your payment goes through, and we’ll email you its number. If it turns out we can’t make it, we’ll tell you and give back everything you paid. To order you need to be 18, or have an adult order for you.",
  },
  {
    title: "Prices and payment",
    body: `Prices are in rupees, and delivery is free anywhere in India.${SITE.gstin && ` They include GST, and our GST number is ${SITE.gstin}.`} You pay through Zoho Payments, and we never see your card or bank details.`,
  },
  {
    title: "What a printed lamp is like",
    body: "Each one is printed in layers, one at a time. Fine lines, and small differences in colour and texture from one to the next, are how it’s made rather than faults. Screens and drawings can show its colour a little differently too.",
  },
  {
    title: "Refunds, replacements and the warranty",
    body: (
      <>
        All of these need a video of you opening the box. How they work is on the{" "}
        <PlainLink href="/shipping">shipping and returns</PlainLink> page. None of it takes away the rights Indian law
        gives you.
      </>
    ),
  },
  {
    title: "Living with it",
    body: (
      <>
        <PlainLink href="/care">Looking after your lamp</PlainLink> says how to keep it well. Damage from a hotter bulb,
        water or strong sun isn’t a fault in the lamp.
      </>
    ),
  },
  {
    title: "Whose design it is",
    body: "Each design belongs to whoever drew it: the designer named on its page, or us. Buying a lamp makes the lamp yours, but not the right to copy its design or sell copies.",
  },
  {
    title: "The lamp your name makes",
    body: "It’s a drawing, and yours to keep and share. It isn’t an order, and asking us about one doesn’t commit you to anything.",
  },
  {
    title: "If these terms change",
    body: "The ones that count are those that were on this page the day you ordered. Indian law applies to them.",
  },
];

export default function TermsPage() {
  return <PlainPage title="Terms." note="Last changed on 22 December 2026." sections={SECTIONS} />;
}
