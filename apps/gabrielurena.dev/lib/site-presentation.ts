import type { SITE_SETTINGS_QUERY_RESULT } from "@/sanity.types";

// Supported behavior and routes are code-owned; editorial labels never select them.
export type PortfolioMode = "prompt" | "overview";

// Temporary editorial welcome for the reading-continuity experiment.
// Keep the existing CMS invitation fields intact until the welcome is modelled.
export const welcomePresentation = {
  eyebrow: "An interactive portfolio",
  heading: "Get to know Gabriel.",
  invitation: "Ask anything, in your own words. Not sure where to begin?",
  questions: [
    { id: "welcome:who", prompt: "Who is Gabriel?", label: "who Gabriel is" },
    { id: "welcome:systems", prompt: "What projects has Gabriel worked on?", label: "projects" },
    { id: "welcome:approach", prompt: "What is Gabriel’s professional experience?", label: "experience" },
    { id: "welcome:business", prompt: "What has Gabriel studied?", label: "education" },
  ],
  closing: "Answers are based on published portfolio content.",
};
export type WelcomeQuestion = (typeof welcomePresentation.questions)[number];

export const defaultSitePresentation = {
  brandName: "gabrielurena.dev",
  hasColophon: false,
  modes: {
    prompt: { label: "Prompt", navigationLabel: "prompt mode" },
    overview: { label: "Overview", navigationLabel: "overview mode" },
  },
  colophonLabel: "Portfolio notes",
  prompt: {
    invitation: "Ask about Gabriel’s published portfolio.",
    invitationContinuation: "…or start with an example question.",
    idlePlaceholder: "Ask about Gabriel’s experience, technology, or education.",
    activePlaceholder: "Ask a follow-up or try an example question.",
    activeExamplePlaceholder: "Ask a follow-up or try another example question.",
    idleSelectLabel: "Try an example question",
    activeSelectLabel: "Try an example question",
    activeExampleSelectLabel: "Try an example question",
    submitLabel: "Ask question", pendingLabel: "Processing...",
  },
};

const copy = (value: string | null | undefined, fallback: string) => value?.trim() || fallback;
export function getSitePresentation(settings?: SITE_SETTINGS_QUERY_RESULT, hasColophon = false) {
  const defaults = defaultSitePresentation;
  return {
    hasColophon,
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
