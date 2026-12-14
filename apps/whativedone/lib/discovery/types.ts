import { z } from "zod";

export const sourceSchema = z.object({
  id: z.string().max(200), url: z.string().max(3000), title: z.string().max(500),
  retrievedAt: z.string().max(50), method: z.enum(["github-api", "github-file", "github-public", "linkedin-public", "search-grounding", "url-context"]),
  text: z.string().max(60_000), parentId: z.string().max(200).optional(), locator: z.string().max(200).optional(), links: z.array(z.string().max(3000)).max(30).optional(),
});
export type Source = z.infer<typeof sourceSchema>;
export type Evidence = { sourceIds: string[]; interpretation: "observed" | "inferred"; note?: string };
export type DiscoveryEvent = { stage: string; message: string; elapsedMs: number; details?: unknown };
export const inputsSchema = z.object({ github: z.string().trim().max(500).default(""), linkedin: z.string().trim().max(500).default("") });
export type DiscoveryInputs = z.infer<typeof inputsSchema>;
export const discoverySchema = z.object({
  inputs: inputsSchema, sources: z.array(sourceSchema).max(750),
  events: z.array(z.object({ stage: z.string(), message: z.string(), elapsedMs: z.number(), details: z.unknown().optional() })).max(500),
});
export type DiscoveryResult = z.infer<typeof discoverySchema>;
export type Report = (stage: string, message: string, details?: unknown) => void;
