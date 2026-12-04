import type { ProbeResult } from "./probe";
import type { Guide, GuideBody } from "./schema";
import { z } from "zod";
import { composioManaged, COMPOSIO_DIRECTORY_URL } from "./composio";
import { CONFIDENCE_RULE, DIFFICULTY_ANCHORS, DIFFICULTY_RUBRIC, RESEARCH_CHECKLIST } from "./rubric";
import { DIFFICULTY_META, GuideBody as GuideBodySchema } from "./schema";

export type AgentEvent =
  | { type: "status"; text: string }
  | { type: "note"; text: string }
  | { type: "search"; query: string }
  | { type: "fetch"; url: string }
  | { type: "probe"; url: string; result: string }
  | { type: "done"; slug: string }
  | { type: "error"; message: string };

export type Emit = (e: AgentEvent) => void;
export type ProbeLogEntry = { url: string; why: string; result: ProbeResult };

/** A provider runs the research loop, and returns JSON matching a zod schema for the write-up and self-check. */
export interface Provider {
  name: string;
  model: string;
  research(query: string, today: string, emit: Emit): Promise<{ memo: string; probes: ProbeLogEntry[] }>;
  json<T>(system: string, prompt: string, schema: z.ZodType<T>): Promise<T>;
}

export const MAX_PROBES = 10;

export function researchSystem(opts: { webSearch: boolean }): string {
  const howToFind = opts.webSearch
    ? "Use web search to find the official developer docs, then read the pages."
    : "You cannot search the web. Start from the developer-docs URLs you already know for this provider (e.g. developers.<domain>, <domain>/developers, docs.<domain>, api.<domain>). To find pages fast, read the docs site's /llms.txt or /sitemap.xml if it has one: both list every doc page. Then follow links to OAuth, app review, publishing/distribution, verification, scopes, rate limits and developer policy pages. If a URL fails, try the next most likely one. Third-party reports are hard to reach without search; say so in Uncertainties rather than guessing.";
  return `You are an integrations engineer investigating what it takes for a developer to register their OWN OAuth app with a provider and get it approved so that ANY end user can connect their account to the developer's AI agent product.

Work like an investigator, not a summarizer:
1. Identify the provider and its official developer docs. ${howToFind} Prefer official docs, developer policies, and app review / verification pages over blogs.
2. Find: how to register an OAuth app; what works before review (test users, own workspace/tenant, user caps, token expiry while unverified); what is required to go public (review, verification, security assessment, partner program, marketplace listing, business verification, legal pages, demo video, fees); scope tiers and which scopes trigger review; technical facts (authorize/token URLs, PKCE, refresh tokens, token lifetimes, redirect URI rules).
3. Probe what you can observe directly with the probe_url tool (unauthenticated GET, no redirects followed). Always try: the OIDC discovery doc if one plausibly exists (https://<auth host>/.well-known/openid-configuration); the authorize endpoint with client_id=greenlight-probe-fake and a dummy redirect_uri, to see how it rejects unknown clients; the developer console / app registration URL, to see whether it is public or redirects to login. Report what you observed, factually.
4. Look for real-world signals on approval time and rejection reasons where you can (provider forums, community threads), and label them as community evidence.

${RESEARCH_CHECKLIST}

How to rate difficulty:
${DIFFICULTY_RUBRIC}

${DIFFICULTY_ANCHORS}

Budget: about 12-20 tool calls in total. Prioritise pages that answer the checklist; the publishing/distribution and app review pages matter more than API reference pages. Stop once every checklist item is answered or marked Not found.

Rules: never claim something is documented unless you read it on an official page. If review timelines are not documented, say so. Note anything that looks outdated or contradictory. Be concise in your own words; don't paste long quotes.

Finish with a research memo in plain text with these headings: Provider; Checklist (a-h, one line each); Difficulty (one of self-serve, light-review, formal-review, security-assessment, gated), the rubric rule that decides it, and why the next stricter level does not apply; Phases and steps; Requirements; Scopes; Blockers; Technical facts; Probes (what you tried and saw); Uncertainties; Sources (numbered list: title, URL, official|community|test). Tag each claim with [documented sN], [community sN], [tested sN] or [inferred].`;
}

export const STRUCTURE_SYSTEM = `You convert an OAuth research memo into a structured guide for developers. Use only what the memo supports.
- Keep every evidence label from the memo; never upgrade inferred or community claims to documented or tested.
- Cite sources only by ids from the memo's source list (s1, s2, ...). A claim with no source must be 'inferred'.
- Steps: owner 'agent' only when an AI agent could do it without the developer's accounts or identity (research, drafting copy/policies, probing endpoints, filling values the developer provides); 'you' for anything needing login, identity/business verification, legal sign-off, payment, recording a video or a decision; 'provider' for waiting on review.
- Verdict stat fields (timeToFirstConnection, timeToProduction, activeEffort, approvalWait, cost) must be SHORT (a few words, like '15-30 min', '4-12 weeks', 'None known'); put the nuance in timingNote.
- Time: separate hands-on effort from waiting. Use ranges. If unknown, say "Unknown" and explain in timingNote.
- Write for a developer who has never seen this provider's console. Plain, specific, no marketing tone.
- Every 'Not found' checklist item that matters for launch belongs in uncertainties.
- Re-derive difficulty with the rubric below rather than copying the memo blindly, and fill difficultyReason.

${DIFFICULTY_RUBRIC}

${DIFFICULTY_ANCHORS}

${CONFIDENCE_RULE}`;

export function structurePrompt(query: string, today: string, memo: string, probes: ProbeLogEntry[]): string {
  const probeLog = probes
    .map(
      (p, i) =>
        `P${i + 1}. GET ${p.url} (why: ${p.why}) → ${JSON.stringify({ ...p.result, excerpt: p.result.excerpt?.slice(0, 400) })}`,
    )
    .join("\n");
  return `Research memo for "${query}" (researched ${today}):\n\n${memo}\n\nRaw probe log (ground truth for 'tested' claims; each probe should appear in probes and as a source of kind 'test'):\n${probeLog || "(no probes ran)"}`;
}

export function summarizeProbe(p: ProbeResult): string {
  if (!p.ok) return `error: ${p.error}`;
  return `${p.status}${p.location ? ` → ${p.location.slice(0, 120)}` : ""}${p.title ? ` · "${p.title.slice(0, 80)}"` : ""}`;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\.(com|io|co|ai|dev|app|net|org)(\/.*)?$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "app"}-${suffix}`;
}

async function pickProvider(): Promise<Provider> {
  const choice = (process.env.AGENT_PROVIDER ?? "").toLowerCase();
  const hasGemini = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  if (choice === "gemini" || (choice !== "anthropic" && hasGemini)) return (await import("./providers/gemini")).gemini;
  if (choice !== "anthropic" && !process.env.ANTHROPIC_API_KEY)
    throw new Error(
      "Live generation is not configured on this deployment: set GEMINI_API_KEY (free, from Google AI Studio) or ANTHROPIC_API_KEY in the hosting environment.",
    );
  return (await import("./providers/claude")).claude;
}

export async function generateGuide(query: string, emit: Emit): Promise<{ guide: Guide; memo: string }> {
  const provider = await pickProvider();
  const today = new Date().toISOString().slice(0, 10);

  emit({ type: "status", text: `Researching ${query} (model: ${provider.model})` });
  const { memo, probes } = await provider.research(query, today, emit);
  if (!memo.trim()) throw new Error("Research did not produce a memo");

  const { body, notes } = await writeUp(provider, query, today, memo, probes, emit);

  const managed = composioManaged(body.app.name);
  const guide: Guide = {
    ...sanitize(body),
    slug: slugify(body.app.name || query),
    origin: "generated",
    createdAt: new Date().toISOString(),
    lastVerified: null,
    reviewNotes: notes,
    composio: {
      managedAuth: managed,
      note: managed
        ? `Composio lists ${body.app.name} as managed OAuth, so you can prototype without registering an app; you need your own app for your branding on the consent screen, custom scopes or dedicated rate limits.`
        : `${body.app.name} is not in Composio's managed OAuth list (${COMPOSIO_DIRECTORY_URL}), so you need your own OAuth app to connect users.`,
    },
  };
  return { guide, memo };
}

/** Enforce the evidence rules the model may have bent: unknown source ids dropped; uncited claims become 'inferred'. */
export function sanitize(body: GuideBody): GuideBody {
  const ids = new Set(body.sources.map((s) => s.id));
  const fix = <T extends { evidence: GuideBody["facts"][number]["evidence"]; sourceIds: string[] }>(c: T): T => {
    const sourceIds = c.sourceIds.filter((id) => ids.has(id));
    return { ...c, sourceIds, evidence: sourceIds.length === 0 ? "inferred" : c.evidence };
  };
  return {
    ...body,
    phases: body.phases.map((p) => ({ ...p, steps: p.steps.map(fix) })),
    requirements: body.requirements.map(fix),
    scopes: body.scopes.map(fix),
    blockers: body.blockers.map(fix),
    facts: body.facts.map(fix),
  };
}

// ---------------------------------------------------------------------------------------------
// Self-check: deterministic consistency rules, then one model pass that re-rates the guide against
// the rubric and the memo. Changes are applied in code and listed on the guide, never silently.

const NONEISH = /^(none|no wait|n\/a|0|immediate|instant|same day|minutes)/i;
const UNKNOWNISH = /unknown|not documented|unclear|varies/i;

/** Rules that need no model. Returns problems found; applies the safe fixes. */
export function lint(body: GuideBody): { body: GuideBody; problems: string[]; fixes: string[] } {
  const v = { ...body.verdict };
  const problems: string[] = [];
  const fixes: string[] = [];
  const rank = DIFFICULTY_META[v.difficulty].rank;
  const steps = body.phases.flatMap((p) => p.steps);

  if (v.confidence === "high" && (UNKNOWNISH.test(v.timeToProduction) || UNKNOWNISH.test(v.approvalWait))) {
    v.confidence = "medium";
    fixes.push("Lowered confidence from high to medium: the approval timeline is unknown.");
  }
  const undocumentedTiming = rank >= 2 && body.uncertainties.some((u) =>
    /(turnaround|review (time|duration)|timeline|how long|calendar days)/i.test(u) && /not (explicitly )?(documented|published|stated)|unknown|varies/i.test(u),
  );
  if (undocumentedTiming && /\d/.test(v.approvalWait) && !/~|est|reported|community/i.test(v.approvalWait))
    problems.push(
      `approvalWait "${v.approvalWait}" reads as a firm figure, but the uncertainties say the turnaround is not documented: mark it as an estimate (e.g. '~1-2 weeks (est.)') or 'Unknown'.`,
    );
  if (v.confidence === "high" && undocumentedTiming) {
    v.confidence = "medium";
    fixes.push("Lowered confidence from high to medium: the review turnaround is not documented.");
  }
  if (!body.sources.some((s) => s.kind === "official") && v.confidence !== "low") {
    fixes.push(`Lowered confidence from ${v.confidence} to low: no official source was read.`);
    v.confidence = "low";
  }
  if (rank === 1 && !NONEISH.test(v.approvalWait.trim()))
    problems.push(`Rated self-serve but approvalWait is "${v.approvalWait}".`);
  if (rank >= 3 && NONEISH.test(v.approvalWait.trim()))
    problems.push(`Rated ${v.difficulty} but approvalWait is "${v.approvalWait}".`);
  if (rank >= 3 && !steps.some((s) => s.owner === "provider"))
    problems.push(`Rated ${v.difficulty} but no step is owned by the provider (no review wait shown).`);
  if (rank === 4 && !/assess|audit|casa|pen.?test|third.?party|assessor|soc ?2/i.test(JSON.stringify(body.requirements)))
    problems.push("Rated security-assessment but no requirement names an independent audit or assessor.");
  if (rank === 5 && !/partner|program|approv|apply|application|access request/i.test(JSON.stringify(body)))
    problems.push("Rated gated but nothing mentions a partner program or access application.");
  for (const [k, val] of Object.entries({
    timeToFirstConnection: v.timeToFirstConnection,
    timeToProduction: v.timeToProduction,
    activeEffort: v.activeEffort,
    approvalWait: v.approvalWait,
    cost: v.cost,
  }))
    if (val.split(/\s+/).length > 8) problems.push(`Stat ${k} is too long for a stat tile: "${val}".`);
  if (body.uncertainties.length === 0) problems.push("No uncertainties listed; every live guide has some.");

  return { body: { ...body, verdict: v }, problems, fixes };
}

const SelfCheck = z.object({
  difficulty: GuideBodySchema.shape.verdict.shape.difficulty,
  difficultyReason: z.string().describe("1-2 sentences naming the rubric rule that decides it and why the next stricter one does not apply"),
  confidence: z.enum(["high", "medium", "low"]),
  headline: z.string().describe("the headline, rewritten only if the difficulty changed; otherwise repeat it unchanged"),
  summary: z.string().describe("the summary, rewritten only if the difficulty changed; otherwise repeat it unchanged"),
  stats: z
    .object({
      timeToFirstConnection: z.string(),
      timeToProduction: z.string(),
      activeEffort: z.string(),
      approvalWait: z.string(),
      cost: z.string(),
    })
    .describe("the five stat fields, each max ~5 words; repeat unchanged unless wrong or too long"),
  downgrade: z
    .array(z.object({ claim: z.string().describe("exact title/label/scope of the claim"), reason: z.string() }))
    .describe("claims tagged documented/tested/community that the memo does NOT support; they become inferred"),
  addUncertainties: z.array(z.string()).describe("important open questions missing from uncertainties (max 4)"),
});

const SELF_CHECK_SYSTEM = `You are a skeptical reviewer checking an auto-generated OAuth approval guide against the research memo it came from. You do not have web access; judge only against the memo. Be conservative: change something only when the memo or the rubric clearly says so.

${DIFFICULTY_RUBRIC}

${DIFFICULTY_ANCHORS}

${CONFIDENCE_RULE}`;

/** Memo → structured guide → self-check. Separate from research so it can be re-run on a saved memo. */
export async function writeUp(
  provider: Provider,
  query: string,
  today: string,
  memo: string,
  probes: ProbeLogEntry[],
  emit: Emit,
): Promise<{ body: GuideBody; notes: string[] }> {
  emit({ type: "status", text: "Writing the guide" });
  const draft = sanitize(await provider.json(STRUCTURE_SYSTEM, structurePrompt(query, today, memo, probes), GuideBodySchema));
  emit({ type: "status", text: "Self-checking the rating and the evidence" });
  return selfCheck(provider, draft, memo, emit);
}

async function selfCheck(
  provider: Provider,
  draft: GuideBody,
  memo: string,
  emit: Emit,
): Promise<{ body: GuideBody; notes: string[] }> {
  const linted = lint(draft);
  let body = linted.body;
  const notes = [...linted.fixes];

  try {
    const claims = [
      ...body.phases.flatMap((p) => p.steps.map((s) => ({ claim: s.title, evidence: s.evidence, ids: s.sourceIds }))),
      ...body.requirements.map((r) => ({ claim: r.label, evidence: r.evidence, ids: r.sourceIds })),
      ...body.blockers.map((b) => ({ claim: b.title, evidence: b.evidence, ids: b.sourceIds })),
      ...body.scopes.map((s) => ({ claim: s.scope, evidence: s.evidence, ids: s.sourceIds })),
      ...body.facts.map((f) => ({ claim: f.label, evidence: f.evidence, ids: f.sourceIds })),
    ];
    const prompt = `RESEARCH MEMO:\n${memo}\n\nGUIDE VERDICT:\n${JSON.stringify(body.verdict, null, 1)}\n\nREQUIREMENTS:\n${JSON.stringify(
      body.requirements.map((r) => `${r.level}: ${r.label} - ${r.detail}`),
    )}\n\nBLOCKERS:\n${JSON.stringify(body.blockers.map((b) => `${b.title} - ${b.detail}`))}\n\nCLAIMS AND EVIDENCE:\n${JSON.stringify(
      claims,
    )}\n\nUNCERTAINTIES:\n${JSON.stringify(body.uncertainties)}\n\nAUTOMATED CHECKS FLAGGED:\n${
      linted.problems.map((p) => `- ${p}`).join("\n") || "(none)"
    }\n\nRe-rate difficulty and confidence with the rubric, fix flagged problems, list claims the memo does not support, and add missing uncertainties.`;
    const r = await provider.json(SELF_CHECK_SYSTEM, prompt, SelfCheck);

    const v = { ...body.verdict, difficultyReason: r.difficultyReason };
    if (r.difficulty !== v.difficulty) {
      notes.push(
        `Changed difficulty from ${DIFFICULTY_META[v.difficulty].label} to ${DIFFICULTY_META[r.difficulty].label}: ${r.difficultyReason}`,
      );
      v.difficulty = r.difficulty;
      v.headline = r.headline;
      v.summary = r.summary;
    }
    const order = { low: 0, medium: 1, high: 2 } as const;
    if (order[r.confidence] < order[v.confidence]) {
      // the reviewer may only lower confidence, never raise it
      notes.push(`Lowered confidence from ${v.confidence} to ${r.confidence}.`);
      v.confidence = r.confidence;
    }
    for (const [k, val] of Object.entries(r.stats) as [keyof typeof r.stats, string][]) {
      if (val.trim() && val !== v[k]) {
        notes.push(`Changed "${k}" from "${v[k]}" to "${val}".`);
        v[k] = val;
      }
    }
    const down = new Map(r.downgrade.map((d) => [d.claim.trim().toLowerCase(), d.reason]));
    const apply = <T extends { evidence: GuideBody["facts"][number]["evidence"] }>(c: T, key: string): T => {
      const reason = down.get(key.trim().toLowerCase());
      if (!reason || c.evidence === "inferred") return c;
      notes.push(`Downgraded "${key}" from ${c.evidence} to inferred: ${reason}`);
      return { ...c, evidence: "inferred" };
    };
    body = {
      ...body,
      verdict: v,
      phases: body.phases.map((p) => ({ ...p, steps: p.steps.map((s) => apply(s, s.title)) })),
      requirements: body.requirements.map((x) => apply(x, x.label)),
      blockers: body.blockers.map((x) => apply(x, x.title)),
      scopes: body.scopes.map((x) => apply(x, x.scope)),
      facts: body.facts.map((x) => apply(x, x.label)),
      uncertainties: [...body.uncertainties, ...r.addUncertainties.slice(0, 4)],
    };
  } catch (err) {
    // The self-check is an improvement, not a requirement: keep the draft if it fails (e.g. quota).
    emit({ type: "status", text: "Self-check skipped (model unavailable); showing the unchecked draft" });
    notes.push(`Automated self-check did not run: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`);
    for (const p of linted.problems) notes.push(`Unresolved check: ${p}`);
  }
  return { body, notes };
}
