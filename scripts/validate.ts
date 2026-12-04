import { readFileSync } from "node:fs";
import { Guide } from "../src/lib/schema";

let failed = 0;
for (const file of process.argv.slice(2)) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const res = Guide.safeParse(data);
  if (!res.success) {
    failed++;
    console.log(`FAIL ${file}`);
    for (const issue of res.error.issues.slice(0, 20)) {
      console.log(`  ${issue.path.join(".")}: ${issue.message}`);
    }
    continue;
  }
  const g = res.data;
  const ids = new Set(g.sources.map((s) => s.id));
  const dangling: string[] = [];
  const check = (where: string, ev: string, refs: string[]) => {
    for (const r of refs) if (!ids.has(r)) dangling.push(`${where}: unknown source ${r}`);
    if (ev !== "inferred" && refs.length === 0) dangling.push(`${where}: '${ev}' claim with no source`);
  };
  g.phases.forEach((p, i) => p.steps.forEach((s, j) => check(`phases[${i}].steps[${j}]`, s.evidence, s.sourceIds)));
  g.requirements.forEach((r, i) => check(`requirements[${i}]`, r.evidence, r.sourceIds));
  g.scopes.forEach((r, i) => check(`scopes[${i}]`, r.evidence, r.sourceIds));
  g.blockers.forEach((r, i) => check(`blockers[${i}]`, r.evidence, r.sourceIds));
  g.facts.forEach((r, i) => check(`facts[${i}]`, r.evidence, r.sourceIds));
  if (dangling.length) {
    failed++;
    console.log(`FAIL ${file}`);
    dangling.forEach((d) => console.log(`  ${d}`));
  } else {
    console.log(`OK   ${file}`);
  }
}
process.exit(failed ? 1 : 0);
