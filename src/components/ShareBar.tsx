"use client";

import { useState } from "react";

export function ShareBar({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState<"" | "link" | "md">("");
  const copy = async (what: "link" | "md") => {
    await navigator.clipboard.writeText(what === "link" ? window.location.href : markdown + `\n\n${window.location.href}`);
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  };
  const btn = "rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-foreground/40 transition";
  return (
    <div className="no-print flex flex-wrap gap-2">
      <button className={btn} onClick={() => copy("link")}>
        {copied === "link" ? "Copied ✓" : "Copy link"}
      </button>
      <button className={btn} onClick={() => copy("md")}>
        {copied === "md" ? "Copied ✓" : "Copy as Markdown checklist"}
      </button>
      <button className={btn} onClick={() => window.print()}>
        Print / PDF
      </button>
    </div>
  );
}
