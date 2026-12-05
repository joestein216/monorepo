import type { PromptSuggestion } from "@/lib/portfolio-navigation";
import type { SitePresentation } from "@/lib/site-presentation";

export function PortfolioWelcome({
  copy, starters, busy, onChoose,
}: {
  copy: SitePresentation["prompt"];
  starters: PromptSuggestion[];
  busy: boolean;
  onChoose: (item: PromptSuggestion) => void;
}) {
  return (
    <section data-slot="portfolio-welcome" aria-label="Welcome">
      <h2 data-slot="hero-headline">{copy.invitation}</h2>
      {starters.length > 0 && <>
        <p data-slot="hero-subtitle">{copy.invitationContinuation}</p>
        <ul data-slot="welcome-questions" aria-label="Starter questions">
          {starters.map(item => (
            <li key={item.id}>
              <button type="button" disabled={busy} onClick={() => onChoose(item)}>{item.prompt}</button>
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}
