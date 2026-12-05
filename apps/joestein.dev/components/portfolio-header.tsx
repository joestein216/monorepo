import Link from "next/link";
import { BrandHomeLink } from "./brand-mark";
import { ModeControl } from "./mode-control";
import { defaultSitePresentation, type PortfolioMode, type SitePresentation } from "@/lib/site-presentation";

export function PortfolioHeader({ mode, onModeChange, colophon = false, presentation = defaultSitePresentation }: {
  mode?: PortfolioMode;
  onModeChange?: (mode: PortfolioMode) => void;
  colophon?: boolean;
  presentation?: SitePresentation;
}) {
  return <header data-slot="top-cover" data-surface="cover">
    <section data-slot="top-cover-inner" aria-label="Portfolio header">
      {colophon ? <p data-slot="brand-title"><BrandHomeLink tone="light" name={presentation.brandName} /></p> : <h1 data-slot="brand-title"><BrandHomeLink tone="light" name={presentation.brandName} /></h1>}
      <section data-slot="header-actions" aria-label="Portfolio navigation">
        {!colophon && <>
        <Link data-slot="colophon-link" href="/colophon" prefetch={false}>{presentation.colophonLabel}</Link>
        <span data-slot="nav-separator" aria-hidden="true">·</span>
      </>}
        <ModeControl placement="header" mode={mode} onModeChange={onModeChange} labels={presentation.modes} />
      </section>
    </section>
  </header>;
}
