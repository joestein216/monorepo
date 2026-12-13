"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, generateId } from "ai";
import type { PortfolioContext } from "@/lib/sanity-context";
import type { PortfolioMessage } from "@/lib/portfolio-tools";
import { activeAttemptParts, textOnlyHistory } from "@/lib/portfolio-history";
import { getPromptSuggestions, type PromptSuggestion } from "@/lib/portfolio-navigation";
import { promptInputSchema } from "@/lib/prompt-input";
import { followConversation } from "@/lib/conversation-follow";
import { recoveryMessage } from "@/lib/chat-stream";
import { ConversationLimitError, portfolioChatFetch } from "@/lib/chat-request";
import { Overview } from "./portfolio-content";
import { Conversation } from "./conversation";
import { PortfolioWelcome } from "./portfolio-welcome";
import { PortfolioHeader } from "./portfolio-header";
import { PortfolioFooter } from "./portfolio-footer";
import { Control } from "./control";
import { PortfolioLayout } from "./portfolio-layout";
import { observePromptViewport } from "@/lib/prompt-viewport";
import { getSitePresentation, welcomePresentation, type PortfolioMode, type WelcomeQuestion } from "@/lib/site-presentation";

type PromptChoice = PromptSuggestion | WelcomeQuestion;

const transport = new DefaultChatTransport<PortfolioMessage>({ api: "/api/chat", fetch: portfolioChatFetch,
  prepareSendMessagesRequest: ({ messages }) => ({ body: { messages: textOnlyHistory(messages) } }),
});
export function PortfolioPrototype({ context, loadError, initialMode = "prompt" }: { context: PortfolioContext; loadError?: boolean; initialMode?: PortfolioMode }) {
  const requestStarted = useRef(0);
  const shellRef = useRef<HTMLElement>(null);
  const releasedAttempt = useRef<string | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const exampleScrollRef = useRef<HTMLDivElement>(null);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string | null>(null);
  const [lastSubmissionWasExample, setLastSubmissionWasExample] = useState(false);
  const focusQuestionId = useRef<string | null>(null);
  const [mode, setMode] = useState<PortfolioMode>(initialMode);
  const [input, setInput] = useState("");
  const [suggestionTyping, setSuggestionTyping] = useState(false);
  const [visibleCharacters, setVisibleCharacters] = useState(0);
  const { messages: rawMessages, sendMessage, status, error, setMessages, clearError } = useChat<PortfolioMessage>({ transport });
  const messages = rawMessages.map(message => ({ ...message, parts: activeAttemptParts(message.parts) }));
  const busy = status === "submitted" || status === "streaming";
  const pending = status === "submitted";
  const conversationState = messages.length === 0 ? "idle" : "active";
  const presentation = getSitePresentation(context.siteSettings, Boolean(context.colophonSummary));
  const suggestions = getPromptSuggestions(context.starterTopics ?? [], messages);
  const questionId = messages.findLast((message) => message.role === "user")?.id;

  // A failed network response cannot be normalized by the server. Preserve
  // its status as prose in this assistant turn instead of a separate retry UI.
  useEffect(() => {
    if (!error || busy) return;
    setMessages(current => {
      const last = current.at(-1);
      const limitError = error instanceof ConversationLimitError;
      const statusText = limitError ? error.message : recoveryMessage;
      const statusPart = { type: "text" as const, text: statusText };
      const previousEvents = last?.parts.filter(part => part.type === "data-trace") ?? [];
      const notice = { type: "data-trace" as const, data: {
        id: `client:${generateId()}`, sequence: previousEvents.length, event: limitError ? "request.limited" : "transport.failed", label: limitError ? "This conversation reached its length limit" : "The response connection failed",
        state: "notice" as const, at: new Date().toISOString(), elapsedMs: Date.now() - requestStarted.current,
        details: { question: current.findLast(message => message.role === "user")?.parts.filter(part => part.type === "text").map(part => part.text).join("\n"),
          error: { name: error.name, message: limitError ? statusText : "The HTTP response or streaming connection did not complete. Raw HTTP error bodies are not exposed." }, classification: limitError ? error.code : "browser-transport-error", rule: "honest-operational-prose", action: limitError ? "request-new-conversation-without-retry" : "preserve-this-turn-and-append-status", note: limitError ? "The server rejected the request before generation; the existing new-conversation action clears its history." : "The browser cannot determine whether processing continued on the server." },
      } };
      if (last?.role === "assistant") {
        if (last.parts.some(part => part.type === "text" && part.text === statusText)) return current;
        return [...current.slice(0, -1), { ...last, parts: [...last.parts, statusPart, notice] }];
      }
      return [...current, { id: generateId(), role: "assistant" as const, parts: [statusPart, notice] }];
    });
    clearError();
  }, [error, busy, setMessages, clearError]);

  useEffect(() => {
    if (mode === "prompt" && shellRef.current) return observePromptViewport(shellRef.current);
  }, [mode]);

  // A submission starts a reading task. Focus it once without competing with
  // bounded page scrolling; streaming/completion must never reopen the keyboard.
  useEffect(() => {
    if (mode !== "prompt" || !questionId || focusQuestionId.current !== questionId) return;
    const questions = shellRef.current?.querySelectorAll<HTMLElement>('[data-slot="user-query"]');
    const question = questions?.[questions.length - 1];
    if (question) {
      focusQuestionId.current = null;
      question.focus({ preventScroll: true });
    }
  }, [questionId, mode]);

  useEffect(() => {
    if (!questionId || mode !== "prompt") return;
    const attempt = questionId;
    if (releasedAttempt.current === attempt) return;
    const shell = shellRef.current;
    const questions = shell?.querySelectorAll<HTMLElement>('[data-slot="user-query"]');
    const question = questions?.[questions.length - 1];
    const content = shell?.querySelector<HTMLElement>('[data-slot="turn-list"]');
    const header = shell?.querySelector<HTMLElement>('[data-slot="top-cover"]');
    const control = shell?.querySelector<HTMLElement>('[data-slot="control"]');
    if (question && content && header && control) {
      return followConversation({ question, content, header, control,
        onRelease: () => { releasedAttempt.current = attempt; },
      });
    }
  }, [questionId, mode]);

  // Reset companion exploration independently of generation.
  function resetCompanion() {
    if (exampleScrollRef.current) exampleScrollRef.current.scrollTop = 0;
  }

  const send = (text: string, selectedTopic: PromptChoice | undefined, startedAt: number) => {
    if (busy || !promptInputSchema.safeParse(text).success) return;
    resetCompanion();
    const matchesSelection = (item: PromptChoice) => item.id === selectedSuggestionId && item.prompt === text;
    const topic = selectedTopic ?? suggestions.find(matchesSelection) ?? welcomePresentation.questions.find(matchesSelection);
    setLastSubmissionWasExample(Boolean(topic));
    const turnId = generateId();
    requestStarted.current = startedAt;
    focusQuestionId.current = turnId;
    clearError();
    setInput(text);
    setSelectedSuggestionId(null);
    setSuggestionTyping(false);
    void sendMessage({ id: turnId, role: "user", parts: [{ type: "text", text: text.trim() }] }).finally(() => {
      setSuggestionTyping(false);
      setInput((current) => current === text ? "" : current);
    });
  };

  const submitRevealedSuggestion = useEffectEvent((text: string, startedAt: number) => send(text, undefined, startedAt));
  // All suggestion entry points reveal then submit through the same path. Editing,
  // switching modes, or unmounting cancels the pending reveal/submission.
  useEffect(() => {
    if (!suggestionTyping) return;
    let started: number | undefined;
    let frame: number;
    function reveal(now: number) {
      started ??= now;
      const progress = Math.min(1, (now - started) / 550);
      setVisibleCharacters(Math.ceil(input.length * progress));
      if (progress < 1) frame = requestAnimationFrame(reveal);
      else { setSuggestionTyping(false); submitRevealedSuggestion(input, Date.now()); }
    }
    frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [suggestionTyping, input, selectedSuggestionId]);

  function choose(item: PromptChoice) {
    if (busy) return;
    setSelectedSuggestionId(item.id);
    setInput(item.prompt);
    setVisibleCharacters(0);
    const animate = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setSuggestionTyping(animate);
    if (!animate) send(item.prompt, item, Date.now());
  }

  function changeMode(next: PortfolioMode) { resetCompanion(); focusQuestionId.current = null; setSuggestionTyping(false); setSelectedSuggestionId(null); setMode(next); }
  function resetConversation() {
    resetCompanion();
    focusQuestionId.current = null;
    setMessages([]); clearError(); setInput(""); setSuggestionTyping(false); setSelectedSuggestionId(null); setLastSubmissionWasExample(false); promptRef.current?.focus();
  }

  return <main ref={shellRef} data-slot="portfolio-shell" data-conversation-state={conversationState} data-request-state={pending ? "pending" : status}>
    <PortfolioHeader presentation={presentation} mode={mode} onModeChange={changeMode} />
    {loadError && <p data-slot="error-banner" role="alert">Portfolio data could not be loaded. Please refresh to try again.</p>}
    {mode === "overview" ? <><section data-slot="overview-canvas" aria-label="Portfolio overview"><Overview context={context} /></section><PortfolioFooter presentation={presentation} mode={mode} onModeChange={changeMode} /></> : <PortfolioLayout
      conversation={<Conversation
        welcome={<PortfolioWelcome busy={busy} onChoose={choose} />}
        messages={messages} busy={busy} onResetConversation={resetConversation} />}
      control={<Control copy={presentation.prompt} input={input} visibleInput={suggestionTyping ? input.slice(0, visibleCharacters) : input}
        busy={busy} idle={conversationState === "idle"} lastSubmissionWasExample={lastSubmissionWasExample}
        suggestions={suggestions} promptRef={promptRef} selectRef={selectRef} scrollRef={exampleScrollRef}
        onChange={(value) => { setSuggestionTyping(false); setSelectedSuggestionId(null); setInput(value); }}
        onChoose={choose} onSubmit={() => send(input, undefined, Date.now())}
        footer={<PortfolioFooter presentation={presentation} mode={mode} onModeChange={changeMode} />} />}
    />}
  </main>;
}
