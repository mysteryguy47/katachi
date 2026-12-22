import type { Viewport } from "next";
import { HomePage } from "@/components/home/home-page";
import { NIGHT } from "@/lib/site";

export const viewport: Viewport = { themeColor: NIGHT };

export default function Home() {
  return <HomePage />;
}
