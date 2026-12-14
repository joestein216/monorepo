import Link from "next/link";
import type { PortfolioMode, SitePresentation } from "@/lib/site-presentation";

export function PortfolioNavigation({
  placement, mode = "prompt", onModeChange, colophon = false, presentation,
}: {
  placement: "header" | "footer";
  mode?: PortfolioMode;
  onModeChange?: (mode: PortfolioMode) => void;
  colophon?: boolean;
  presentation: SitePresentation;
}) {
  const alternative = mode === "prompt" ? "overview" : "prompt";

  return (
    <nav data-slot="portfolio-navigation" data-placement={placement}
      aria-label={placement === "header" ? "Portfolio navigation" : "Footer navigation"}>
      {colophon
        ? <Link href="/?mode=prompt" prefetch={false} data-mode="prompt">{presentation.modes.prompt.label}</Link>
        : presentation.hasColophon ? <Link href="/colophon" prefetch={false} data-slot="colophon-link">{presentation.colophonLabel}</Link> : null}
      {(colophon || presentation.hasColophon) && <span aria-hidden="true">·</span>}
      {colophon
        ? <Link href="/?mode=overview" prefetch={false} data-mode="overview">{presentation.modes.overview.label}</Link>
        : onModeChange
          ? <button type="button" data-mode={alternative} onClick={() => onModeChange(alternative)}>
              {presentation.modes[alternative].navigationLabel}
            </button>
          : <Link href={`/?mode=${alternative}`} prefetch={false} data-mode={alternative}>
              {presentation.modes[alternative].label}
            </Link>}
    </nav>
  );
}
