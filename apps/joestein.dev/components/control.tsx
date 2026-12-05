import type { ReactNode, RefObject } from "react";
import type { PromptSuggestion } from "@/lib/portfolio-navigation";
import type { SitePresentation } from "@/lib/site-presentation";
import { PromptComposer } from "./prompt-composer";
import { ExamplePrompts } from "./example-prompts";

export function Control({
  copy, input, visibleInput, busy, idle, lastSubmissionWasExample,
  suggestions, expanded, promptRef, selectRef, scrollRef,
  onChange, onChoose, onSubmit, onExpandedChange, footer,
}: {
  copy: SitePresentation["prompt"];
  input: string;
  visibleInput: string;
  busy: boolean;
  idle: boolean;
  lastSubmissionWasExample: boolean;
  suggestions: PromptSuggestion[];
  expanded: boolean;
  promptRef: RefObject<HTMLTextAreaElement | null>;
  selectRef: RefObject<HTMLSelectElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  onChange: (value: string) => void;
  onChoose: (item: PromptSuggestion) => void;
  onSubmit: () => void;
  onExpandedChange: (expanded: boolean) => void;
  footer?: ReactNode;
}) {
  return (
    <section aria-label="Question composer and example questions" data-slot="prompt-dock" data-surface="paper"
      data-conversation-state={idle ? "idle" : "active"}>
      <section data-slot="prompt-dock-inner" aria-label="Conversation controls">
        <PromptComposer copy={copy} input={input} visibleInput={visibleInput}
          busy={busy} idle={idle} lastSubmissionWasExample={lastSubmissionWasExample}
          suggestions={suggestions} promptRef={promptRef} selectRef={selectRef}
          onChange={onChange} onChoose={onChoose} onSubmit={onSubmit} />
        <ExamplePrompts items={suggestions} disabled={busy} selectRef={selectRef} scrollRef={scrollRef}
          idle={idle} expanded={expanded} onExpandedChange={onExpandedChange} onChoose={onChoose} />
      </section>
      {footer}
    </section>
  );
}
