# Greenlight: OAuth app approval guides

**Live app:** https://greenlight-chi-puce.vercel.app/ · **How we verify:** https://greenlight-chi-puce.vercel.app/method

Before an AI agent can act in a user's Gmail, Slack or GitHub, the developer needs their **own OAuth app** registered
with that provider, and some providers review it first. Greenlight answers the questions developers actually have:

- **How hard is it to get my OAuth app usable by *any* user?** (a 5-step difficulty scale)
- **How long will it take?** Hands-on effort and calendar wait are shown separately.
- **What will I need, and what can block me?** Requirements, scopes that trigger review, likely blockers and what to do about each.
- **What can an agent do for me, and where do I take over?** Every step is marked *agent can do*, *you*, or *wait on provider*.
- **How sure is this?** Every claim is tagged **Tested**, **Docs**, **Community** or **Inferred** and links to its sources.

It has a curated library of 8 guides and an agent that researches any other app live, producing a shareable guide
(link, Markdown checklist, print/PDF).

## Screenshots

Taken from the live app at https://greenlight-chi-puce.vercel.app/.

**Library.** The 8 guides are sorted by difficulty. Search for any other app to have the agent research it live.

![Library home page](docs/screenshots/library.png)

**A guide: the verdict.** Each guide shows its difficulty, why it got that rating, time to first connection versus
time until any user can connect, hands-on effort, approval wait, cost and confidence.

![Gmail guide overview](docs/screenshots/guide-overview.png)

**A guide: the path.** Each step is marked *You*, *Agent can do* or *Wait on provider*, carries an evidence tag that
links to its sources, and links to the right console page.

![Gmail guide steps](docs/screenshots/guide-path.png)

**A guide: blockers.** Each blocker has a likelihood, an evidence tag, and what to do about it.

![Gmail guide blockers](docs/screenshots/guide-blockers.png)

**How we verify.** Evidence labels, the pipeline, what we learned, and every fact-check result.

![How we verify page](docs/screenshots/method.png)

## Scope and key decisions

- **Focused on the provider OAuth app, not the integration code.** The developer's pain is the path to approval: the
  forms, reviews, audits, partner programs and waits. Not how to write an OAuth callback.
- **Difficulty means the strictest gate before your first *public* user**, not API complexity:
  self-serve → light review → formal review → security assessment → gated (partner approval; can be refused).
- **Two milestones, always separated:** "first working connection" (you and your test users) vs "any user can connect".
  Most confusion comes from mixing them up: Google's Testing mode works in an hour, but production can take 4–12 weeks.
- **Effort ≠ wait.** Gmail takes days of work plus weeks of waiting; Slack takes hours of work but months of calendar
  time to reach a Marketplace listing. The guide shows both.
- **Evidence is a first-class field.** The schema requires an evidence label and source ids on every claim. A validator
  rejects Docs/Tested claims without sources, and the live agent's output is sanitized the same way: uncited claims
  are downgraded to Inferred.
- **Agents do the investigating; people decide what goes in the library.** Library guides were researched by parallel
  agents, then a separate agent fact-checked them, then corrections were applied by hand. Live-generated guides are
  labelled "not reviewed".
- **Library apps were chosen for different kinds of gate:**

  | App | Gate |
  |---|---|
  | GitHub, Notion | Self-serve |
  | X | Cost: pay per call |
  | Outlook / Microsoft Graph | Customer admin consent + publisher verification |
  | HubSpot | Formal review; 25-install cap until listed |
  | Slack | Unlisted apps throttled for message reads, so a Marketplace listing is needed |
  | Gmail | Restricted scopes + CASA security assessment |
  | LinkedIn | Partner programs that can refuse |

### What we learned (and built the product around)

1. **The provider's review often isn't the real gate.** Microsoft 365's default consent policy stops users from
   granting mail read/write access in new tenants, so each customer's admin decides. GitHub org owners decide for
   their orgs.
2. **"Works for anyone" ≠ "works for an agent".** Slack lets any workspace install an unlisted app with no review, but
   throttles its message reads to 1 call per minute.
3. **Scope choice moves you between difficulty levels.** Gmail send-only is a ~10-day sensitive review; reading mail
   needs a yearly third-party security audit.
4. **Some gates are money or permission, not process** (X billing, LinkedIn partner programs).
5. **Common beliefs go stale:** Notion tokens now refresh; HubSpot retired legacy public apps in June 2026;
   Microsoft's own docs disagree with each other. Guides show what was checked and when.

## How it works

```
Library guides (data/guides/*.json)
  research agents (one per app, parallel) ── read official docs, forums; probe endpoints
        → JSON validated against the schema (scripts/validate.ts)
        → independent fact-check agent: 16 verdict-driving claims re-checked (data/verification.json)
        → corrections applied by hand (scripts/apply-review.mjs), listed on each guide

Live generation (POST /api/generate, streamed to /generate)
  research loop:  read_page + probe_url tools (+ web search on Claude) → research memo with evidence tags
  write-up:       structured output against the same zod schema → sanitize evidence
  self-check:     code rules (src/lib/agent.ts lint) + one reviewer pass against the memo → save → /guides/<slug>
```

- **Calibration** (`src/lib/rubric.ts`): research, write-up and self-check all share one difficulty rubric (an
  ordered decision procedure: gated → security assessment → formal review → light review → self-serve), the 8 library
  guides as anchors, a confidence rule, and an 8-question checklist the research memo must answer or mark "Not found".
- **Self-check:** rule-based checks need no model. For example, high confidence with an unknown timeline gets lowered,
  a firm review time contradicting "not documented" gets flagged, and a security-assessment rating with no independent
  audit gets flagged. They raise nothing on the 8 library guides. A reviewer pass then re-rates against the rubric and
  the memo, and can only lower confidence or downgrade claims, never raise them. Every change is listed on the guide,
  and each guide shows a "Why this rating" line.

- **Probes** are unauthenticated GETs to public HTTPS hosts only: OIDC discovery, the authorize endpoint with a fake
  `client_id`, the developer console URL. Private and internal addresses are blocked, and the agent never logs in,
  signs up or submits forms. See `src/lib/probe.ts`.
- **Model providers:** `src/lib/providers/gemini.ts` (free Google AI Studio tier, default when `GEMINI_API_KEY` is
  set) and `src/lib/providers/claude.ts` (Claude Opus 5.5 with server-side web search and web fetch, used when only
  `ANTHROPIC_API_KEY` is set).
- **Stack:** Next.js 16 (App Router), Tailwind, zod. No database needed locally; generated guides are written to
  `data/generated/`. On a serverless host, set Upstash Redis env vars so generated guides persist.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add GEMINI_API_KEY (free: https://aistudio.google.com/apikey)
npm run dev                  # http://localhost:3000
```

Useful scripts:

```bash
npx tsx scripts/validate.ts data/guides/*.json   # schema + evidence/source checks
npx tsx scripts/test-structure.ts data/generated/memos/<slug>.txt "<App>"   # re-run write-up + self-check on a saved memo
```

## Deploy (Vercel)

1. Import the repo into Vercel (framework: Next.js, default settings).
2. Set `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`), plus `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (free
   Upstash database) so generated guides survive between requests.
3. `/api/generate` sets `maxDuration = 300`. Gemini research is capped at ~3 minutes so a run fits.

No credentials are committed. `.env*` is git-ignored except `.env.example`.

## Verification: what we tested, what sources support, what's uncertain

- **Fact-check:** 16 claims (2 per library guide, picked because they drive the verdict) were re-checked against
  official pages by an agent that didn't write them: **12 confirmed, 4 partly right, 0 wrong**. All four corrections
  were applied. The most important was Outlook: the default consent policy blocks Mail *read/write*, not Mail.Send,
  so send-only agents are less affected. Full results are on `/method` and in `data/verification.json`.
- **Overstated evidence labels found and fixed:** three claims labelled Docs were partly supported only by community
  sources (Microsoft Message Center mirror, Nango blog, HubSpot community moderator). Their text now attributes those
  parts.
- **Probes:** 8 probes were re-run by the fact-checker and matched. Examples of what probing taught us: GitHub's
  authorize endpoint redirects to login without validating `client_id`; Microsoft's discovery doc doesn't advertise
  PKCE methods although PKCE is supported; LinkedIn's live issuer differs from its documented sample.
- **Per-guide uncertainties** are listed at the bottom of each guide. Research agents' notes on contradictions between
  official pages are in `research/agent-reports.md`.
- **Not tested:** creating real OAuth apps in provider consoles (needs accounts; out of scope for this take-home),
  and actual review turnaround times. Timelines are documented figures where they exist, community reports otherwise,
  and are labelled as such.

## Limitations

- **Free Gemini tier is small:** about 5 requests per minute and ~20 per day on the strongest free model as of
  2026-12-04, and each guide uses 8–15 requests. The app paces calls, retries, and falls back across free models
  (`GEMINI_MODELS`), but a handful of guides per day is the realistic ceiling. A paid key removes this.
- **No web search on the free tier:** Gemini guides are built from the provider's own docs, reached by navigating
  from known developer URLs. Forum evidence on real approval times is thinner than in the library guides; the
  Claude provider adds web search.
- **Live guides are not human-reviewed.** The rubric and self-check fixed the one calibration error we saw: before them,
  Zoom's in-house security review was rated "security assessment" with high confidence; it's now "formal review" with
  medium confidence and a reason. But the self-check only sees the agent's own memo, so it can't catch facts the
  research missed.
- **Guides go stale.** Every guide shows its research date; there's no scheduled re-verification yet. The natural
  next step is re-running the fact-check agent on a schedule and diffing results.
- 8 curated guides, not 100. The pipeline (brief → research agent → validator → fact-check → review) is how the
  rest would be produced.
