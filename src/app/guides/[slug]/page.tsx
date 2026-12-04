import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getGuide } from "@/lib/store";
import { GuideView } from "@/components/GuideView";
import { DIFFICULTY_META } from "@/lib/schema";

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  await connection();
  const g = await getGuide((await params).slug);
  if (!g) return { title: "Guide not found · Greenlight" };
  return {
    title: `${g.app.name} OAuth app approval guide · Greenlight`,
    description: `${DIFFICULTY_META[g.verdict.difficulty].label}. ${g.verdict.headline}`,
  };
}

async function Loader({ params }: { params: PageProps<"/guides/[slug]">["params"] }) {
  await connection();
  const g = await getGuide((await params).slug);
  if (!g) notFound();
  return <GuideView guide={g} />;
}

export default function Page({ params }: PageProps<"/guides/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-5 py-10 text-muted">Loading guide…</div>}>
      <Loader params={params} />
    </Suspense>
  );
}
