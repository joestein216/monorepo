import { inputsSchema } from "@/lib/discovery/types";
import { validateInputs } from "@/lib/discovery/urls";
import { discover } from "@/lib/discovery/orchestrate";
import { readJson } from "@/lib/request-body";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  let inputs;
  try { inputs = validateInputs(inputsSchema.parse(await readJson(request, 4000))); }
  catch (error) { return Response.json({ error: error instanceof Error && !error.message.startsWith("[") ? error.message : "Enter a valid GitHub or LinkedIn profile URL." }, { status: 400 }); }
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return Response.json({ error: "Configure the application's Google AI API key to enable discovery and conversation." }, { status: 503 });
  const encoder = new TextEncoder();
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(265_000)]);
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const emit = (value: unknown) => { if (open) { try { controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`)); } catch { open = false; } } };
      const heartbeat = setInterval(() => emit({ type: "heartbeat" }), 15_000);
      try {
        const result = await discover(inputs, signal, (stage, message, details) => emit({ type: "progress", stage, message, details }));
        emit({ type: "result", result });
      } catch { emit({ type: "error", message: "Discovery could not finish. Try the profile URLs again." }); }
      finally { clearInterval(heartbeat); if (open) { open = false; controller.close(); } }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
