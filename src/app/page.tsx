import { Suspense } from "react";
import { connection } from "next/server";
import { listCurated, listGenerated } from "@/lib/store";
import { DIFFICULTY_META, type Difficulty, type Guide } from "@/lib/schema";
import { Library, type CardData } from "@/components/Library";
import { DifficultyMeter } from "@/components/tags";

const toCard = (g: Guide): CardData => ({
  slug: g.slug,
  name: g.app.name,
  category: g.app.category,
  difficulty: g.verdict.difficulty,
  headline: g.verdict.headline,
  timeToProduction: g.verdict.timeToProduction,
  approvalWait: g.verdict.approvalWait,
  origin: g.origin,
  createdAt: g.createdAt,
  reviewed: !!g.lastVerified,
});

async function LibraryLoader() {
  await connection();
  const [curated, generated] = await Promise.all([listCurated(), listGenerated(12)]);
  const rank = (g: Guide) => DIFFICULTY_META[g.verdict.difficulty].rank;
  return (
    <Library
      curated={curated.sort((a, b) => rank(a) - rank(b)).map(toCard)}
      generated={generated.map(toCard)}
    />
  );
}

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight max-w-3xl leading-[1.05]">
        How long until your users can connect?
      </h1>
      <p className="mt-4 text-lg text-muted max-w-2xl leading-relaxed">
        Before an AI agent can act in your users&apos; Gmail, Slack or GitHub, you need your own OAuth app with that
        provider, and some providers review it first. Look up an app to see the full path: what to do, how long it
        takes, what can block you, and which steps you can hand to an agent.
      </p>

      <Suspense fallback={<div className="mt-8 h-40" />}>
        <LibraryLoader />
      </Suspense>

      <section className="mt-16 rounded-xl border border-line bg-surface p-6">
        <h2 className="font-semibold">How to read the difficulty scale</h2>
        <p className="text-sm text-muted mt-1">
          Difficulty is the strictest gate between your app and its first public user, not how hard the API is.
        </p>
        <div className="mt-4 grid sm:grid-cols-5 gap-4">
          {(Object.keys(DIFFICULTY_META) as Difficulty[]).map((d) => (
            <div key={d}>
              <DifficultyMeter difficulty={d} />
              <p className="text-xs text-muted mt-1.5">{DIFFICULTY_META[d].blurb}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
