import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Network tools the research agent can call. Both are unauthenticated GETs to public https hosts only.
 *  - probe(): observe a provider directly (OIDC discovery, authorize endpoint with a fake client_id,
 *    console URL redirecting to login). Does not follow redirects, so the redirect itself is the finding.
 *  - readPage(): read a docs page as text plus its links (follows up to 5 redirects, each hop re-checked).
 */
export type ProbeResult = {
  url: string;
  ok: boolean;
  status?: number;
  location?: string | null;
  contentType?: string | null;
  title?: string | null;
  excerpt?: string;
  error?: string;
};

export type PageResult = {
  url: string;
  ok: boolean;
  status?: number;
  title?: string | null;
  text?: string;
  links?: string[];
  error?: string;
};

const UA = "greenlight-oauth-guide-research/0.1";

function isPrivate(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

/** Returns an error string if the URL may not be fetched, else null. */
async function guard(url: URL): Promise<string | null> {
  if (url.protocol !== "https:") return "only https URLs may be fetched";
  if (url.username || url.password) return "credentials in URL not allowed";
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost"))
    return "private host";
  try {
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (addrs.some((a) => isPrivate(a.address))) return "private address";
  } catch {
    return "DNS lookup failed";
  }
  return null;
}

async function readBody(res: Response, limit: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|footer|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export async function probe(rawUrl: string): Promise<ProbeResult> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { url: rawUrl, ok: false, error: "invalid URL" };
  }
  const blocked = await guard(url);
  if (blocked) return { url: rawUrl, ok: false, error: blocked };

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": UA, accept: "text/html,application/json;q=0.9,*/*;q=0.5" },
    });
    const contentType = res.headers.get("content-type");
    const text = await readBody(res, 200_000);
    const title = text.match(/<title[^>]*>([^<]{0,200})<\/title>/i)?.[1]?.trim() ?? null;
    const plain = contentType?.includes("json") ? text : htmlToText(text).replace(/\s+/g, " ");
    return {
      url: url.toString(),
      ok: true,
      status: res.status,
      location: res.headers.get("location"),
      contentType,
      title,
      excerpt: plain.slice(0, 2000),
    };
  } catch (e) {
    return { url: rawUrl, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function readPage(rawUrl: string, maxChars = 14000): Promise<PageResult> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { url: rawUrl, ok: false, error: "invalid URL" };
  }
  try {
    let res: Response | null = null;
    for (let hop = 0; hop < 6; hop++) {
      const blocked = await guard(url);
      if (blocked) return { url: url.toString(), ok: false, error: blocked };
      res = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
        headers: { "user-agent": UA, accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.5" },
      });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) {
        url = new URL(loc, url);
        continue;
      }
      break;
    }
    if (!res) return { url: rawUrl, ok: false, error: "no response" };
    const contentType = res.headers.get("content-type") ?? "";
    if (!/text|json|xml/.test(contentType))
      return { url: url.toString(), ok: false, status: res.status, error: `unsupported content type ${contentType}` };
    const raw = await readBody(res, 1_500_000);
    const title = raw.match(/<title[^>]*>([^<]{0,200})<\/title>/i)?.[1]?.trim() ?? null;
    const links = new Set<string>();
    for (const m of raw.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)) {
      try {
        const u = new URL(m[1], url);
        if (u.protocol === "https:" && !/\.(png|jpe?g|svg|gif|css|js|ico|woff2?)$/i.test(u.pathname)) links.add(u.toString());
      } catch {}
      if (links.size >= 120) break;
    }
    const text = /html/.test(contentType) ? htmlToText(raw) : raw;
    // keep developer-relevant links first
    const ranked = [...links].sort((a, b) => score(b) - score(a)).slice(0, 60);
    return { url: url.toString(), ok: true, status: res.status, title, text: text.slice(0, maxChars), links: ranked };
  } catch (e) {
    return { url: url.toString(), ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function score(u: string): number {
  const s = u.toLowerCase();
  let n = 0;
  for (const k of ["oauth", "auth", "developer", "api", "docs", "app", "review", "verif", "scope", "marketplace", "partner", "publish", "policy", "terms"])
    if (s.includes(k)) n++;
  return n;
}
