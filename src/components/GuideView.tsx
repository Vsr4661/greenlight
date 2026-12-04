import type { Guide } from "@/lib/schema";
import { guideToMarkdown } from "@/lib/markdown";
import { DifficultyMeter, EvidenceTag, OwnerTag, EVIDENCE_META } from "./tags";
import { ShareBar } from "./ShareBar";

function Section({ id, title, children, hint }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-20">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {hint && <p className="text-sm text-muted mt-1">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <div className="text-[11px] uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 leading-snug ${strong ? "font-semibold" : ""}`}>{value}</div>
    </div>
  );
}

export function GuideView({ guide: g }: { guide: Guide }) {
  const v = g.verdict;
  const allSteps = g.phases.flatMap((p) => p.steps);
  const counts = {
    agent: allSteps.filter((s) => s.owner === "agent").length,
    you: allSteps.filter((s) => s.owner === "you").length,
    provider: allSteps.filter((s) => s.owner === "provider").length,
  };
  const evidenceCounts = [...allSteps, ...g.requirements, ...g.scopes, ...g.blockers, ...g.facts].reduce(
    (acc, c) => ({ ...acc, [c.evidence]: (acc[c.evidence] ?? 0) + 1 }),
    {} as Record<string, number>,
  );

  return (
    <article className="mx-auto max-w-5xl px-5 py-10">
      {/* Provenance banner */}
      <div
        className={`rounded-lg border px-4 py-2.5 text-sm ${
          g.origin === "curated" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-violet-200 bg-violet-50 text-violet-900"
        }`}
      >
        {g.origin === "curated" ? (
          <>
            <strong>Library guide.</strong> Researched by agents {g.createdAt.slice(0, 10)}
            {g.lastVerified ? `, checked by a human against sources ${g.lastVerified}` : ", not yet human-reviewed"}.
          </>
        ) : (
          <>
            <strong>Generated live by an agent</strong> on {g.createdAt.slice(0, 10)}. Not reviewed by a human. Check the
            evidence tags: <em>Docs</em> and <em>Tested</em> claims are linked to sources; <em>Inferred</em> ones are the
            agent&apos;s judgment.
          </>
        )}
      </div>

      <header className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-sm text-muted">{g.app.category}</div>
          <h1 className="text-3xl font-semibold tracking-tight mt-1">{g.app.name}</h1>
          <div className="mt-3">
            <DifficultyMeter difficulty={v.difficulty} size="lg" />
          </div>
        </div>
        <ShareBar markdown={guideToMarkdown(g)} />
      </header>

      <p className="mt-6 text-xl leading-snug max-w-3xl">{v.headline}</p>
      <p className="mt-3 text-muted max-w-3xl leading-relaxed">{v.summary}</p>
      {v.difficultyReason && (
        <p className="mt-3 text-sm max-w-3xl leading-relaxed">
          <span className="font-medium">Why this rating: </span>
          <span className="text-muted">{v.difficultyReason}</span>
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-sm">
        <Stat label="First connection" value={v.timeToFirstConnection} />
        <Stat label="Any user can connect" value={v.timeToProduction} strong />
        <Stat label="Hands-on effort" value={v.activeEffort} />
        <Stat label="Approval wait" value={v.approvalWait} strong />
        <Stat label="Cost" value={v.cost} />
        <Stat label="Confidence" value={v.confidence} />
      </div>
      <p className="mt-3 text-sm text-muted max-w-3xl leading-relaxed">
        <span className="font-medium text-foreground">Behind these numbers: </span>
        {v.timingNote}
      </p>

      <nav className="no-print mt-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {[
          ["path", "The path"],
          ["requirements", "Requirements"],
          ["scopes", "Scopes"],
          ["blockers", "Blockers"],
          ["handoff", "Who does what"],
          ["facts", "Technical facts"],
          ["evidence", "Evidence"],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="hover:text-foreground">
            {label}
          </a>
        ))}
      </nav>

      <Section
        id="path"
        title="The path"
        hint={`${allSteps.length} steps: ${counts.agent} an agent can do, ${counts.you} need you, ${counts.provider} are waiting on ${g.app.name}.`}
      >
        <ol className="space-y-6">
          {g.phases.map((p, i) => (
            <li key={i} className="rounded-xl border border-line bg-surface">
              <div className="border-b border-line px-5 py-4 flex flex-col md:flex-row md:items-baseline md:justify-between gap-2">
                <div>
                  <div className="text-xs text-muted">Phase {i + 1}</div>
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-sm text-muted mt-1 max-w-2xl">{p.unlocks}</p>
                </div>
                <div className="text-sm whitespace-nowrap flex gap-4">
                  <span>
                    <span className="text-muted">Hands-on</span> {p.activeTime}
                  </span>
                  <span>
                    <span className="text-muted">Wait</span> {p.waitTime}
                  </span>
                </div>
              </div>
              <ol className="divide-y divide-line">
                {p.steps.map((s, j) => (
                  <li key={j} className="px-5 py-3.5 flex gap-4">
                    <span className="text-muted text-sm tabular-nums w-5 pt-0.5">{j + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{s.title}</span>
                        <OwnerTag owner={s.owner} />
                        <EvidenceTag evidence={s.evidence} sourceIds={s.sourceIds} />
                      </div>
                      <p className="text-sm text-muted mt-1 leading-relaxed">{s.detail}</p>
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noreferrer" className="text-sm text-accent underline mt-1 inline-block break-all">
                          {s.url.replace(/^https?:\/\//, "").slice(0, 80)}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="requirements" title="Requirements" hint="What you need to have in place. Conditional items depend on your scopes or audience.">
        <div className="grid md:grid-cols-2 gap-3">
          {g.requirements.map((r, i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium">{r.label}</div>
                <span
                  className={`text-[11px] rounded px-1.5 py-px border whitespace-nowrap ${
                    r.level === "required"
                      ? "border-stone-900 text-stone-900"
                      : r.level === "conditional"
                        ? "border-amber-300 text-amber-800"
                        : "border-line text-muted"
                  }`}
                >
                  {r.level}
                </span>
              </div>
              {r.condition && <div className="text-xs text-amber-800 mt-1">If {r.condition}</div>}
              <p className="text-sm text-muted mt-2 leading-relaxed">{r.detail}</p>
              <div className="mt-2">
                <EvidenceTag evidence={r.evidence} sourceIds={r.sourceIds} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      {g.scopes.length > 0 && (
        <Section id="scopes" title="Scopes an agent product usually needs" hint="Requesting fewer, lower-tier scopes is often the fastest way to shorten review.">
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-sm">
              <thead className="text-left text-muted text-xs uppercase tracking-wide">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium">Scope</th>
                  <th className="px-4 py-2 font-medium">Tier</th>
                  <th className="px-4 py-2 font-medium">Review</th>
                  <th className="px-4 py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {g.scopes.map((s, i) => (
                  <tr key={i} className="align-top">
                    <td className="px-4 py-2.5 font-mono text-xs break-all">{s.scope}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{s.tier}</td>
                    <td className="px-4 py-2.5">
                      {s.triggersReview ? <span className="text-orange-700 font-medium">Yes</span> : <span className="text-muted">No</span>}
                    </td>
                    <td className="px-4 py-2.5 text-muted">
                      {s.note} <EvidenceTag evidence={s.evidence} sourceIds={s.sourceIds} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section id="blockers" title="Likely blockers and how to get past them">
        <div className="space-y-3">
          {g.blockers.map((b, i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] font-semibold uppercase tracking-wide ${
                    b.likelihood === "high" ? "text-red-700" : b.likelihood === "medium" ? "text-amber-700" : "text-muted"
                  }`}
                >
                  {b.likelihood} likelihood
                </span>
                <span className="font-medium">{b.title}</span>
                <EvidenceTag evidence={b.evidence} sourceIds={b.sourceIds} />
              </div>
              <p className="text-sm text-muted mt-1.5 leading-relaxed">{b.detail}</p>
              <p className="text-sm mt-2 leading-relaxed">
                <span className="font-medium">What to do: </span>
                {b.whatToDo}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="handoff" title="Who does what" hint="What you can hand to an agent, and what only you can do.">
        <div className="grid md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-4">
            <div className="font-medium text-violet-900">An agent can</div>
            <ul className="mt-2 space-y-1.5 text-sm list-disc pl-5">
              {g.handoff.agentCan.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-stone-300 bg-stone-50 p-4">
            <div className="font-medium">You must</div>
            <ul className="mt-2 space-y-1.5 text-sm list-disc pl-5">
              {g.handoff.youMust.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="facts" title="Technical facts">
        <dl className="rounded-lg border border-line bg-surface divide-y divide-line text-sm">
          {g.facts.map((f, i) => (
            <div key={i} className="grid md:grid-cols-[220px_1fr] gap-1 md:gap-4 px-4 py-2.5">
              <dt className="text-muted">{f.label}</dt>
              <dd className="break-words">
                {f.value} <EvidenceTag evidence={f.evidence} sourceIds={f.sourceIds} />
              </dd>
            </div>
          ))}
        </dl>
        {g.composio && (
          <p className="text-sm text-muted mt-4">
            <span className="font-medium text-foreground">Managed auth: </span>
            {g.composio.note}
          </p>
        )}
      </Section>

      <Section id="evidence" title="Evidence" hint="What was tested, what the sources say, and what is still uncertain.">
        <div className="flex flex-wrap gap-3 text-sm">
          {(["tested", "documented", "community", "inferred"] as const).map((e) => (
            <span key={e} className="flex items-center gap-1.5">
              <EvidenceTag evidence={e} /> <span className="text-muted">{evidenceCounts[e] ?? 0} claims · {EVIDENCE_META[e].help}</span>
            </span>
          ))}
        </div>

        {g.probes.length > 0 && (
          <div className="mt-6">
            <h3 className="font-medium">What we tested</h3>
            <div className="mt-2 rounded-lg border border-line bg-surface divide-y divide-line text-sm">
              {g.probes.map((p, i) => (
                <div key={i} className="px-4 py-3">
                  <div className="font-mono text-xs break-all">
                    <span className="text-muted">{p.method}</span> {p.target}
                  </div>
                  <div className="mt-1">{p.result}</div>
                  <div className="mt-1 text-muted">→ {p.takeaway}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {g.reviewNotes.length > 0 && (
          <div className="mt-6">
            <h3 className="font-medium">
              {g.origin === "curated" ? "Corrections made during review" : "Changes made by the automated self-check"}
            </h3>
            <ul className="mt-2 list-disc pl-5 text-sm space-y-1">
              {g.reviewNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {g.uncertainties.length > 0 && (
          <div className="mt-6">
            <h3 className="font-medium">Not verified, or likely to change</h3>
            <ul className="mt-2 list-disc pl-5 text-sm space-y-1 text-muted">
              {g.uncertainties.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6">
          <h3 className="font-medium">Sources</h3>
          <ol className="mt-2 text-sm space-y-1">
            {g.sources.map((s) => (
              <li key={s.id} id={`src-${s.id}`} className="flex gap-2 scroll-mt-20">
                <span className="font-mono text-xs text-muted w-8 pt-0.5">{s.id}</span>
                <span>
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                    {s.title}
                  </a>{" "}
                  <span className="text-muted text-xs">({s.kind})</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Section>
    </article>
  );
}
