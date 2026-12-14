// App-owned presentation contract, initially adapted from the reference portfolio.
// Discovered evidence is independent of any CMS or generated schema.
import type { Evidence, Source } from "./discovery/types";

export type PortfolioData = {
  sources?: Source[];
  evidence?: Record<string, Evidence>;
  subjectName?: string;
  siteSettings: {
    identity: {
      brandName: string | null;
    } | null;
    modes: {
      prompt: {
        label: string | null;
        navigationLabel: string | null;
      } | null;
      overview: {
        label: string | null;
        navigationLabel: string | null;
      } | null;
    } | null;
    navigation: {
      colophonLabel: string | null;
    } | null;
    promptExperience: {
      maxReceipts: number | null;
      invitation: string | null;
      invitationContinuation: string | null;
      idlePlaceholder: string | null;
      activePlaceholder: string | null;
      activeExamplePlaceholder: string | null;
      idleSelectLabel: string | null;
      activeSelectLabel: string | null;
      activeExampleSelectLabel: string | null;
      submitLabel: string | null;
      pendingLabel: string | null;
      starterQuestions: Array<{
        _key: string;
        question: string | null;
      }> | null;
    } | null;
  } | null;
  colophonSummary: {
    title: string | null;
    subtitle: string | null;
    sections: Array<{
      _key: string;
      heading: string | null;
      anchorId: string | null;
    }> | null;
    plainText: string | null;
    technicalBlocks: Array<
      | {
          _key: string;
          _type: "codeBlock";
          caption: null;
          language: string | null;
          code: string | null;
        }
      | {
          _key: string;
          _type: "mermaidDiagram";
          caption: string | null;
          language: null;
          code: string | null;
        }
    > | null;
    tables: Array<{
      _key: string;
      caption: string | null;
      headers: Array<string> | null;
      rows: Array<{
        _key: string;
        cells: Array<string> | null;
      }> | null;
    }> | null;
    exhibits: Array<{
      _key: string;
      title: string | null;
      caption: string | null;
      accessibleDescription: string | null;
    }> | null;
  } | null;
  about: {
    _id: "about";
    headline: string | null;
    intro: string | null;
    story: Array<{
      children?: Array<{
        marks?: Array<string>;
        text?: string;
        _type: "span";
        _key: string;
      }>;
      style?: "blockquote" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "normal";
      listItem?: "bullet" | "number";
      markDefs?: Array<{
        href?: string;
        _type: "link";
        _key: string;
      }>;
      level?: number;
      _type: "block";
      _key: string;
    }> | null;
    nextRole: {
      status?: string;
      targetTitles?: Array<string>;
      environmentSummary?: string;
    } | null;
    advisory: {
      availabilityNote?: string;
      focusAreas?: Array<{
        title?: string;
        summary?: string;
        _type: "focusArea";
        _key: string;
      }>;
    } | null;
    contact: {
      email?: string;
      github?: string;
      linkedin?: string;
    } | null;
    downloads: Array<{
      _key: string;
      label: string | null;
      description: string | null;
      url: string | null;
      filename: string | null;
    }> | null;
  } | null;
  projects: Array<{
    _id: string;
    title: string | null;
    slug: string | null;
    subtitle: string | null;
    order: number | null;
    liveUrl: string | null;
    repoUrl: string | null;
    problem: string | null;
    architectureNotes: Array<{
      children?: Array<{
        marks?: Array<string>;
        text?: string;
        _type: "span";
        _key: string;
      }>;
      style?: "blockquote" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "normal";
      listItem?: "bullet" | "number";
      markDefs?: Array<{
        href?: string;
        _type: "link";
        _key: string;
      }>;
      level?: number;
      _type: "block";
      _key: string;
    }> | null;
    techStack: Array<{
      _id: string;
      name: string | null;
      slug: string | null;
      category:
        | "AI & Agents"
        | "Backend & Systems"
        | "CMS & Data"
        | "Commerce & POS"
        | "Frontend & UI"
        | null;
      iconKey: string | null;
    }> | null;
  }>;
  roles: Array<{
    _id: string;
    company: string | null;
    title: string | null;
    dateRange: string | null;
    order: number | null;
    roleSummary: string | null;
    technologies: Array<{
      _id: string;
      name: string | null;
      slug: string | null;
      category:
        | "AI & Agents"
        | "Backend & Systems"
        | "CMS & Data"
        | "Commerce & POS"
        | "Frontend & UI"
        | null;
      iconKey: string | null;
    }> | null;
    achievements: Array<{
      _key: string;
      bullet: string | null;
      deepDive: string | null;
      tracks: Array<string> | null;
      includeInDefaultOverview: boolean | null;
      technologies: Array<{
        _id: string;
        name: string | null;
        slug: string | null;
        category:
          | "AI & Agents"
          | "Backend & Systems"
          | "CMS & Data"
          | "Commerce & POS"
          | "Frontend & UI"
          | null;
        iconKey: string | null;
      }> | null;
    }> | null;
  }>;
  education: Array<{
    _id: string;
    institution: string | null;
    credential: string | null;
    fieldOfStudy: string | null;
    status: "coursework" | "earned" | "in-progress" | null;
    dateRange: string | null;
    summary: string | null;
    order: number | null;
  }>;
  courses: Array<{
    _id: string;
    courseCode: string | null;
    title: string | null;
    description: string | null;
    completionStatus: "completed" | "in-progress" | "unspecified" | null;
    topics: Array<string> | null;
    reflection: string | null;
    sourceUrl: string | null;
    education: {
      _id: string;
      institution: string | null;
      credential: string | null;
      fieldOfStudy: string | null;
      status: "coursework" | "earned" | "in-progress" | null;
      dateRange: string | null;
    } | null;
  }>;
  technologies: Array<{
    _id: string;
    name: string | null;
    slug: string | null;
    category:
      | "AI & Agents"
      | "Backend & Systems"
      | "CMS & Data"
      | "Commerce & POS"
      | "Frontend & UI"
      | null;
    iconKey: string | null;
  }>;
};
export type SiteSettings = PortfolioData["siteSettings"];
export type PortfolioContext = PortfolioData & { subjectName: string; starterTopics: { id: string; question: string }[]; sources: Source[]; evidence: Record<string, Evidence> };
