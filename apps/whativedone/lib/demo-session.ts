import { createHmac, timingSafeEqual } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import type { PortfolioContext } from "./portfolio-context";

const VERSION = "1";
const MAX_TOKEN = 2_000_000;
function key() {
  const value = process.env.DEMO_CONTEXT_SECRET || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!value) throw new Error("Application context signing is not configured.");
  return value;
}
const signature = (value: string) => createHmac("sha256", key()).update(`whativedone-context:${value}`).digest("base64url");
export function signContext(context: PortfolioContext, now = Date.now()): string {
  const payload = gzipSync(JSON.stringify({ version: VERSION, expires: now + 6 * 60 * 60 * 1000, context })).toString("base64url");
  if (payload.length > MAX_TOKEN) throw new Error("Discovered context exceeds the demo request capacity.");
  return `${payload}.${signature(payload)}`;
}
export function verifyContext(token: unknown, now = Date.now()): PortfolioContext {
  if (typeof token !== "string" || token.length > MAX_TOKEN + 50) throw new Error("Invalid demo context.");
  const parts = token.split(".");
  if (parts.length !== 2) throw new Error("Invalid demo context.");
  const [payload, received] = parts;
  const expected = Buffer.from(signature(payload));
  const actual = Buffer.from(received);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("Invalid demo context.");
  const data = JSON.parse(gunzipSync(Buffer.from(payload, "base64url"), { maxOutputLength: 3_000_000 }).toString());
  if (data.version !== VERSION || !Number.isFinite(data.expires) || data.expires <= now || !data.context?.subjectName) throw new Error("Demo context expired. Start again.");
  return data.context as PortfolioContext;
}
