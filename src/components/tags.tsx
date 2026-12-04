import { DIFFICULTY_META, type Difficulty, type Evidence, type Owner } from "@/lib/schema";

const DIFF_VAR: Record<Difficulty, string> = {
  "self-serve": "var(--d1)",
  "light-review": "var(--d2)",
  "formal-review": "var(--d3)",
  "security-assessment": "var(--d4)",
  gated: "var(--d5)",
};

export function DifficultyMeter({ difficulty, size = "sm" }: { difficulty: Difficulty; size?: "sm" | "lg" }) {
  const meta = DIFFICULTY_META[difficulty];
  const color = DIFF_VAR[difficulty];
  return (
    <span className="inline-flex items-center gap-2" title={meta.blurb}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className={size === "lg" ? "h-2.5 w-5 rounded-sm" : "h-1.5 w-3 rounded-sm"}
            style={{ background: i <= meta.rank ? color : "var(--line)" }}
          />
        ))}
      </span>
      <span className={size === "lg" ? "font-semibold" : "text-sm font-medium"} style={{ color }}>
        {meta.label}
      </span>
    </span>
  );
}

export const EVIDENCE_META: Record<Evidence, { label: string; cls: string; help: string }> = {
  tested: {
    label: "Tested",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    help: "Observed directly: an HTTP probe or a setup attempt",
  },
  documented: {
    label: "Docs",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
    help: "Stated on an official provider page",
  },
  community: {
    label: "Community",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
    help: "Reported by third parties, not the provider",
  },
  inferred: {
    label: "Inferred",
    cls: "bg-stone-100 text-stone-600 border-stone-200",
    help: "Our best judgment; not directly supported",
  },
};

export function EvidenceTag({ evidence, sourceIds = [] }: { evidence: Evidence; sourceIds?: string[] }) {
  const m = EVIDENCE_META[evidence];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-px text-[11px] font-medium whitespace-nowrap ${m.cls}`}
      title={m.help}
    >
      {m.label}
      {sourceIds.map((id) => (
        <a key={id} href={`#src-${id}`} className="underline decoration-dotted">
          {id}
        </a>
      ))}
    </span>
  );
}

const OWNER_META: Record<Owner, { label: string; cls: string }> = {
  agent: { label: "Agent can do", cls: "bg-violet-50 text-violet-800 border-violet-200" },
  you: { label: "You", cls: "bg-stone-900 text-white border-stone-900" },
  provider: { label: "Wait on provider", cls: "bg-orange-50 text-orange-800 border-orange-200" },
};

export function OwnerTag({ owner }: { owner: Owner }) {
  const m = OWNER_META[owner];
  return (
    <span className={`inline-flex rounded-full border px-2 py-px text-[11px] font-medium whitespace-nowrap ${m.cls}`}>
      {m.label}
    </span>
  );
}
