"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StillStage } from "@/components/still-stage";
import { Button, ButtonLink } from "@/components/ui/button";

export function ErrorStage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StillStage word="Oops" title="Something went wrong">
      <div>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-paper/80 xl:text-lg xl:leading-relaxed">
          Something went wrong on our side, not yours. Try once more, and if it keeps happening,{" "}
          <Link href="/contact" className="underline underline-offset-4">
            tell us
          </Link>
          {error.digest ? ` and mention ${error.digest}.` : "."}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button variant="light" size="lg" onClick={() => retry()}>
            Try again
          </Button>
          <ButtonLink href="/" variant="lightOutline" size="lg">
            Go home
          </ButtonLink>
        </div>
      </div>
    </StillStage>
  );
}
