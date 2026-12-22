import { CARD_SIZE } from "@/lib/form/card";
import { shareCard } from "@/lib/share-card";

export const size = CARD_SIZE;
export const contentType = "image/jpeg";
export const alt = "A glowing pleated lamp on a dark table: light, in the form of Noor.";

export default function Image() {
  return shareCard("Noor");
}
