import Anthropic from "@anthropic-ai/sdk";
import { generateGuide, type AgentEvent } from "@/lib/agent";
import { saveGenerated, saveMemo } from "@/lib/store";

export const maxDuration = 300;

let running = 0;
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT_GENERATIONS ?? 3);

export async function POST(request: Request) {
  const { query } = (await request.json().catch(() => ({}))) as { query?: string };
  const q = (query ?? "").trim();
  if (!q || q.length > 200) return Response.json({ error: "Enter an app name or website (max 200 chars)." }, { status: 400 });
  if (running >= MAX_CONCURRENT)
    return Response.json({ error: "Too many guides are being generated right now. Try again in a minute." }, { status: 429 });

  running++;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: AgentEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {}
      };
      // keep proxies from closing an idle connection while the model thinks
      const heartbeat = setInterval(() => emit({ type: "status", text: "" }), 15000);
      try {
        const { guide, memo } = await generateGuide(q, emit);
        await saveGenerated(guide);
        await saveMemo(guide.slug, memo);
        emit({ type: "done", slug: guide.slug });
      } catch (err) {
        console.error(err);
        const message =
          err instanceof Anthropic.AuthenticationError || (err instanceof Error && /api key|credentials|authentication/i.test(err.message))
            ? "Live generation is not configured on this deployment: the model API key is missing or invalid (GEMINI_API_KEY or ANTHROPIC_API_KEY)."
            : err instanceof Anthropic.RateLimitError
              ? "The model is rate-limited right now. Try again in a minute."
              : err instanceof Error
                ? err.message
                : "Generation failed";
        emit({ type: "error", message });
      } finally {
        clearInterval(heartbeat);
        running--;
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
