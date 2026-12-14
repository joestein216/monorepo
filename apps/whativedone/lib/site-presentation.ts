import type { SiteSettings } from "./portfolio-context";

// Supported behavior and routes are code-owned; editorial labels never select them.
export type PortfolioMode = "prompt" | "overview";

// Temporary editorial welcome for the reading-continuity experiment.
// Keep the existing CMS invitation fields intact until the welcome is modelled.
export const welcomePresentation = {
  eyebrow: "An interactive portfolio",
  heading: "Explore this portfolio.",
  invitation: "Ask anything, in your own words. Not sure where to begin?",
  questions: [
    { id: "welcome:who", prompt: "Who is this person?", label: "their background" },
    { id: "welcome:systems", prompt: "What projects stand out?", label: "projects" },
    { id: "welcome:approach", prompt: "What professional experience was discovered?", label: "experience" },
    { id: "welcome:business", prompt: "What has this person studied?", label: "education" },
  ],
  closing: "Explore the work, experience, and ideas discovered from public sources.",
};
export type WelcomeQuestion = (typeof welcomePresentation.questions)[number];

export const defaultSitePresentation = {
  brandName: "whativedone",
  hasColophon: false,
  modes: {
    prompt: { label: "Prompt", navigationLabel: "prompt mode" },
    overview: { label: "Overview", navigationLabel: "overview mode" },
  },
  colophonLabel: "Portfolio notes",
  prompt: {
    invitation: "Ask about this discovered portfolio.",
    invitationContinuation: "…or start with an example question.",
    idlePlaceholder: "Ask about experience, projects, or technical interests.",
    activePlaceholder: "Ask a follow-up or try an example question.",
    activeExamplePlaceholder: "Ask a follow-up or try another example question.",
    idleSelectLabel: "Try an example question",
    activeSelectLabel: "Try an example question",
    activeExampleSelectLabel: "Try an example question",
    submitLabel: "Ask question", pendingLabel: "Processing...",
  },
};

const copy = (value: string | null | undefined, fallback: string) => value?.trim() || fallback;
export function getSitePresentation(settings?: SiteSettings, hasColophon = false) {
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
