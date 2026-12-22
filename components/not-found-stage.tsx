import { StillStage } from "@/components/still-stage";
import { ButtonLink } from "@/components/ui/button";

export function NotFoundStage() {
  return (
    <StillStage word="Lost" title="Page not found">
      <div>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-paper/80 xl:text-lg xl:leading-relaxed">
          There&rsquo;s nothing at this address, so here is the word itself, as a lamp.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink href="/" variant="light" size="lg">
            Go home
          </ButtonLink>
          <ButtonLink href="/products" variant="lightOutline" size="lg">
            See our lamps
          </ButtonLink>
        </div>
      </div>
    </StillStage>
  );
}
