"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { Collapsible } from "@base-ui-components/react/collapsible";
import type { PromptSuggestion } from "@/lib/portfolio-navigation";

type Props = { items: PromptSuggestion[]; disabled: boolean; onChoose: (item: PromptSuggestion) => void };

export function ExamplePromptSelect({ items, disabled, onChoose, selectRef }: Props & { selectRef: RefObject<HTMLSelectElement | null> }) {
  const id = useId();
  return <span data-slot="example-picker">
    <label htmlFor={id} data-slot="visually-hidden">Try an example question</label>
    <select ref={selectRef} id={id} data-slot="example-select" disabled={disabled || !items.length}
      value="" aria-describedby={`${id}-help`}
      onChange={(event) => {
        const item = items.find((item) => item.id === event.target.value);
        event.currentTarget.value = "";
        if (item) onChoose(item);
      }}>
      <option value="">Try an example question</option>
      {items.map((item) => <option key={item.id} value={item.id} data-tier={item.tier} data-origin-id={item.originTopicId}>{item.prompt}</option>)}
    </select>
    <span data-slot="example-picker-icon" aria-hidden="true">▾</span>
    <span id={`${id}-help`} data-slot="visually-hidden">Optional. Choosing an example types it into the question box and sends it automatically.</span>
  </span>;
}

type CompanionProps = Props & {
  selectRef: RefObject<HTMLSelectElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  idle: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export function ExamplePrompts({ items, disabled, onChoose, selectRef, scrollRef, idle, expanded, onExpandedChange }: CompanionProps) {
  const region = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusWasInside = useRef(false);
  const listId = useId();
  const hasItems = items.length > 0;

  // CSS owns layout and scroll affordances. Observe visibility only to
  // recover focus if a constrained viewport hides the focused companion.
  useEffect(() => {
    const element = region.current;
    if (!element || !window.ResizeObserver) return;
    const observer = new window.ResizeObserver(() => {
      if (focusWasInside.current && !element.getClientRects().length &&
          (document.activeElement === document.body || element.contains(document.activeElement))) {
        selectRef.current?.focus({ preventScroll: true });
        focusWasInside.current = false;
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasItems, selectRef]);

  if (!hasItems) return null;
  return <section data-slot="example-prompts" data-expanded={expanded} aria-label="Example question suggestions">
    <Collapsible.Root open={expanded} onOpenChange={onExpandedChange} render={<nav ref={region}
      aria-label="Example questions" data-slot="topic-bladder"
      onFocusCapture={() => { focusWasInside.current = true; }}
      onBlurCapture={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusWasInside.current = false; }}
      onKeyDown={(event) => { if (event.key === "Escape" && !idle && expanded) { onExpandedChange(false); trigger.current?.focus(); } }} />}>
      {!idle && <Collapsible.Trigger ref={trigger} data-slot="examples-toggle" aria-controls={listId}
        aria-label={expanded ? "Collapse example questions" : "Expand example questions"}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={expanded ? "m6 9 6 6 6-6" : "m6 15 6-6 6 6"} />
        </svg>
      </Collapsible.Trigger>}
      <div ref={scrollRef} data-slot="topic-scroll" role={idle ? undefined : "group"} aria-label={idle ? undefined : "Scrollable example questions"} tabIndex={idle ? undefined : 0}>
        <ul id={listId} data-slot="topic-list" role="list" aria-label="Example questions">
          {items.map((item) => <li key={item.id} data-slot="topic-item" data-topic-id={item.id}
            data-tier={item.tier} data-origin-id={item.originTopicId}>
            <button type="button" disabled={disabled}
              aria-label={item.tier === "contextual" ? `Follow-up on ${item.originLabel}: ${item.prompt}` : undefined}
              onClick={() => onChoose(item)}>{item.prompt}</button>
          </li>)}
        </ul>
      </div>
    </Collapsible.Root>
  </section>;
}
