import { promises as fs } from "node:fs";
import path from "node:path";
import { Guide } from "./schema";

/**
 * Curated guides live in data/guides (committed, human-reviewed).
 * Generated guides go to Upstash Redis when UPSTASH_REDIS_REST_URL/TOKEN are set (production),
 * otherwise to data/generated on disk (local dev) or /tmp on read-only hosts.
 */
const CURATED_DIR = path.join(process.cwd(), "data", "guides");
const LOCAL_GENERATED_DIR = path.join(process.cwd(), "data", "generated");
const TMP_GENERATED_DIR = path.join("/tmp", "greenlight-generated");

const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(redisUrl!, {
    method: "POST",
    headers: { authorization: `Bearer ${redisToken}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`redis ${cmd[0]} failed: ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

async function readDir(dir: string): Promise<Guide[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const out: Guide[] = [];
  for (const f of files) {
    const parsed = Guide.safeParse(JSON.parse(await fs.readFile(path.join(dir, f), "utf8")));
    if (parsed.success) out.push(parsed.data);
    else console.warn(`skipping invalid guide ${f}`);
  }
  return out;
}

export async function listCurated(): Promise<Guide[]> {
  const guides = await readDir(CURATED_DIR);
  return guides.sort((a, b) => a.app.name.localeCompare(b.app.name));
}

export async function listGenerated(limit = 30): Promise<Guide[]> {
  if (redisUrl && redisToken) {
    const slugs = (await redis(["LRANGE", "generated:recent", 0, limit - 1])) as string[];
    const guides = await Promise.all(slugs.map((s) => getGenerated(s)));
    return guides.filter((g): g is Guide => !!g);
  }
  const guides = [...(await readDir(LOCAL_GENERATED_DIR)), ...(await readDir(TMP_GENERATED_DIR))];
  return guides.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

async function getGenerated(slug: string): Promise<Guide | null> {
  if (redisUrl && redisToken) {
    const raw = (await redis(["GET", `guide:${slug}`])) as string | null;
    return raw ? Guide.parse(JSON.parse(raw)) : null;
  }
  for (const dir of [LOCAL_GENERATED_DIR, TMP_GENERATED_DIR]) {
    try {
      return Guide.parse(JSON.parse(await fs.readFile(path.join(dir, `${slug}.json`), "utf8")));
    } catch {}
  }
  return null;
}

export async function getGuide(slug: string): Promise<Guide | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  try {
    return Guide.parse(JSON.parse(await fs.readFile(path.join(CURATED_DIR, `${slug}.json`), "utf8")));
  } catch {}
  return getGenerated(slug);
}

export async function saveGenerated(guide: Guide): Promise<void> {
  const json = JSON.stringify(guide, null, 2);
  if (redisUrl && redisToken) {
    await redis(["SET", `guide:${guide.slug}`, json]);
    await redis(["LREM", "generated:recent", 0, guide.slug]);
    await redis(["LPUSH", "generated:recent", guide.slug]);
    await redis(["LTRIM", "generated:recent", 0, 199]);
    return;
  }
  for (const dir of [LOCAL_GENERATED_DIR, TMP_GENERATED_DIR]) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, `${guide.slug}.json`), json);
      return;
    } catch {}
  }
  throw new Error("no writable store for generated guides");
}

/** Local dev only: keep the research memo next to the guide so the write-up can be re-run on it (scripts/test-structure.ts). */
export async function saveMemo(slug: string, memo: string): Promise<void> {
  if (redisUrl && redisToken) return;
  try {
    const dir = path.join(LOCAL_GENERATED_DIR, "memos");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, `${slug}.txt`), memo);
  } catch {}
}
