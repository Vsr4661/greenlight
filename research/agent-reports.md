# Research agent hand-back notes (2026-12-04)

Condensed from each research agent's final report: least-certain claims, contradictions found, probe observations.

## LinkedIn (gated, medium)
- Least sure: whether open products work before the Company Page admin approves the app association; whether self-serve `w_member_social` covers comments/likes (docs place those under Community Management's `w_member_social_feed`); "Community Management must be the only product on its app" (no official source, marked inferred).
- Contradictions: live OIDC discovery issuer is `https://www.linkedin.com/oauth`, docs sample says `https://www.linkedin.com`. Authorize with a bogus client_id returned HTTP 200 + error page; docs say 401. API Terms prohibit using the APIs to "automate posting", which cuts against the belief that LinkedIn is easy for posting agents.

## GitHub (self-serve, high)
- Least sure: whether GitHub App user tokens are also revoked after a year unused; Marketplace / publisher verification review time (undocumented); "Metadata: read" being mandatory (from memory, marked inferred).
- Contradiction: "Deciding when to build a GitHub App" says OAuth App tokens never expire; "Authorizing OAuth apps" describes opt-in 8-hour expiring tokens with refresh.
- Probes: authorize redirects (302) to login without validating client_id; token/device endpoints 404 JSON; no OIDC discovery on github.com.

## Outlook / Microsoft Graph (light-review, medium)
- Contradiction: Graph permissions reference lists delegated Mail.*/Calendars.* as "AdminConsentRequired: No", but the consent policy page (updated 2026-11-19) says the Microsoft-managed default policy (default for new tenants) does not allow users to consent to them. The old belief "delegated mail is user-consentable" no longer holds for those tenants.
- Rollout dates for that change come from a third-party Message Center mirror (community).
- Least sure: share of enterprise tenants on the managed default policy; personal-account behaviour for unverified apps; whether 3-5 business-day Partner Center verification holds.
- Probes: discovery doc doesn't advertise PKCE methods though docs support PKCE; authorize returns 200 sign-in page for fake client_id (error only after sign-in); token endpoint without creds → 400 AADSTS900144.

## Notion (self-serve, medium)
- Least sure: access-token lifetime for public OAuth tokens (undocumented; only a Nango blog says tokens expire); whether company/website/privacy/ToS/support email are required to go public (current official docs don't say; backed only by n8n docs, marked community/conditional); 5-10 business-day Marketplace review is Notion's FAQ estimate.
- Contradicts common belief: "Notion tokens never expire / no refresh tokens" is outdated: docs show rotating refresh tokens; since 2026-06-08 new public connections get a fresh token pair per authorization. Naming changed: integrations/gallery → connections / Developer portal / Marketplace.
- Probes: no PKCE or OIDC discovery found; both well-known URLs returned 400.

## X (self-serve, medium) — cost is the gate
- Pay-per-use only since 2026-02-06 (closed beta from Oct 2025): e.g. $0.005/post read, $0.015/post created, $0.20/post with URL; 3M post reads/month cap (official) vs 2M (third-party). Developer Agreement (2026-04-27) says self-serve is for apps with "a limited number of end-users"; beyond that Enterprise (sales-gated, no published threshold).
- Least sure: refresh token rotation/expiry (undocumented); the "limited number of end-users" threshold; whether legacy Basic/Pro plans are still open (sources conflict).
- Contradiction: official authorize example uses `account.follows.*` scopes not in the scope table.
- Probes: token endpoint returns standard OAuth errors; no OIDC discovery; authorize page is JS-rendered so bad client_id shows no server-side error. help.x.com / developer.x.com refused automated fetches (403/402); used docs.x.com copies.

## Gmail (security-assessment, medium)
- Least sure: CASA cost (Google publishes none; ~$540-720/yr to $3,000+ from Nango Aug 2025 + forums); tier naming (Google says AL1/AL2; community says Tier 2/3); real waits (10+ week stalls vs "often under a week", both anecdotal).
- Contradictions: Google FAQ estimates sensitive review 10 business days / restricted 6 weeks, scope pages say "up to 10 days"/"several weeks"; FAQ still mentions free Tier 2 self-scan, forums 2024–Oct 2026 say deprecated. 100-user unverified cap is lifetime per project and can't be reset.
- New: Gmail API paid "Scaled Tier" starts 2027-04-01 per Google quota page; free Standard Tier continues.

## Slack (formal-review, medium)
- Unlisted distribution is self-serve, but since 2025-05-29 unlisted commercially distributed apps get conversations.history/replies throttled to 1 req/min, 15 messages/call, and no Real-time Search API. Marketplace listing path: ≥10 active workspaces before submitting, demo video, scope justifications, AI disclosures; up to 10 business days preliminary + up to 10 weeks functional review.
- Contradictions: legacy changelog says throttle reaches existing unlisted installs 2026-03-03; current docs.slack.dev FAQ says existing installs unaffected. conversations.history reference still says Tier 3 / limit 999 with no mention of throttle. Per-customer internal apps from a manifest to dodge limits is disallowed per Slack FAQ.
- Least sure: whether existing unlisted installs are throttled today; whether a multi-tool agent platform counts as an "automation platform" (paid-plan installs only); distribution checklist wording (old third-party blog); PKCE on standard OAuth flow.

## HubSpot (formal-review)
- Projects-based developer platform; new legacy public apps can't be created as of 2026-06-23. Hard cap of 25 installs until Marketplace-listed. Listing needs 3 active installs at unrelated companies, live legal/support pages, demo video, Ecosystem Quality review (first response ≤10 business days, feedback loop up to 60 days). Certification optional (6+ months listed, 60+ installs).
- Least sure: whether the 25-install cap applies to MCP auth apps / counts per user or account (community threads Mar–Oct 2026 unanswered); PKCE on standard app OAuth (documented only for MCP server; S256 confirmed by probe); 2-8 week estimate.
- Contradictions: user-level apps labelled beta in docs vs GA in Fall 2026 changelog; static auth + user-level access; who can install (Super Admin vs any user with scopes); demo video omitted from requirements page but asked for in listing form.
- Against belief: listing rules require user-level permissions (isUserLevel: true or MCP auth app) for AI-agent apps and an existing app can't be converted later.
