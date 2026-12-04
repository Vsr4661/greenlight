// Human review pass (2026-12-04): apply the independent fact-check (research/verification.json)
// to the library guides, record what changed in each guide's reviewNotes, and publish the
// fact-check with an "applied" note to data/verification.json for the /method page.
import { readFileSync, writeFileSync } from "node:fs";

const REVIEWED = "2026-12-04";
const load = (s) => JSON.parse(readFileSync(`data/guides/${s}.json`, "utf8"));
const save = (s, g) => writeFileSync(`data/guides/${s}.json`, JSON.stringify(g, null, 2) + "\n");
const applied = {}; // `${guide} ${location}` -> note

const edit = (slug, location, note, fn) => {
  const g = load(slug);
  fn(g);
  g.reviewNotes = [...(g.reviewNotes ?? []), note];
  save(slug, g);
  applied[`${slug} ${location}`] = note;
};

edit("outlook", "blockers[0]", "Narrowed the consent-policy blocker: it covers Mail read/write permissions, not all of Mail.* (Mail.Send is still user-consentable), and also covers Files.*.All, Sites.*, Chat.* and OnlineMeetings.*. The rollout timing is from a community Message Center mirror.", (g) => {
  const b = g.blockers[0];
  b.detail =
    "New tenants, and tenants that kept 'Let Microsoft manage your consent settings', block end-user consent to Mail read/write permissions (Mail.Read, Mail.ReadWrite, Mail.ReadBasic and shared variants), Calendars.*, MailboxSettings.*, Contacts.ReadWrite, Tasks.*, People.Read, Files.Read(Write).All, Sites.*, Chat.* and OnlineMeetings.*, except for a short list of Microsoft-approved apps. Mail.Send is not on the list, so a send-only agent can still get user consent. Being a verified publisher doesn't lift this. Rollout dates (late 2025, widened mid-2026) come from a community mirror of Microsoft's Message Center.";
});

edit("hubspot", "verdict.approvalWait", "Corrected approval wait: the 60-day window starts when HubSpot shares feedback, so the worst case is ~12 weeks from submission, not 60 days.", (g) => {
  g.verdict.approvalWait = "10 business days to ~12 weeks";
  g.verdict.timingNote =
    "Until it is listed on the HubSpot Marketplace, an app can be installed in at most 25 accounts. Listing needs 3 active installs at unrelated companies first. HubSpot documents a first review response within 10 business days, then up to 60 days from when feedback is shared to resolve it, so up to ~12 weeks from submission. The 3-10 week total is our estimate.";
});

edit("hubspot", "blockers[1]", "Added the exemption for fixed, predefined data syncs that use AI upstream, and noted that 'cannot be migrated' describes the platform today.", (g) => {
  g.blockers[1].detail +=
    " Exception: apps that run a static, predefined data sync where AI is only used upstream don't need user-level permissions. 'Cannot be converted' describes the platform today and may change.";
});

edit("hubspot", "blockers[0]", "Clarified that the 25-install cap is documented but 'no exceptions' is a community moderator's statement, not HubSpot policy text.", (g) => {
  g.blockers[0].title = "25-install cap until listed";
  g.blockers[0].detail =
    "Your 26th customer cannot install until the app is listed (documented). Migrated legacy apps with more than 25 installs have the cap enforced too. A HubSpot community moderator says no exceptions are made; we found no official exception process.";
});

edit("gmail", "verdict.approvalWait", "Corrected approval wait: CASA is part of restricted-scope verification, and Google publishes no separate duration for it. Added brand verification's 2-3 business days.", (g) => {
  g.verdict.approvalWait = "~6 weeks (Google estimate)";
  g.verdict.timingNote =
    "Testing status works within an hour but is limited to 100 listed test users with 7-day refresh tokens. Restricted scopes (anything that reads mail) need verification that includes a CASA security assessment: Google's FAQ estimates ~6 weeks for restricted review and publishes no separate CASA duration; community reports range from under a week to 10+ week stalls. Brand verification adds 2-3 business days. Send-only (gmail.send) is a sensitive scope: up to ~10 business days, no CASA. Google charges no fee; CASA lab fees are community-reported, not published by Google.";
});

edit("notion", "blockers[4]", "Scoped the token-per-authorization change to public connections created after 2026-06-08 and attributed 'old refresh token stops working' to a third-party source.", (g) => {
  g.blockers[4].detail =
    "Token responses include a refresh_token, and refreshing returns a new access token and a new refresh token (documented). For public connections created after 2026-06-08, every authorization, including re-authorization, issues a fresh token pair; existing connections are unchanged. Access-token lifetime is not documented. A third-party write-up (Nango) reports that an old refresh token stops working once used; Notion's docs don't say.";
});

edit("slack", "verdict.timingNote", "Narrowed 'resubmissions restart the queue' to preliminary-stage resubmissions only.", (g) => {
  g.verdict.timingNote = g.verdict.timingNote.replace(
    "resubmissions restart the queue",
    "resubmitting during the preliminary stage sends you to the back of the queue",
  );
});

// Every library guide had its verdict-driving claims sampled and re-checked.
for (const s of ["github", "gmail", "hubspot", "linkedin", "notion", "outlook", "slack", "x"]) {
  const g = load(s);
  g.lastVerified = REVIEWED;
  if (!g.reviewNotes.length) g.reviewNotes = ["Fact-check of the two verdict-driving claims found no corrections needed."];
  save(s, g);
}

const checks = JSON.parse(readFileSync("research/verification.json", "utf8")).map((c) => ({
  ...c,
  applied: applied[`${c.guide} ${c.location}`] ?? (c.correction ? "Noted; no change to the guide's claim needed." : undefined),
}));
writeFileSync("data/verification.json", JSON.stringify(checks, null, 2) + "\n");
console.log("applied", Object.keys(applied).length, "edits");
