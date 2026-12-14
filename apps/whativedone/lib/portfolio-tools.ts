import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import type { PortfolioData } from "./portfolio-topics";
import { followUpsSchema, followUpGuidance, MAX_FOLLOW_UPS, MAX_FOLLOW_UP_CHARACTERS } from "./portfolio-topics";
import { getReceiptCatalog } from "./receipt-catalog";
import type { DiagnosticRecorder, TurnDiagnostic } from "./turn-diagnostics";
import { DEFAULT_MAX_RECEIPTS, getReceiptPolicy, receiptSelectionGuidance } from "./receipt-policy";

export const createReceiptsInputSchema = (maximum: number) => z.object({
  selectionDecision: z.enum(["selected", "not-needed", "no-match"]).optional().catch(undefined).describe("Report selected when proposing receipts, not-needed when the answer needs no supporting work, or no-match when no relevant catalog evidence was found. This is an observational assessment, not a guarantee or instruction to skip enrichment."),
  selectionNote: z.string().optional().catch(undefined).describe("Optional brief explanation of that selection decision; no hidden reasoning or step-by-step deliberation."),
  receipts: z.array(z.object({
    id: z.string().min(1).describe(
      "Copy an exact id from PORTFOLIO_JSON.receiptCatalog. Only these entries are selectable. Never use a role ID, slug, title, or starter-topic ID.",
    ),
    relevanceScore: z.number().min(1).max(100).describe(
      "An honest 1–100 score for how strongly this work substantiates the visitor’s specific prompt. Score courses, projects, and achievements together on the same relevance scale, without a type preference. Score the evidence, not merely a keyword match.",
    ),
    matchReason: z.string().trim().optional().describe(
      "Optional concise explanation of this match. Omit when unavailable; the receipt remains valid without a separate reason.",
    ),
    tailoredNarrative: z.string().trim().min(1).describe(
      "A complete, self-contained 2–3 sentence third-person narrative. For work, combine the available responsibilities, outcomes, implementation, or context from bullet/deepDive or problem/architectureNotes. Do not require every record to contain both an outcome and implementation. For coursework, synthesize relevant subjects from the description and topics rather than echoing the catalog or listing topics. Use the subject’s reflection for their personal experiences and perspective; generic course activities are not personal project claims. Preserve qualifications about topic coverage and the recorded credential and completion scope without inventing accomplishments or professional outcomes. Explain its relevance to the visitor. Use the portfolio subject’s name (third person); use facts and supported interpretations from that record. The full story must be readable immediately without opening a disclosure.",
    ),
  })).max(maximum).describe(
    receiptSelectionGuidance(maximum) + " Rank achievements, projects, and courses together with honest relevance scores. Use an empty array when nothing matches.",
  ),
});
export const receiptsInputSchema = createReceiptsInputSchema(DEFAULT_MAX_RECEIPTS);

export function createPortfolioTools(context: PortfolioData, record: DiagnosticRecorder = () => {}) {
  const { maximum } = getReceiptPolicy(context.siteSettings);
  const catalog = new Map(getReceiptCatalog(context, record).map((record) => [record.id, record]));
  return {
    suggestFollowUps: tool({
      description: followUpGuidance,
      inputSchema: followUpsSchema,
      execute: async ({ suggestions }) => {
        const output: Array<{ question: string }> = [];
        const excluded: Array<{ index: number; reason: string }> = [];
        for (const [index, item] of suggestions.entries()) {
          const question = item.question.trim();
          const reason = !question ? "empty-or-malformed-question" : question.length > MAX_FOLLOW_UP_CHARACTERS ? "question-too-long" : output.length >= MAX_FOLLOW_UPS ? "suggestion-limit" : undefined;
          if (reason) excluded.push({ index, reason });
          else output.push({ question });
        }
        record("suggestions.checked", `Prepared ${output.length} exploration questions`, {
          input: suggestions, rule: "nonempty-text-bounded-length-and-count", maximum: MAX_FOLLOW_UPS, maxCharacters: MAX_FOLLOW_UP_CHARACTERS,
          classification: { accepted: output.length, excluded }, action: "deliver-valid-questions-individually", output,
          note: "No application-level topic or relevance filtering. Malformed candidates normalize to empty questions; original provider arguments remain in the model trace.",
        });
        return output;
      },
    }),
    showReceipts: tool({
      description: "Optional supporting evidence for experience, project, technology, education, and engineering answers. General factual answers need no receipt call. After a question-appropriate third-person prose summary, call at most once per generation. If asked to enrich an already completed summary, use that summary as context without rewriting it. " + receiptSelectionGuidance(maximum) + " Select exact ids from PORTFOLIO_JSON.receiptCatalog, an honest relevanceScore from 1–100, an optional matchReason, and a complete 2–3 sentence third-person tailoredNarrative weaving the relevant recorded facts and reflections into a self-contained narrative. Do not supply a type field. The server owns receipt type and metadata and sorts by relevance; unknown or ambiguous IDs are discarded. Do not use for explicit download or full-overview requests.",
      inputSchema: createReceiptsInputSchema(maximum),
      execute: async ({ receipts, selectionDecision, selectionNote }) => {
        const hydrated = [];
        const seen = new Set<string>();
        const excluded: Array<{ id: string; reason: string }> = [];

        // Rank before deduplication so a repeated ID keeps its strongest match.
        const ranked = [...receipts].sort((a, b) => b.relevanceScore - a.relevanceScore);
        for (const receipt of ranked) {
          const record = catalog.get(receipt.id);
          const reason = !record ? "unknown-or-ambiguous-id" : seen.has(record.id) ? "duplicate-lower-ranked" : hydrated.length >= maximum ? "configured-receipt-limit" : undefined;
          if (reason) { excluded.push({ id: receipt.id, reason }); continue; }
          if (!record) continue;
          seen.add(record.id);
          const generated = {
            id: record.id, relevanceScore: receipt.relevanceScore,
            matchReason: receipt.matchReason?.trim() || undefined,
            tailoredNarrative: receipt.tailoredNarrative,
          };
          if (record.type === "project") {
            hydrated.push({ ...record.metadata, ...generated, type: "project" as const });
          } else if (record.type === "course") {
            hydrated.push({ ...record.metadata, ...generated, type: "course" as const });
          } else {
            hydrated.push({ ...record.metadata, ...generated, type: "achievement" as const });
          }
        }
        record("receipts.checked", `Checked supporting work · ${hydrated.length} accepted, ${excluded.length} excluded`, {
          input: receipts, maximum, modelSelection: { decision: selectionDecision ?? "unreported", note: selectionNote }, classification: { accepted: hydrated.map(item => item.id), excluded },
          rule: "exact-catalog-id-server-hydration", action: "rank-deduplicate-and-hydrate", output: hydrated,
          notProposed: [...catalog.keys()].filter(id => !receipts.some(item => item.id === id)),
          note: "Not proposed is not a relevance judgment. Narrative accuracy is not established by ID validation.",
        });
        return hydrated;
      },
    }),
    showDownloads: tool({
      description: "Render the subject's available resume download links from the discovered context, only when the visitor explicitly requests resumes or downloads.",
      inputSchema: z.object({}),
      execute: async () => context.about?.downloads ?? [],
    }),
    showOverview: tool({
      description: "Render the subject's full portfolio overview: about, projects, default experience achievements, education, discovered coursework, downloads, and contact. Use only for explicit full-overview or full-site requests such as 'Show full overview'.",
      inputSchema: z.object({}),
      execute: async () => ({ ...context, roles: context.roles.map((role) => ({
        ...role, achievements: (role.achievements ?? []).filter((achievement) => achievement.includeInDefaultOverview),
      })) }),
    }),
  };
}

export type PortfolioReceipt = InferUITools<ReturnType<typeof createPortfolioTools>>["showReceipts"]["output"][number];
export type PortfolioMessage = UIMessage<unknown, { trace: TurnDiagnostic; receiptPolicy: { maximum: number }; answerAttempt: { attempt: number } }, InferUITools<ReturnType<typeof createPortfolioTools>>>;
