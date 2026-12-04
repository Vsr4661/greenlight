import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { probe } from "../probe";
import { MAX_PROBES, researchSystem, summarizeProbe, type ProbeLogEntry, type Provider } from "../agent";

const MODEL = "claude-opus-5-5";
const MAX_TURNS = 30;

const probeTool: Anthropic.Beta.BetaTool = {
  name: "probe_url",
  description:
    "HTTP GET a public https URL without credentials and without following redirects. Returns status, Location header, content type, page title and a text excerpt. Use it to observe OIDC discovery documents, how an authorize endpoint rejects an unknown client_id, and whether a developer console is public or behind login. Do not use it for general reading; use web_fetch for that.",
  input_schema: {
    type: "object",
    properties: {
      url: { type: "string", description: "Absolute https URL" },
      why: { type: "string", description: "What you expect to learn" },
    },
    required: ["url", "why"],
    additionalProperties: false,
  },
  strict: true,
  eager_input_streaming: true,
};
const ProbeInput = z.object({ url: z.string(), why: z.string() });

export const claude: Provider = {
  name: "anthropic",
  model: MODEL,

  async research(query, today, emit) {
    const client = new Anthropic();
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      {
        role: "user",
        content: `Today is ${today}. Investigate this app for a developer building an AI agent product: ${query}\n\nIf the input is ambiguous, pick the most likely provider with a public OAuth API and say which you chose. If the provider has no OAuth at all, say so clearly and explain the alternative (API keys, partner-only access).`,
      },
    ];
    const probes: ProbeLogEntry[] = [];
    let retries = 0;

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01", "thinking-display-updates-2026-08-18"],
        fallbacks: "default",
        thinking: { type: "adaptive", display: "updates" },
        output_config: { effort: "medium" },
        system: [{ type: "text", text: researchSystem({ webSearch: true }), cache_control: { type: "ephemeral" } }],
        tools: [
          { type: "web_search_20260209", name: "web_search", max_uses: 8 },
          { type: "web_fetch_20260209", name: "web_fetch", max_uses: 14, max_content_tokens: 20000 },
          probeTool,
        ],
        messages,
      });

      let noteBuf = "";
      const flushNote = () => {
        const t = noteBuf.trim();
        if (t) emit({ type: "note", text: t });
        noteBuf = "";
      };
      for await (const event of stream) {
        if (event.type === "content_block_start" && event.content_block.type === "server_tool_use") flushNote();
        else if (event.type === "content_block_delta" && event.delta.type === "thinking_delta") noteBuf += event.delta.thinking;
        else if (event.type === "content_block_stop") flushNote();
      }

      let message: Anthropic.Beta.BetaMessage;
      try {
        message = await stream.finalMessage();
        retries = 0;
      } catch (err) {
        if (err instanceof Anthropic.APIError || retries++ >= 2) throw err;
        emit({ type: "status", text: "Connection hiccup, retrying this step" });
        continue;
      }

      for (const block of message.content) {
        if (block.type === "server_tool_use") {
          const input = block.input as { query?: string; url?: string };
          if (block.name === "web_search" && input.query) emit({ type: "search", query: input.query });
          if (block.name === "web_fetch" && input.url) emit({ type: "fetch", url: input.url });
        }
      }

      if (message.stop_reason === "refusal") throw new Error("The model declined this request.");
      if (message.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: message.content });
        continue;
      }
      const toolUses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (toolUses.length === 0) {
        const memo = message.content
          .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
          .map((b) => b.text)
          .join("\n");
        return { memo, probes };
      }
      if (message.stop_reason === "max_tokens") throw new Error("Research step was truncated");

      messages.push({ role: "assistant", content: message.content });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = await Promise.all(
        toolUses.map(async (tu): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
          const parsed = ProbeInput.safeParse(tu.input);
          if (tu.name !== "probe_url" || !parsed.success)
            return { type: "tool_result", tool_use_id: tu.id, is_error: true, content: "invalid tool call" };
          if (probes.length >= MAX_PROBES)
            return { type: "tool_result", tool_use_id: tu.id, is_error: true, content: "probe budget used up" };
          const r = await probe(parsed.data.url);
          probes.push({ url: parsed.data.url, why: parsed.data.why, result: r });
          emit({ type: "probe", url: parsed.data.url, result: summarizeProbe(r) });
          return { type: "tool_result", tool_use_id: tu.id, content: JSON.stringify(r) };
        }),
      );
      messages.push({ role: "user", content: results });
    }
    throw new Error("Research ran out of steps");
  },

  async json(system, prompt, schema) {
    const client = new Anthropic();
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") throw new Error("The model declined this request.");
    if (!res.parsed_output) throw new Error("Could not parse the structured output");
    return res.parsed_output;
  },
};
