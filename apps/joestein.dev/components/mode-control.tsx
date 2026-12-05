import Link from "next/link";
import { Fragment } from "react";
import { portfolioModes, type PortfolioMode, type SitePresentation } from "@/lib/site-presentation";

export type ModeControlProps = {
  placement: "header" | "footer";
  mode?: PortfolioMode;
  onModeChange?: (mode: PortfolioMode) => void;
  labels: SitePresentation["modes"];
};

// Context is supplied by the caller. No URL/DOM inspection or independent fetch.
export function ModeControl({ placement, mode, onModeChange, labels }: ModeControlProps) {
  const options = portfolioModes.filter((item) => item.id !== mode);
  return <nav aria-label={placement === "header" ? "Portfolio mode" : "Footer mode"} data-slot="mode-control" data-placement={placement}>
    {options.map((item, index) => <Fragment key={item.id}>
      {index > 0 && <span data-slot="nav-separator" aria-hidden="true">·</span>}
      {onModeChange ? <button type="button" data-mode={item.id} onClick={() => onModeChange(item.id)}>
        {labels[item.id].navigationLabel}
      </button> : <Link href={item.href} prefetch={false} data-mode={item.id}>
        {labels[item.id].label}
      </Link>}
    </Fragment>)}
  </nav>;
}
