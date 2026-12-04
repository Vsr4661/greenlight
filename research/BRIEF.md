# Research brief: OAuth app readiness guide

Today is 2026-12-04. You are researching ONE provider so a developer building an AI agent product
(their users connect their accounts so the agent can read/act on their data) knows how to register
their own OAuth app with this provider and get it approved for public use.

## Output
Write ONE JSON file at `data/guides/<slug>.json` (paths relative to the `greenlight/` project root).
It must validate against the zod schema `Guide` in `src/lib/schema.ts` (read it first; field
descriptions there are instructions). Set:
- `origin: "curated"`, `createdAt: "2026-12-04"`, `lastVerified: null`, `reviewNotes: []`
- `composio`: `{ "managedAuth": <given below>, "note": "<one sentence: when you'd still want your own app here>" }`

Validate with: `npx tsx scripts/validate.ts data/guides/<slug>.json` (fix until it passes).

## What matters (the developer's questions)
1. How hard is it to get this OAuth app usable by ANY user (not just me)? Pick `verdict.difficulty` honestly.
2. Active effort vs calendar wait. Separate them. Give ranges, not false precision.
3. Requirements and nuances: verified domain, privacy policy / ToS URLs, homepage, logo, demo video,
   security assessment, business verification, app listing/marketplace, user caps while unverified,
   token expiry in test mode, admin consent, scope tiers, rate limits, fees, workspace/tenant install semantics.
4. Blockers likely to bite and what to do about each.
5. Which steps an agent can do vs which need the human (login, identity/business verification,
   legal pages, payment, video recording, waiting on provider).
6. The scopes an AI-agent product typically needs and whether they trigger review.

## Evidence rules (important; we are graded on judgment about evidence)
- Every claim gets `evidence` + `sourceIds`. Use `documented` only when an official page you actually
  fetched says it. Third-party = `community`. Your reasoning = `inferred` (sourceIds may be empty).
- `tested` only for things you directly observed. You MAY do low-impact unauthenticated probes with
  curl: OIDC discovery docs (`/.well-known/openid-configuration`), the authorize endpoint with an obviously
  fake client_id (observe the error page/redirect, status code), token endpoint with no credentials
  (observe the error). Record each in `probes` and add a source of kind `test` (url = probed URL).
  Do NOT sign up, log in, submit forms, or create accounts.
- Put what you could not verify, or what looks stale/contradictory, in `uncertainties`. Prefer
  "unknown" over a confident guess. Review wait times are often undocumented: say so.
- Prefer fetching the provider's current docs over memory; docs change. Note dates on pages if shown.

## Final message to me
Under 200 words: the verdict, the 3 claims you are least sure of, any place where official docs
contradicted each other or common belief, and the validation result.
