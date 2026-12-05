import { BrandHomeLink } from "./brand-mark";
import { PortfolioNavigation } from "./portfolio-navigation";
import { defaultSitePresentation, type PortfolioMode, type SitePresentation } from "@/lib/site-presentation";

export function PortfolioFooter({ mode, onModeChange, colophon = false, presentation = defaultSitePresentation }: {
  mode?: PortfolioMode;
  onModeChange?: (mode: PortfolioMode) => void;
  colophon?: boolean;
  presentation?: SitePresentation;
}) {
  return <footer data-slot="portfolio-footer">
    <small data-slot="footer-brand"><BrandHomeLink tone="dark" name={presentation.brandName} /></small>
    <PortfolioNavigation placement="footer" mode={mode} onModeChange={onModeChange} colophon={colophon} presentation={presentation} />
  </footer>;
}
