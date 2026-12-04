import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  ThinkingLevel,
  type Content,
  type FunctionDeclaration,
  type Part,
} from "@google/genai";
import { z } from "zod";
import { probe, readPage } from "../probe";
import { MAX_PROBES, researchSystem, summarizeProbe, type ProbeLogEntry, type Provider } from "../agent";

// Free-tier model (Google AI Studio). Google Search grounding is not on the free tier for current models,
// so the agent reads pages through our own read_page tool instead of searching.
// Free-tier quotas are per model and small (gemini-4-hydrogen: 5/min, 20/day as of 2026-12-04), so each step
// has an ordered list of models and moves to the next one when a model's daily quota is used up.
const list = (v: string | undefined, d: string[]) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : d);
const RESEARCH_MODELS = list(process.env.GEMINI_MODELS, ["gemini-3.6-flash", "gemini-4-hydrogen", "gemini-3.5-flash-lite"]);
const STRUCTURE_MODELS = list(process.env.GEMINI_STRUCTURE_MODELS, ["gemini-3.5-flash-lite", "gemini-3.6-flash"]);

class DailyQuotaError extends Error {}
const exhaustedUntil = new Map<string, number>();
function nextMidnightPacific(): number {
  const d = new Date();
  d.setUTCHours(8, 0, 0, 0); // 00:00 PST
  if (d.getTime() <= Date.now()) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime();
}
function available(models: string[]): string | undefined {
  return models.find((m) => (exhaustedUntil.get(m) ?? 0) < Date.now());
}
const NO_QUOTA = "The free Gemini quota for today is used up on every configured model. Try again after midnight Pacific time, or configure a paid key.";
const MAX_TURNS = 28;
const MAX_PAGES = 18;
// Keep a whole run under the 300 s serverless limit: research gets ~3 minutes, then must write up.
const RESEARCH_BUDGET_MS = Number(process.env.GEMINI_RESEARCH_BUDGET_MS ?? 180_000);

// Free tier allows 5 requests per minute per model. Space calls out and retry on 429.
const MIN_GAP_MS = Number(process.env.GEMINI_MIN_GAP_MS ?? 12500);
const lastCall = new Map<string, number>();

async function paced<T>(model: string, emit: ((t: string) => void) | null, fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const wait = (lastCall.get(model) ?? 0) + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall.set(model, Date.now());
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const is429 = /\b429\b|RESOURCE_EXHAUSTED/.test(msg);
      const is503 = /\b503\b|UNAVAILABLE|high demand/i.test(msg);
      if (!is429 && !is503) throw err;
      if (is503 && attempt >= 2) {
        // overloaded: rest this model for a few minutes and let the caller move to the next one
        exhaustedUntil.set(model, Date.now() + 5 * 60_000);
        throw new DailyQuotaError(model);
      }
      if (attempt >= 4) throw err;
      if (/PerDay|per day/i.test(msg)) {
        exhaustedUntil.set(model, nextMidnightPacific());
        throw new DailyQuotaError(model);
      }
      const secs = is503 ? 8 * (attempt + 1) : Math.min(65, Math.ceil(Number(msg.match(/retry in ([\d.]+)s/)?.[1] ?? 30)) + 1);
      emit?.(is503 ? `Gemini is busy, retrying in ${secs}s` : `Free-tier rate limit reached, waiting ${secs}s`);
      await new Promise((r) => setTimeout(r, secs * 1000));
    }
  }
}

const tools: FunctionDeclaration[] = [
  {
    name: "read_page",
    description:
      "Read a public https web page (docs, policy, review guidelines) as plain text, plus up to 60 links found on it (most OAuth/developer-related first). Follows redirects. Use it to read official docs and to navigate from a homepage to its developer docs.",
    parametersJsonSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Absolute https URL" } },
      required: ["url"],
    },
  },
  {
    name: "probe_url",
    description:
      "HTTP GET a public https URL without credentials and WITHOUT following redirects. Returns status, Location header, content type, page title and a short excerpt. Use it to observe OIDC discovery documents, how an authorize endpoint rejects an unknown client_id, and whether a developer console is public or redirects to login.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Absolute https URL" },
        why: { type: "string", description: "What you expect to learn" },
      },
      required: ["url", "why"],
    },
  },
];

const UrlArgs = z.object({ url: z.string(), why: z.string().optional() });

function client() {
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("Live generation is not configured on this deployment (no GEMINI_API_KEY).");
  return new GoogleGenAI({ apiKey });
}

export const gemini: Provider = {
  name: "gemini",
  model: "gemini (free tier)",

  async research(query, today, emit) {
    const ai = client();
    const contents: Content[] = [
      {
        role: "user",
        parts: [
          {
            text: `Today is ${today}. Investigate this app for a developer building an AI agent product: ${query}\n\nIf the input is ambiguous, pick the most likely provider with a public OAuth API and say which you chose. If the provider has no OAuth at all, say so clearly and explain the alternative (API keys, partner-only access).`,
          },
        ],
      },
    ];
    const probes: ProbeLogEntry[] = [];
    let pages = 0;
    const started = Date.now();
    let wrapUp = false;
    let model = available(RESEARCH_MODELS);
    if (!model) throw new Error(NO_QUOTA);
    emit({ type: "status", text: `Using ${model}` });

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const call = (m: string) =>
        paced(m, (text) => emit({ type: "status", text }), () =>
        ai.models.generateContent({
          model: m,
          contents,
          config: {
            systemInstruction:
              researchSystem({ webSearch: false }) +
              "\n\nYou can request several pages or probes in one turn; do so whenever they don't depend on each other, because each turn is rate-limited.",
            tools: [{ functionDeclarations: tools }],
            toolConfig: wrapUp ? { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } : undefined,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM, includeThoughts: true },
          },
        }),
      );
      let res;
      for (;;) {
        try {
          res = await call(model);
          break;
        } catch (err) {
          if (!(err instanceof DailyQuotaError)) throw err;
          model = available(RESEARCH_MODELS);
          if (!model) throw new Error(NO_QUOTA);
          emit({ type: "status", text: `Previous model unavailable (daily quota or overloaded); switching to ${model}` });
        }
      }
      const cand = res.candidates?.[0];
      const parts: Part[] = cand?.content?.parts ?? [];
      for (const p of parts) if (p.thought && p.text?.trim()) emit({ type: "note", text: p.text.trim() });

      const calls = res.functionCalls ?? [];
      if (calls.length === 0) {
        const memo = parts
          .filter((p) => !p.thought && p.text)
          .map((p) => p.text)
          .join("\n");
        if (!memo.trim()) throw new Error(`The model returned no memo (finish reason: ${cand?.finishReason ?? "unknown"})`);
        return { memo, probes };
      }

      // Send the model's turn back unchanged: it carries the thought signatures Gemini requires.
      contents.push(cand!.content!);
      const responses: Part[] = await Promise.all(
        calls.map(async (call): Promise<Part> => {
          const reply = (output: unknown): Part => ({
            functionResponse: { id: call.id, name: call.name, response: { output } },
          });
          const args = UrlArgs.safeParse(call.args);
          if (!args.success) return reply({ error: "invalid arguments: expected { url }" });
          if (call.name === "read_page") {
            if (pages >= MAX_PAGES) return reply({ error: "page budget used up; write the memo now" });
            pages++;
            emit({ type: "fetch", url: args.data.url });
            return reply(await readPage(args.data.url));
          }
          if (call.name === "probe_url") {
            if (probes.length >= MAX_PROBES) return reply({ error: "probe budget used up" });
            const r = await probe(args.data.url);
            probes.push({ url: args.data.url, why: args.data.why ?? "", result: r });
            emit({ type: "probe", url: args.data.url, result: summarizeProbe(r) });
            return reply(r);
          }
          return reply({ error: `unknown tool ${call.name}` });
        }),
      );
      if (!wrapUp && Date.now() - started > RESEARCH_BUDGET_MS) {
        wrapUp = true;
        emit({ type: "status", text: "Time budget reached, writing up findings" });
        responses.push({
          text: "Research time is up. Do not call any more tools. Write the research memo now from what you have, and list what you could not check under Uncertainties.",
        });
      }
      contents.push({ role: "user", parts: responses });
    }
    throw new Error("Research ran out of steps");
  },

  async json(system, prompt, schema) {
    const ai = client();
    const jsonSchema = z.toJSONSchema(schema, { target: "draft-2020-12" });
    let lastError = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const model = available(STRUCTURE_MODELS);
      if (!model) throw new Error(NO_QUOTA);
      let res;
      try {
        res = await paced(model, null, () =>
          ai.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [{ text: attempt === 0 ? prompt : `${prompt}\n\nYour previous output failed validation: ${lastError}. Fix it.` }],
              },
            ],
            config: {
              systemInstruction: system,
              responseMimeType: "application/json",
              responseJsonSchema: jsonSchema,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
        );
      } catch (err) {
        if (err instanceof DailyQuotaError) {
          attempt--; // try the next model without using up a validation attempt
          continue;
        }
        throw err;
      }
      try {
        return schema.parse(JSON.parse(res.text ?? ""));
      } catch (e) {
        lastError = e instanceof Error ? e.message.slice(0, 1500) : String(e);
      }
    }
    throw new Error(`Could not produce valid JSON: ${lastError.slice(0, 300)}`);
  },
};
