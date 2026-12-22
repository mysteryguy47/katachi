import type { Metadata } from "next";
import { FilmIt } from "@/components/film-it";
import { PlainPage } from "@/components/plain-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shipping and returns",
  description: "Free delivery anywhere in India, a six-month warranty on every lamp, and how refunds and replacements work.",
  alternates: { canonical: "/shipping" },
};

const SECTIONS = [
  {
    title: "Printed after you order",
    body: "Nothing waits in a warehouse. Each piece is started when you order it and usually leaves us in 4 to 10\u00a0days.",
  },
  {
    title: "Delivery is free",
    body: "Anywhere in India, by tracked courier. The price you see is the price you pay.",
  },
  {
    title: "What your video should show",
    body: "The sealed box and its label first, then the tape being cut, then everything inside until it’s out and working. Film it in one take. We watch each one ourselves, and can only refund or replace a piece once we’re satisfied its video is genuine.",
  },
  {
    title: "If it arrives damaged or wrong",
    body: `Write to ${SITE.email} within 48\u00a0hours of delivery, with your order number and the video. We’ll replace the piece or give your money back.`,
  },
  {
    title: "Six-month warranty",
    body: "Every lamp is covered for six months from the day it reaches you. If it stops working in ordinary use, send us its unboxing video and a short clip of what’s wrong, and we’ll repair or replace it. Drops, water, strong sun and hotter bulbs aren’t covered.",
  },
  {
    title: "If you change your mind",
    body: "Tell us before we start printing, and we’ll cancel the order and give back all of your money. After that it’s being made for you, so we can’t take it back.",
  },
  {
    title: "Refunds",
    body: "Money goes back the way you paid it. Banks can take a few days to show it.",
  },
];

export default function ShippingPage() {
  return (
    <PlainPage title="Shipping and returns." sections={SECTIONS}>
      <FilmIt link={false} />
    </PlainPage>
  );
}
