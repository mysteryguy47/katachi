"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { sessionChanged } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/utils";

export function SignOutButton({ redirectTo = "/", className }: { redirectTo?: string; className?: string }) {
  const router = useRouter();
  const [leaving, startLeaving] = useTransition();
  return (
    <button
      type="button"
      disabled={leaving}
      className={cn("tap text-[15px] text-ink-soft underline underline-offset-4 hover:text-ink", className)}
      onClick={() =>
        startLeaving(async () => {
          await fetch("/api/auth/session", { method: "DELETE" });
          sessionChanged();
          router.replace(redirectTo);
          router.refresh();
        })
      }
    >
      {leaving ? "Signing out…" : "Sign out"}
    </button>
  );
}
