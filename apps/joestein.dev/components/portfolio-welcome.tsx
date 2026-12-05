import { welcomePresentation as copy, type WelcomeQuestion } from "@/lib/site-presentation";

export function PortfolioWelcome({
  busy, onChoose,
}: {
  busy: boolean;
  onChoose: (item: WelcomeQuestion) => void;
}) {
  return (
    <section data-slot="portfolio-welcome" aria-label="Welcome">
      <p data-slot="welcome-eyebrow">{copy.eyebrow}</p>
      <h2 data-slot="hero-headline">{copy.heading}</h2>
      <p>{copy.introduction}</p>
      <p>{copy.invitation}</p>
      <ul data-slot="welcome-questions" aria-label="Introductory questions">
        {copy.questions.map(item => (
          <li key={item.id}>
            <button type="button" disabled={busy} onClick={() => onChoose(item)}>{item.prompt}</button>
          </li>
        ))}
      </ul>
      <p data-slot="welcome-closing">{copy.closing}</p>
    </section>
  );
}
