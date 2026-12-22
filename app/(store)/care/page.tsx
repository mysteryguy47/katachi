import type { Metadata } from "next";
import { PlainLink, PlainPage } from "@/components/plain-page";

export const metadata: Metadata = {
  title: "Looking after your lamp",
  description: "How to clean a 3D-printed lamp, where to stand it, and which light to use.",
  alternates: { canonical: "/care" },
};

const SECTIONS = [
  { title: "Dust it dry", body: "Use a dry, soft cloth. Solvents and abrasive cleaners leave marks on a printed surface." },
  { title: "Keep it out of strong sun", body: "Hours of direct sunlight fade the colour over time, and the heat can soften the plastic." },
  { title: "Use the light it came with", body: "A hotter bulb than the lamp was made for can warp the shade." },
  { title: "Keep it indoors", body: "Unless its own page says otherwise, it isn’t made for rain or a bathroom." },
  {
    title: "If it stops working",
    body: (
      <>
        Every lamp has a six-month warranty. <PlainLink href="/shipping">Shipping and returns</PlainLink> says how to use
        it.
      </>
    ),
  },
];

export default function CarePage() {
  return <PlainPage title="Looking after your lamp." sections={SECTIONS} />;
}
