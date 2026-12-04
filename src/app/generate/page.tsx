import { Suspense } from "react";
import { LiveGenerate } from "@/components/LiveGenerate";

export const metadata = { title: "Researching… · Greenlight" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <LiveGenerate />
      </Suspense>
    </div>
  );
}
