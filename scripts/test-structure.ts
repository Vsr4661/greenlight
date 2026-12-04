// Dev check: run the write-up and self-check on a saved research memo, without re-running research.
// Usage: npx tsx scripts/test-structure.ts <memo.txt> "<app name>"
import { readFileSync } from "node:fs";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.+)$/);
  if (m) process.env[m[1]] = m[2];
}
(async () => {
  const [file, query = "app"] = process.argv.slice(2);
  if (!file) throw new Error("usage: test-structure.ts <memo.txt> <app name>");
  const { gemini } = await import("../src/lib/providers/gemini");
  const { writeUp } = await import("../src/lib/agent");
  const memo = readFileSync(file, "utf8");
  const t = Date.now();
  const { body, notes } = await writeUp(gemini, query, new Date().toISOString().slice(0, 10), memo, [], (e) =>
    console.log("  ", e.type, "text" in e ? e.text : ""),
  );
  const v = body.verdict;
  console.log(`done in ${((Date.now() - t) / 1000).toFixed(0)}s`);
  console.log(v.difficulty, "|", v.confidence, "|", v.difficultyReason);
  console.log(v.timeToFirstConnection, "|", v.timeToProduction, "|", v.activeEffort, "|", v.approvalWait, "|", v.cost);
  console.log("self-check notes:");
  for (const n of notes) console.log(" -", n);
})();
