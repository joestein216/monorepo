import Image from "next/image";
import { Fragment } from "react";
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
      <p>{copy.invitation}</p>
      <p data-slot="welcome-questions">
        Explore{" "}
        {copy.questions.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 && (index === copy.questions.length - 1 ? ", or " : ", ")}
            <button type="button" disabled={busy} onClick={() => onChoose(item)}>{item.label}</button>
          </Fragment>
        ))}
        .
      </p>
      <p data-slot="welcome-closing">{copy.closing}</p>
      <Image data-slot="welcome-banner" src="/brand/welcome-banner.svg"
        width={873} height={295} unoptimized
        alt="Bring your things… do your thing! A gramophone connects familiar inputs to digital outcomes." />
    </section>
  );
}
