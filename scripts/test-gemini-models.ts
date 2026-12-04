// Dev check: which Gemini models answer on this key, and how fast.
import { readFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.+)$/);
  if (m) process.env[m[1]] = m[2];
}
(async () => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  for (const model of process.argv.slice(2)) {
    const t = Date.now();
    try {
      const r = await ai.models.generateContent({ model, contents: "Reply with the single word ok." });
      console.log(model, "OK", ((Date.now() - t) / 1000).toFixed(1) + "s", JSON.stringify(r.text?.slice(0, 20)));
    } catch (e) {
      console.log(model, "ERR", ((Date.now() - t) / 1000).toFixed(1) + "s", (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 3000));
    }
  }
})();
