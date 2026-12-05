"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Collapsible } from "@base-ui-components/react/collapsible";
import type { PromptSuggestion } from "@/lib/portfolio-navigation";

type Props = { items: PromptSuggestion[]; disabled: boolean; onChoose: (item: PromptSuggestion) => void };

export function ExamplePromptSelect({ items, disabled, onChoose, selectRef }: Props & { selectRef: RefObject<HTMLSelectElement | null> }) {
  const id = useId();
  return <span data-slot="example-picker">
    <label htmlFor={id} data-slot="visually-hidden">Example prompts</label>
    <select ref={selectRef} id={id} data-slot="example-select" disabled={disabled || !items.length}
      value="" aria-describedby={`${id}-help`}
      onChange={(event) => {
        const item = items.find((item) => item.id === event.target.value);
        event.currentTarget.value = "";
        if (item) onChoose(item);
      }}>
      <option value="">Example prompts</option>
      {items.map((item) => <option key={item.id} value={item.id} data-tier={item.tier} data-origin-id={item.originTopicId}>{item.prompt}</option>)}
    </select>
    <span data-slot="example-picker-icon" aria-hidden="true">▾</span>
    <span id={`${id}-help`} data-slot="visually-hidden">Optional. Choosing an example types it into the question box and sends it automatically.</span>
  </span>;
}

type CompanionProps = Props & {
  selectRef: RefObject<HTMLSelectElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export function ExamplePrompts({ items, disabled, onChoose, selectRef, scrollRef, expanded, onExpandedChange }: CompanionProps) {
  const region = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusWasInside = useRef(false);
  const listId = useId();
  const [overflow, setOverflow] = useState(false);
  const hasItems = items.length > 0;

  // Observe the actual scrollport and the natural content height, not a count
  // of prompts. The browser owns wrapping, sizing, and normal scrolling.
  useEffect(() => {
    const element = region.current;
    const scroll = scrollRef.current;
    const content = list.current;
    if (!element || !scroll || !content) return;
    let frame = 0;
    function measure() {
      frame = 0;
      if (!scroll || !element) return;
      if (!element.getClientRects().length && focusWasInside.current &&
          (document.activeElement === document.body || element.contains(document.activeElement))) {
        selectRef.current?.focus({ preventScroll: true });
        focusWasInside.current = false;
      }
      // Ignore hidden geometry. On reappearance the observer measures again.
      if (scroll.clientHeight === 0) return;
      const next = scroll.scrollHeight > scroll.clientHeight + 1;
      if (!next && !expanded && document.activeElement === trigger.current) {
        scroll.focus({ preventScroll: true });
      }
      setOverflow(next);
    }
    function schedule() { if (!frame) frame = window.requestAnimationFrame(measure); }
    const observer = window.ResizeObserver ? new window.ResizeObserver(schedule) : undefined;
    observer?.observe(element);
    observer?.observe(scroll);
    observer?.observe(content);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [hasItems, expanded, scrollRef, selectRef]);

  if (!hasItems) return null;
  return <section data-slot="example-prompts" data-expanded={expanded} aria-label="Example prompt suggestions">
    <Collapsible.Root open={expanded} onOpenChange={onExpandedChange} render={<nav ref={region}
      aria-label="Example prompts" data-slot="topic-bladder"
      onFocusCapture={() => { focusWasInside.current = true; }}
      onBlurCapture={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusWasInside.current = false; }}
      onKeyDown={(event) => { if (event.key === "Escape" && expanded) { onExpandedChange(false); trigger.current?.focus(); } }} />}>
      {(expanded || overflow) && <div data-slot="example-controls">
        <Collapsible.Trigger ref={trigger} data-slot="examples-toggle" aria-controls={listId}
          aria-label={expanded ? "Collapse example prompts" : "Expand example prompts"}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={expanded ? "m6 9 6 6 6-6" : "m6 15 6-6 6 6"} />
          </svg>
        </Collapsible.Trigger>
        {overflow && <span data-slot="example-scroll-hint" aria-hidden="true">Scroll for more</span>}
      </div>}
      <div ref={scrollRef} data-slot="topic-scroll" role="group" aria-label="Scrollable example prompts" tabIndex={overflow ? 0 : -1}>
        <ul ref={list} id={listId} data-slot="topic-list" role="list" aria-label="Example prompts">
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
