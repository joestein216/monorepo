import { discoverySchema } from "@/lib/discovery/types";
import { mergeSources } from "@/lib/discovery/orchestrate";
import { validateInputs } from "@/lib/discovery/urls";
import { transform } from "@/lib/discovery/transform";
import { signContext } from "@/lib/demo-session";
import { readJson } from "@/lib/request-body";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return Response.json({ error: "The application AI key is not configured." }, { status: 503, headers });
  let discovery;
  try {
    discovery = discoverySchema.parse(await readJson(request, 2_500_000));
    discovery.inputs = validateInputs(discovery.inputs);
    discovery.sources = mergeSources(discovery.sources);
    if (new Set(discovery.sources.map(source => source.id)).size !== discovery.sources.length) throw new Error("Duplicate source identifiers.");
  } catch { return Response.json({ error: "The discovery data is invalid or too large. Start discovery again." }, { status: 400, headers }); }
  const events = [...discovery.events];
  const start = Date.now();
  try {
    const context = await transform(discovery, AbortSignal.any([request.signal, AbortSignal.timeout(250_000)]), (stage, message, details) => events.push({ stage, message, elapsedMs: Date.now() - start, details }));
    return Response.json({ context, token: signContext(context), events }, { headers });
  } catch { return Response.json({ error: "The demo portfolio could not be prepared. Try discovery again." }, { status: 503, headers }); }
}
