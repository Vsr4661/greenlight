/**
 * Shared calibration for live-generated guides. The research agent, the write-up and the self-check
 * all rate against the same decision procedure and the same anchors, taken from the human-reviewed library.
 */

export const DIFFICULTY_RUBRIC = `Difficulty = the strictest gate before users OUTSIDE the developer's own org/workspace can connect and the agent can do its typical job (usually reading and writing the user's data, not just sign-in). Ask these in order; the first "yes" decides:
1. gated: can the provider refuse you based on who you are or your business case? (partner program, sales/BD approval, application with acceptance criteria, invite-only API access). Paying is NOT gating.
2. security-assessment: must you pass an INDEPENDENT security audit before public launch? (a third-party assessor such as CASA, a pen-test letter from an external firm, SOC 2 report demanded as a condition). A security questionnaire, OWASP checklist or scan done by the provider's own review team as part of app review is NOT this; that is formal-review.
3. formal-review: is a provider review MANDATORY before external users can connect, OR before an agent can use its core capability (e.g. hard install cap until reviewed, unlisted apps throttled to unusable rate limits, restricted scopes locked until approved)?
4. light-review: only a light or optional gate (publisher/domain verification, a quick automated check, an optional marketplace listing, customer-side admin consent).
5. self-serve: none of the above; register and anyone can connect.
If a narrower scope set has a lower rating (e.g. send-only vs read), rate the typical agent use case and explain the cheaper path in the summary.`;

/** Library guides, human-reviewed, used as calibration anchors. Keep in step with data/guides. */
export const DIFFICULTY_ANCHORS = `Calibration anchors (human-reviewed library guides):
- GitHub = self-serve: anyone can install a public GitHub App with no review; org owners may need to approve it (customer-side, not a provider gate).
- Notion = self-serve: public integrations work for any workspace immediately; Marketplace listing review is optional.
- X = self-serve: no app review; the gate is paying per API call.
- Outlook / Microsoft Graph = light-review: no app review, but publisher verification and customer admin consent for mail read/write in many tenants.
- HubSpot = formal-review: works immediately but capped at 25 installs until HubSpot's marketplace review passes.
- Slack = formal-review: any workspace can install an unlisted app, but message-reading APIs are throttled to ~1 call/min until a Marketplace review passes.
- Gmail = security-assessment: reading mail needs restricted-scope verification including an annual third-party CASA assessment.
- LinkedIn = gated: anything beyond sign-in and posting needs a partner program that can refuse you.`;

export const CONFIDENCE_RULE = `Confidence:
- high: the main gate AND its timeline (or the absence of one) are stated on official pages you actually read.
- medium: the gate is documented but the timeline, fees or a key condition is unknown or comes only from community reports or inference.
- low: you could not reach the official review/publishing docs, or sources contradict each other on the main gate.`;

/** Questions every research memo must answer, or mark "Not found". */
export const RESEARCH_CHECKLIST = `Checklist: answer each in the memo, or write "Not found" (never skip silently):
a. Can users OUTSIDE your own account/workspace/tenant connect before any review? Any cap (users, installs, workspaces) or warning screen?
b. Is a marketplace/app-directory listing required for public use, or optional?
c. Is there a review? What does it check (video, test account, privacy policy, security questionnaire)? Who performs any security assessment (provider or third party)?
d. Which scopes or capabilities trigger extra review, or are restricted?
e. Do unreviewed apps get lower rate limits or shorter-lived tokens?
f. Is any partner program, paid plan or business verification needed? Fees?
g. Documented review turnaround? If none, say "not documented".
h. Does the customer's admin have to approve the app (admin consent, org approval)?`;
