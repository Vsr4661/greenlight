// One-off editorial pass (2026-12-04): agents wrote paragraph-length values into the verdict stat fields.
// Shorten them to scannable values and move the nuance into verdict.timingNote. Content is not changed.
import { readFileSync, writeFileSync } from "node:fs";

const EDITS = {
  github: {
    timeToFirstConnection: "15-30 min",
    timeToProduction: "Same day",
    activeEffort: "1-3 hours",
    approvalWait: "None from GitHub",
    cost: "None known",
    timingNote:
      "GitHub reviews neither GitHub Apps nor OAuth Apps, so any personal account can connect the same day. Organizations are the real gate: each org owner must approve or install the app, on their own timeline. A Marketplace listing is optional; publisher verification for paid plans needs a verified domain, 2FA and 100+ installs, and its review time is undocumented.",
  },
  gmail: {
    timeToFirstConnection: "30-60 min (test users only)",
    timeToProduction: "4-12 weeks",
    activeEffort: "3-10 days, spread out",
    approvalWait: "~6 weeks + CASA audit",
    cost: "CASA audit ~$540-3,000+/yr",
    timingNote:
      "Testing status works within an hour but is limited to 100 listed test users with 7-day refresh tokens. Restricted scopes (anything that reads mail) need verification plus a CASA assessment: Google's FAQ estimates ~6 weeks for restricted review; community reports range from under a week to 10+ week stalls. Send-only (gmail.send) is a sensitive scope: up to ~10 business days, no CASA. Google charges no fee; CASA lab fees are community-reported, not published by Google.",
  },
  hubspot: {
    timeToFirstConnection: "1-3 hours",
    timeToProduction: "25 accounts now; listing 3-10 weeks",
    activeEffort: "2-5 days",
    approvalWait: "10 business days to 60 days",
    cost: "None known",
    timingNote:
      "Until it is listed on the HubSpot Marketplace, an app can be installed in at most 25 accounts. Listing needs 3 active installs at unrelated companies first. HubSpot documents a first review response within 10 business days and says the feedback loop can run up to 60 days; the 3-10 week total is our estimate.",
  },
  linkedin: {
    timeToFirstConnection: "30-60 min (if you admin a Company Page)",
    timeToProduction: "Same day (sign-in, posting only)",
    activeEffort: "1-2 hours; 1-3 days to apply",
    approvalWait: "Partner APIs: unknown, can be refused",
    cost: "None known",
    timingNote:
      "Sign In with LinkedIn (OIDC) and Share on LinkedIn need no review, but the app must be associated with a Company Page whose super admin approves the link. Reading feed, posts, comments or messages needs a partner product (e.g. Community Management API) that LinkedIn reviews with no published timeline and may refuse; community reports range from days to many weeks.",
  },
  notion: {
    timeToFirstConnection: "15-45 min",
    timeToProduction: "Same day",
    activeEffort: "1-3 hours",
    approvalWait: "None (listing: 5-10 business days)",
    cost: "None known",
    timingNote:
      "A public integration works for any workspace immediately; each user picks which pages to share. Only the optional Marketplace listing is reviewed, which Notion's FAQ puts at 5-10 business days. Enterprise workspace admins can restrict which connections members may add.",
  },
  outlook: {
    timeToFirstConnection: "30-60 min",
    timeToProduction: "1-2 weeks; enterprise per tenant",
    activeEffort: "0.5-1.5 days",
    approvalWait: "3-5 business days (partner verification)",
    cost: "None known",
    timingNote:
      "There is no Microsoft Graph app review. Publisher verification needs a business-verified Microsoft partner account, which Microsoft says usually takes 3-5 business days. In tenants on Microsoft's managed default consent policy (the default for new tenants), users can't consent to Mail or Calendar access themselves, so each customer's admin must approve: days to weeks, outside your control. Optional Microsoft 365 Certification is a paid third-party audit.",
  },
  slack: {
    timeToFirstConnection: "15-60 min",
    timeToProduction: "Same day (throttled); listed 3-6 months",
    activeEffort: "1-3 hours; 1-3 weeks to list",
    approvalWait: "Up to ~12 weeks (Marketplace)",
    cost: "None known",
    timingNote:
      "Unlisted public distribution needs no review, but since 2025-05-29 unlisted commercial apps are throttled to 1 conversations.history call per minute (15 messages) and can't use the Real-time Search API, which rules out most message-reading agents. A Marketplace listing needs 10+ active workspaces before you can submit, then up to 10 business days of preliminary review and up to 10 weeks of functional review (Slack's documented figures); resubmissions restart the queue.",
  },
  x: {
    timeToFirstConnection: "30-90 min",
    timeToProduction: "Same day (prepaid)",
    activeEffort: "2-6 hours",
    approvalWait: "None (Enterprise: unknown)",
    cost: "Pay per call, e.g. $0.005/post read",
    timingNote:
      "X has no OAuth app review: once you've described your use case, bought prepaid credits and created the app, any X user can connect. Every API call is billed (e.g. $0.005 per post read, $0.015 per post created, $0.20 per post with a URL) with a 3M post-read monthly cap. The Developer Agreement reserves self-serve for apps with 'a limited number of end-users'; beyond that X points you to Enterprise sales, with no published threshold, price or timeline.",
  },
};

for (const [slug, v] of Object.entries(EDITS)) {
  const file = `data/guides/${slug}.json`;
  const g = JSON.parse(readFileSync(file, "utf8"));
  g.verdict = { ...g.verdict, ...v };
  // keep key order readable
  const { headline, summary, difficulty, confidence, ...rest } = g.verdict;
  g.verdict = { difficulty, headline, summary, ...rest, confidence };
  writeFileSync(file, JSON.stringify(g, null, 2) + "\n");
  console.log("updated", slug);
}
