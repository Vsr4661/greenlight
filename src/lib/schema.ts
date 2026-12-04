import { z } from "zod";

/**
 * How we know a claim. Every claim in a guide carries one of these.
 *  - tested:      we (or the agent) observed it directly: an HTTP probe, a setup attempt in a real console
 *  - documented:  stated in the provider's official docs / policy pages (cite them)
 *  - community:   stated by third parties (forums, blog posts, SDK repos) but not the provider
 *  - inferred:    our reasoning from the above; treat as a best guess
 */
export const Evidence = z.enum(["tested", "documented", "community", "inferred"]);
export type Evidence = z.infer<typeof Evidence>;

const sourceIds = z
  .array(z.string())
  .describe("ids from `sources` that support this claim; empty only when evidence is 'inferred'");

export const Owner = z.enum(["agent", "you", "provider"]);
export type Owner = z.infer<typeof Owner>;

export const Step = z.object({
  title: z.string(),
  detail: z.string().describe("what to do and what to watch for, 1-3 sentences"),
  owner: Owner.describe(
    "agent = an agent can do it without your accounts (research, drafting, probing, filling values you hand it); you = needs your login, identity, legal sign-off, payment or a decision; provider = you wait on the provider",
  ),
  url: z.string().nullable().describe("deep link to the console page or doc for this step"),
  evidence: Evidence,
  sourceIds,
});

export const Phase = z.object({
  name: z.string().describe("e.g. 'Working in development', 'Approved for any user'"),
  unlocks: z.string().describe("what works once this phase is done, and its limits"),
  activeTime: z.string().describe("hands-on time, e.g. '15-30 min'"),
  waitTime: z.string().describe("calendar time waiting on others, e.g. 'none' or '2-6 weeks'"),
  steps: z.array(Step),
});

export const Requirement = z.object({
  label: z.string(),
  level: z.enum(["required", "conditional", "optional"]),
  condition: z.string().nullable().describe("when conditional: what triggers it"),
  detail: z.string(),
  evidence: Evidence,
  sourceIds,
});

export const Scope = z.object({
  scope: z.string(),
  tier: z.string().describe("provider's own classification, e.g. 'restricted', 'sensitive', 'basic', 'admin consent'"),
  triggersReview: z.boolean(),
  note: z.string(),
  evidence: Evidence,
  sourceIds,
});

export const Blocker = z.object({
  title: z.string(),
  likelihood: z.enum(["high", "medium", "low"]),
  detail: z.string(),
  whatToDo: z.string(),
  evidence: Evidence,
  sourceIds,
});

export const Fact = z.object({
  label: z.string().describe("e.g. 'Authorization URL', 'PKCE', 'Refresh tokens'"),
  value: z.string(),
  evidence: Evidence,
  sourceIds,
});

export const Probe = z.object({
  target: z.string().describe("URL probed or console attempted"),
  method: z.string().describe("e.g. 'GET', 'GET authorize with dummy client_id', 'manual console attempt'"),
  result: z.string().describe("what was observed, factually"),
  takeaway: z.string(),
});

export const Source = z.object({
  id: z.string().describe("short id like 's1'"),
  title: z.string(),
  url: z.string(),
  kind: z.enum(["official", "community", "test"]),
});

export const Difficulty = z.enum([
  "self-serve", // register and ship, no review
  "light-review", // a quick or optional review / listing
  "formal-review", // mandatory review of app, video, policy before public users
  "security-assessment", // third-party audit or equivalent
  "gated", // partner program / sales approval; may be refused
]);
export type Difficulty = z.infer<typeof Difficulty>;

export const GuideBody = z.object({
  app: z.object({
    name: z.string(),
    website: z.string(),
    category: z.string(),
    developerPortal: z.string().nullable(),
  }),
  verdict: z.object({
    difficulty: Difficulty,
    difficultyReason: z
      .string()
      .optional()
      .describe("1-2 sentences: which gate decides the rating, naming the rubric rule it meets and the next level it does not"),
    headline: z.string().describe("one sentence a developer could repeat to their PM"),
    summary: z.string().describe("2-4 sentences: the shape of the path, the main gate, the main risk"),
    timeToFirstConnection: z.string().describe("SHORT (max ~5 words): time until you can connect your own / test accounts, e.g. '15-30 min'"),
    timeToProduction: z.string().describe("SHORT (max ~5 words): time until any end user can connect, incl. waits, e.g. 'Same day' or '4-12 weeks'"),
    activeEffort: z.string().describe("SHORT (max ~5 words): total hands-on effort, e.g. '1-2 hours' or '3-10 days'"),
    approvalWait: z.string().describe("SHORT (max ~5 words): e.g. 'None', '~10 business days', 'Unknown, can be refused'"),
    cost: z.string().describe("SHORT (max ~6 words): fees, e.g. 'None known' or 'CASA audit ~$500-3,000+/yr'"),
    timingNote: z.string().describe("2-4 sentences of nuance behind the numbers above: what each range depends on, which figures are official vs reported"),
    confidence: z.enum(["high", "medium", "low"]),
  }),
  phases: z.array(Phase).describe("ordered; usually 'development' then 'production / approval'"),
  requirements: z.array(Requirement),
  scopes: z.array(Scope).describe("the scopes an AI agent product typically needs, and which trigger review"),
  blockers: z.array(Blocker),
  facts: z.array(Fact).describe("technical OAuth details: endpoints, PKCE, refresh, token lifetime, redirect URI rules"),
  handoff: z.object({
    agentCan: z.array(z.string()),
    youMust: z.array(z.string()),
  }),
  probes: z.array(Probe).describe("what was actually tested; empty if nothing"),
  uncertainties: z.array(z.string()).describe("what could not be verified or is likely to change"),
  sources: z.array(Source),
});
export type GuideBody = z.infer<typeof GuideBody>;

export const Guide = GuideBody.extend({
  slug: z.string(),
  origin: z.enum(["curated", "generated"]),
  createdAt: z.string(),
  lastVerified: z.string().nullable().describe("date a human checked this guide against sources"),
  reviewNotes: z.array(z.string()).describe("corrections made during human review"),
  composio: z
    .object({ managedAuth: z.boolean(), note: z.string() })
    .nullable(),
});
export type Guide = z.infer<typeof Guide>;

export const DIFFICULTY_META: Record<Difficulty, { label: string; rank: number; blurb: string }> = {
  "self-serve": { label: "Self-serve", rank: 1, blurb: "Register and ship. No review." },
  "light-review": { label: "Light review", rank: 2, blurb: "Quick or optional review before listing." },
  "formal-review": { label: "Formal review", rank: 3, blurb: "Mandatory review before the public can connect." },
  "security-assessment": {
    label: "Security assessment",
    rank: 4,
    blurb: "Review plus an independent security audit.",
  },
  gated: { label: "Gated", rank: 5, blurb: "Partner approval needed; can be refused." },
};
