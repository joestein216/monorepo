import { BrandHomeLink } from "./brand-mark";
import { PortfolioNavigation } from "./portfolio-navigation";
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
      <PortfolioNavigation placement="header" mode={mode} onModeChange={onModeChange} colophon={colophon} presentation={presentation} />
    </section>
  </header>;
}
