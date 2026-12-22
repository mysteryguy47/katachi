import type { Metadata } from "next";
import { PlainPage } from "@/components/plain-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Katachi knows about you, why, and who else sees it, in plain words.",
  alternates: { canonical: "/privacy" },
};

// If the shop starts using another company's service, or keeps something new, say so here.
const SECTIONS = [
  {
    title: "What we ask for",
    body: "Your name and email address, to open an account. If you sign in with Google, it tells us those two and your profile picture. To send you a lamp, we also need your address and mobile number. If you ask for a refund or a replacement, we’ll ask for your unboxing video too.",
  },
  {
    title: "What we use it for",
    body: "Making your order, sending it to you, and writing to you about it. We don’t send newsletters, and we don’t sell your details or lend them to anyone.",
  },
  {
    title: "Who else sees it",
    body: "The companies that make the shop work, and only what each one needs: Google for signing in, Neon for keeping orders, Vercel for running the site, Zoho for payments and email, and the courier who brings your lamp. Some of them keep it on computers outside India.",
  },
  {
    title: "Your card and bank details",
    body: "You give these to Zoho Payments, on its own page. We never see them. It only tells us that you’ve paid.",
  },
  {
    title: "Names you turn into lamps",
    body: "The lamp is drawn on your own phone or computer. The name only reaches us if you share it or ask us about it, because the link has the name in it.",
  },
  {
    title: "Cookies",
    body: "Two small ones keep you signed in for two weeks. Your browser also remembers your cart, the last name you turned into a lamp, and a payment you haven’t finished. There are no trackers and no adverts.",
  },
  {
    title: "How long we keep it",
    body: "Your account, until you ask us to delete it. Your orders, for as long as Indian tax law asks us to keep them. If you type your address and don’t finish paying, we keep it so you needn’t type it again.",
  },
  {
    title: "Seeing it, fixing it, deleting it",
    body: (
      <>
        Write to {SITE.email} and one of us will send you what we have, put it right, or delete it. If something about it
        worries you, tell us at the same address.
      </>
    ),
  },
];

export default function PrivacyPage() {
  return <PlainPage title="Privacy." note="Last changed on 22 December 2026." sections={SECTIONS} />;
}
