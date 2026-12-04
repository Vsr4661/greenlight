import { promises as fs } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { EvidenceTag, EVIDENCE_META } from "@/components/tags";

export const metadata = { title: "How we verify · Greenlight" };

type Check = {
  guide: string;
  location: string;
  claim: string;
  labeledEvidence: string;
  verdict: "confirmed" | "partly" | "wrong" | "unverifiable";
  finding: string;
  correction: string | null;
  checkedUrls: string[];
  applied?: string;
};

async function loadChecks(): Promise<Check[]> {
  "use cache";
  try {
    return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", "verification.json"), "utf8"));
  } catch {
    return [];
  }
}

const VERDICT_CLS: Record<Check["verdict"], string> = {
  confirmed: "text-emerald-700",
  partly: "text-amber-700",
  wrong: "text-red-700",
  unverifiable: "text-stone-500",
};

const LEARNINGS: [string, string][] = [
  [
    "The provider's review is often not the real gate.",
    "For Microsoft 365, new tenants block users from consenting to mail and calendar access, so each customer's admin decides. For GitHub, each organization owner decides. Your app can be fully approved and still not connect at the customer you care about.",
  ],
  [
    "“Works for anyone” and “works for an agent” are different milestones.",
    "Slack lets any workspace install an unlisted app with no review, but since May 2025 those apps can read message history at 1 call per minute. An agent that reads messages effectively needs a Marketplace listing, a 3–6 month path.",
  ],
  [
    "Scope choice moves you between difficulty levels.",
    "Gmail send-only is a sensitive scope with roughly a 10-business-day review. Reading mail is restricted, so you need an annual third-party security assessment. Asking for less can cut months.",
  ],
  [
    "Some gates are money or permission, not process.",
    "X has no app review but bills every call. LinkedIn self-serve stops at sign-in and posting; reading anything needs a partner program that can say no.",
  ],
  [
    "Common beliefs go stale fast.",
    "Notion tokens now refresh. HubSpot retired legacy public apps in June 2026. Microsoft's own permissions reference and consent docs disagree. Every guide states what was checked and when.",
  ],
];

export default async function Method() {
  const checks = await loadChecks();
  const counts = checks.reduce((a, c) => ({ ...a, [c.verdict]: (a[c.verdict] ?? 0) + 1 }), {} as Record<string, number>);
  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">How guides are made and checked</h1>
      <p className="mt-3 text-muted leading-relaxed max-w-3xl">
        Agents do the research, probing and drafting. People decide what goes in the library. Every claim carries a label
        saying how we know it, so you can tell a documented requirement from an educated guess.
      </p>

      <h2 className="mt-10 text-lg font-semibold">Evidence labels</h2>
      <div className="mt-3 grid sm:grid-cols-2 gap-3">
        {(["tested", "documented", "community", "inferred"] as const).map((e) => (
          <div key={e} className="rounded-lg border border-line bg-surface p-4 text-sm">
            <EvidenceTag evidence={e} />
            <p className="mt-2 text-muted">{EVIDENCE_META[e].help}.</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold">The pipeline</h2>
      <ol className="mt-3 space-y-3 text-sm leading-relaxed list-decimal pl-5">
        <li>
          <strong>Research agent.</strong> Reads the provider&apos;s developer docs, policies and review pages; searches
          forums for real approval timelines (labelled community); and probes the provider directly: OIDC discovery,
          the authorize endpoint with a fake client ID, and the developer console URL. Probes are unauthenticated GETs
          only. The agent never signs up, logs in or submits a form.
        </li>
        <li>
          <strong>Structured output.</strong> The findings are written into a fixed schema: verdict, phases and steps
          with an owner (agent, you, or waiting on the provider), requirements, scopes, blockers, technical facts,
          probes, uncertainties and sources.
        </li>
        <li>
          <strong>Mechanical checks.</strong> A validator rejects any claim labelled Docs or Tested that has no source,
          and any reference to a source that doesn&apos;t exist. Generated guides are sanitized the same way: an uncited
          claim is downgraded to Inferred.
        </li>
        <li>
          <strong>Independent fact-check (library guides).</strong> A separate agent that didn&apos;t write the guide
          re-opens the sources for the claims that drive each verdict, and reruns the probes. Results are below.
        </li>
        <li>
          <strong>Human review (library guides).</strong> Corrections are applied and listed on each guide under
          “Corrections made during review”. Guides generated live are marked as not reviewed.
        </li>
      </ol>

      <h2 className="mt-10 text-lg font-semibold">What we learned</h2>
      <div className="mt-3 space-y-3">
        {LEARNINGS.map(([t, d]) => (
          <div key={t} className="rounded-lg border border-line bg-surface p-4 text-sm">
            <div className="font-medium">{t}</div>
            <p className="text-muted mt-1 leading-relaxed">{d}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold">Fact-check results</h2>
      {checks.length === 0 ? (
        <p className="mt-2 text-sm text-muted">The fact-check results have not been published yet.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            {checks.length} claims sampled across {new Set(checks.map((c) => c.guide)).size} guides:{" "}
            {(["confirmed", "partly", "wrong", "unverifiable"] as const).map((v, i) => (
              <span key={v}>
                {i > 0 && " · "}
                <span className={VERDICT_CLS[v]}>
                  {counts[v] ?? 0} {v}
                </span>
              </span>
            ))}
          </p>
          <div className="mt-4 space-y-3">
            {checks.map((c, i) => (
              <div key={i} className="rounded-lg border border-line bg-surface p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/guides/${c.guide}`} className="font-medium underline">
                    {c.guide}
                  </Link>
                  <span className="font-mono text-xs text-muted">{c.location}</span>
                  <span className={`text-xs font-semibold uppercase ${VERDICT_CLS[c.verdict]}`}>{c.verdict}</span>
                </div>
                <p className="mt-2">“{c.claim}”</p>
                <p className="mt-1 text-muted">{c.finding}</p>
                {c.correction && (
                  <p className="mt-1">
                    <span className="font-medium">Correction: </span>
                    {c.correction}
                  </p>
                )}
                {c.applied && <p className="mt-1 text-emerald-800">Applied: {c.applied}</p>}
                <div className="mt-1 text-xs text-muted break-all">
                  {c.checkedUrls.map((u) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer" className="underline mr-3">
                      {u.replace(/^https?:\/\//, "").slice(0, 70)}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
