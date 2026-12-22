import { shareCard } from "@/lib/share-card";
import { sharedName } from "../shared-name";

/** The picture for a shared name, also used in that customer's emails. */

// Drawn the first time it's asked for, then kept.
export const dynamic = "force-static";
export function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: RouteContext<"/form/[name]/card.jpg">) {
  return shareCard(sharedName((await params).name) || "Noor");
}
