"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent";

type Row = { at: number; e: AgentEvent };

const ICON: Record<string, string> = { search: "⌕", fetch: "↓", probe: "⚡", note: "…", status: "•" };

export function LiveGenerate() {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") ?? "";
  const [rows, setRows] = useState<Row[]>([]);
  const [state, setState] = useState<"running" | "done" | "error">("running");
  const [error, setError] = useState("");
  const [doneSlug, setDoneSlug] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(false);
  const t0 = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!q || started.current) return;
    started.current = true;
    t0.current = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - t0.current) / 1000)), 1000);
    (async () => {
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ query: q }),
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? `Request failed (${res.status})`);
        }
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += value;
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const e = JSON.parse(line) as AgentEvent;
            if (e.type === "status" && !e.text) continue; // heartbeat
            if (e.type === "done") {
              setDoneSlug(e.slug);
              setState("done");
              setTimeout(() => router.push(`/guides/${e.slug}`), 1200);
            } else if (e.type === "error") {
              setError(e.message);
              setState("error");
            } else {
              setRows((r) => [...r, { at: Date.now() - t0.current, e }]);
            }
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        setState("error");
      } finally {
        clearInterval(timer);
      }
    })();
  }, [q, router]);

  useEffect(() => {
    // newer browsers return a Promise from scrollIntoView; don't hand it to React as a cleanup
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [rows.length]);

  if (!q)
    return (
      <p className="text-muted">
        No app given. <Link href="/" className="underline">Go back</Link> and enter an app name or website.
      </p>
    );

  const counts = {
    search: rows.filter((r) => r.e.type === "search").length,
    fetch: rows.filter((r) => r.e.type === "fetch").length,
    probe: rows.filter((r) => r.e.type === "probe").length,
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          Researching <span className="text-accent">{q}</span>
        </h1>
        <div className="text-sm text-muted tabular-nums">
          {counts.search} searches · {counts.fetch} pages read · {counts.probe} probes · {Math.floor(elapsed / 60)}:
          {String(elapsed % 60).padStart(2, "0")}
        </div>
      </div>
      <p className="mt-2 text-sm text-muted max-w-2xl">
        The agent reads the provider&apos;s developer docs and review policies, follows their links, and probes the OAuth
        endpoints and developer console directly. Then it writes the guide with every claim tagged by evidence. This
        usually takes 3–5 minutes; you can leave this page and find the guide under “Recently generated”.
      </p>

      <div className="mt-6 rounded-xl border border-line bg-surface font-mono text-[13px] leading-relaxed max-h-[60vh] overflow-y-auto">
        {rows.length === 0 && state === "running" && <div className="px-4 py-3 text-muted animate-pulse">Starting the agent…</div>}
        {rows.map((r, i) => (
          <div key={i} className="px-4 py-1.5 border-b border-line/60 flex gap-3">
            <span className="text-muted w-12 shrink-0 tabular-nums">{(r.at / 1000).toFixed(0)}s</span>
            <span className="w-4 shrink-0 text-center text-muted">{ICON[r.e.type]}</span>
            <span className="min-w-0 break-words">
              {r.e.type === "search" && (
                <>
                  <span className="text-muted">search </span>
                  {r.e.query}
                </>
              )}
              {r.e.type === "fetch" && (
                <>
                  <span className="text-muted">read </span>
                  <a href={r.e.url} target="_blank" rel="noreferrer" className="underline">
                    {r.e.url}
                  </a>
                </>
              )}
              {r.e.type === "probe" && (
                <>
                  <span className="text-emerald-700">probe </span>
                  {r.e.url} <span className="text-muted">→ {r.e.result}</span>
                </>
              )}
              {r.e.type === "note" && <span className="font-sans text-stone-700 whitespace-pre-wrap">{r.e.text}</span>}
              {r.e.type === "status" && <span className="font-sans font-medium">{r.e.text}</span>}
            </span>
          </div>
        ))}
        {state === "running" && rows.length > 0 && (
          <div className="px-4 py-2 text-muted animate-pulse">working…</div>
        )}
        <div ref={bottom} />
      </div>

      {state === "done" && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          Guide ready. <Link href={`/guides/${doneSlug}`} className="underline font-medium">Open it</Link> (redirecting…)
        </div>
      )}
      {state === "error" && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-900">
          {error} <Link href="/" className="underline ml-2">Back to the library</Link>
        </div>
      )}
    </div>
  );
}
