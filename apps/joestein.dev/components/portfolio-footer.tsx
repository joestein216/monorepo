import Link from "next/link";
import { BrandHomeLink } from "./brand-mark";
import { ModeControl } from "./mode-control";
import { defaultSitePresentation, type PortfolioMode, type SitePresentation } from "@/lib/site-presentation";

export function PortfolioFooter({ mode, onModeChange, colophon = false, presentation = defaultSitePresentation }: {
  mode?: PortfolioMode;
  onModeChange?: (mode: PortfolioMode) => void;
  colophon?: boolean;
  presentation?: SitePresentation;
}) {
  return <footer data-slot="portfolio-footer">
    <small data-slot="footer-brand"><BrandHomeLink tone="dark" name={presentation.brandName} /></small>
    <section data-slot="footer-links" aria-label="Footer navigation">
      {!colophon && <>
        <Link data-slot="colophon-link" href="/colophon" prefetch={false}>{presentation.colophonLabel}</Link>
        <span data-slot="nav-separator" aria-hidden="true">·</span>
      </>}
      <ModeControl placement="footer" mode={mode} onModeChange={onModeChange} labels={presentation.modes} />
    </section>
  </footer>;
}
