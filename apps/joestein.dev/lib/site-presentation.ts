import type { SITE_SETTINGS_QUERY_RESULT } from "@/sanity.types";

// Supported behavior and routes are code-owned; editorial labels never select them.
export const portfolioModes = [
  { id: "prompt", href: "/?mode=prompt" },
  { id: "overview", href: "/?mode=overview" },
] as const;
export type PortfolioMode = (typeof portfolioModes)[number]["id"];

export const defaultSitePresentation = {
  brandName: "joestein.dev",
  modes: {
    prompt: { label: "Prompt", navigationLabel: "prompt mode" },
    overview: { label: "Overview", navigationLabel: "overview mode" },
  },
  colophonLabel: "Making of joestein.dev",
  prompt: {
    invitation: "Ask anything about Joe’s engineering work.",
    invitationContinuation: "…or start with an example question.",
    idlePlaceholder: "Ask about Joe’s experience, technology, or education.",
    activePlaceholder: "Ask a follow-up or try an example question.",
    activeExamplePlaceholder: "Ask a follow-up or try another example question.",
    idleSelectLabel: "Try an example question",
    activeSelectLabel: "Try an example question",
    activeExampleSelectLabel: "Try an example question",
    submitLabel: "Pull the receipts", pendingLabel: "Pulling Receipts...",
  },
};

const copy = (value: string | null | undefined, fallback: string) => value?.trim() || fallback;
export function getSitePresentation(settings?: SITE_SETTINGS_QUERY_RESULT) {
  const defaults = defaultSitePresentation;
  return {
    brandName: copy(settings?.identity?.brandName, defaults.brandName),
    modes: {
      prompt: { label: copy(settings?.modes?.prompt?.label, defaults.modes.prompt.label), navigationLabel: copy(settings?.modes?.prompt?.navigationLabel, defaults.modes.prompt.navigationLabel) },
      overview: { label: copy(settings?.modes?.overview?.label, defaults.modes.overview.label), navigationLabel: copy(settings?.modes?.overview?.navigationLabel, defaults.modes.overview.navigationLabel) },
    },
    colophonLabel: copy(settings?.navigation?.colophonLabel, defaults.colophonLabel),
    prompt: {
      invitation: copy(settings?.promptExperience?.invitation, defaults.prompt.invitation),
      invitationContinuation: copy(settings?.promptExperience?.invitationContinuation, defaults.prompt.invitationContinuation),
      idlePlaceholder: copy(settings?.promptExperience?.idlePlaceholder, defaults.prompt.idlePlaceholder),
      activePlaceholder: copy(settings?.promptExperience?.activePlaceholder, defaults.prompt.activePlaceholder),
      activeExamplePlaceholder: copy(settings?.promptExperience?.activeExamplePlaceholder, defaults.prompt.activeExamplePlaceholder),
      idleSelectLabel: copy(settings?.promptExperience?.idleSelectLabel, defaults.prompt.idleSelectLabel),
      activeSelectLabel: copy(settings?.promptExperience?.activeSelectLabel, defaults.prompt.activeSelectLabel),
      activeExampleSelectLabel: copy(settings?.promptExperience?.activeExampleSelectLabel, defaults.prompt.activeExampleSelectLabel),
      submitLabel: copy(settings?.promptExperience?.submitLabel, defaults.prompt.submitLabel),
      pendingLabel: copy(settings?.promptExperience?.pendingLabel, defaults.prompt.pendingLabel),
    },
  };
}
export type SitePresentation = ReturnType<typeof getSitePresentation>;
