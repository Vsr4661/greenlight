import { DIFFICULTY_META, type Guide } from "./schema";

const OWNER = { agent: "🤖 agent", you: "👤 you", provider: "⏳ provider" } as const;
const ev = (e: string, ids: string[]) => `_(${e}${ids.length ? " " + ids.join(",") : ""})_`;

/** Plain markdown version of a guide, for pasting into a ticket, PR, Notion page or Slack. */
export function guideToMarkdown(g: Guide, url?: string): string {
  const v = g.verdict;
  const out: string[] = [];
  out.push(`# ${g.app.name}: OAuth app setup and approval`);
  out.push("");
  out.push(`> ${v.headline}`);
  out.push("");
  out.push(`| | |\n|---|---|`);
  out.push(`| Difficulty | **${DIFFICULTY_META[v.difficulty].label}** (${DIFFICULTY_META[v.difficulty].blurb}) |`);
  out.push(`| First working connection | ${v.timeToFirstConnection} |`);
  out.push(`| Any user can connect | ${v.timeToProduction} |`);
  out.push(`| Hands-on effort | ${v.activeEffort} |`);
  out.push(`| Approval wait | ${v.approvalWait} |`);
  out.push(`| Cost | ${v.cost} |`);
  out.push(`| Confidence | ${v.confidence} |`);
  out.push("");
  out.push(v.summary);
  out.push("");
  if (v.difficultyReason) {
    out.push(`_Why this rating:_ ${v.difficultyReason}`);
    out.push("");
  }
  out.push(`_Behind these numbers:_ ${v.timingNote}`);
  out.push("");
  g.phases.forEach((p, i) => {
    out.push(`## ${i + 1}. ${p.name}`);
    out.push(`_Unlocks:_ ${p.unlocks} · _Hands-on:_ ${p.activeTime} · _Wait:_ ${p.waitTime}`);
    out.push("");
    p.steps.forEach((s) => {
      out.push(`- [ ] **${s.title}** (${OWNER[s.owner]}): ${s.detail}${s.url ? ` [link](${s.url})` : ""} ${ev(s.evidence, s.sourceIds)}`);
    });
    out.push("");
  });
  if (g.requirements.length) {
    out.push(`## Requirements`);
    g.requirements.forEach((r) =>
      out.push(`- **${r.label}** (${r.level}${r.condition ? `: ${r.condition}` : ""}): ${r.detail} ${ev(r.evidence, r.sourceIds)}`),
    );
    out.push("");
  }
  if (g.scopes.length) {
    out.push(`## Scopes`);
    out.push(`| Scope | Tier | Review? | Note |\n|---|---|---|---|`);
    g.scopes.forEach((s) => out.push(`| \`${s.scope}\` | ${s.tier} | ${s.triggersReview ? "yes" : "no"} | ${s.note} |`));
    out.push("");
  }
  if (g.blockers.length) {
    out.push(`## Likely blockers`);
    g.blockers.forEach((b) => out.push(`- **${b.title}** (${b.likelihood}): ${b.detail} **What to do:** ${b.whatToDo} ${ev(b.evidence, b.sourceIds)}`));
    out.push("");
  }
  out.push(`## Who does what`);
  out.push(`**An agent can:**`);
  g.handoff.agentCan.forEach((x) => out.push(`- ${x}`));
  out.push(`\n**You must:**`);
  g.handoff.youMust.forEach((x) => out.push(`- ${x}`));
  out.push("");
  if (g.facts.length) {
    out.push(`## Technical facts`);
    g.facts.forEach((f) => out.push(`- **${f.label}:** ${f.value} ${ev(f.evidence, f.sourceIds)}`));
    out.push("");
  }
  if (g.uncertainties.length) {
    out.push(`## Not verified / may change`);
    g.uncertainties.forEach((u) => out.push(`- ${u}`));
    out.push("");
  }
  out.push(`## Sources`);
  g.sources.forEach((s) => out.push(`- ${s.id}: [${s.title}](${s.url}) (${s.kind})`));
  out.push("");
  out.push(
    `_${g.origin === "curated" ? "Curated" : "Agent-generated"} guide, researched ${g.createdAt.slice(0, 10)}${g.lastVerified ? `, checked against sources ${g.lastVerified}` : ", not yet human-reviewed"}.${url ? ` ${url}` : ""}_`,
  );
  return out.join("\n");
}
