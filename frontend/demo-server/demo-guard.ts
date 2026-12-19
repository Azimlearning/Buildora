// Guards for the hosted demo's public replay route (from Synapse FYP2's web/lib/demoGuard.ts). No model is called there, so
// nothing can be spent, but the route is public: it limits how often one visitor can call it, refuses oversized or malformed
// input and cleans the text it accepts.
//
// The rate limit is a sliding window in this instance's memory. On Vercel each instance keeps its own window, so a visitor
// spread across instances gets more than the stated limit; it stops one tab or script hammering one instance, which is all a
// replay route needs. Use a shared store (Upstash Redis from the Vercel Marketplace) if a real model is ever put behind it.

export const LIMITS = {
  /** Requests that replay a POST (a chat turn, a generation), per visitor per minute. */
  replay: 20,
  /** Every other request, per visitor per minute. */
  read: 240,
  windowMs: 60_000,
  /** Largest JSON body accepted, in bytes. */
  bodyBytes: 65_536,
  /** Longest path, in characters. */
  pathChars: 512,
};

const hits = new Map<string, number[]>();

/** The visitor's address as Vercel reports it (the first hop of x-forwarded-for), or "local". */
export function clientKey(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  const first = fwd?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "local";
}

/** Count one request for `key` in `bucket`; returns the seconds to wait when over the limit, else null. */
export function rateLimited(key: string, bucket: "replay" | "read", now = Date.now()): number | null {
  const limit = LIMITS[bucket];
  const id = `${bucket}:${key}`;
  const recent = (hits.get(id) ?? []).filter((t) => now - t < LIMITS.windowMs);
  if (recent.length >= limit) {
    hits.set(id, recent);
    return Math.max(1, Math.ceil((LIMITS.windowMs - (now - (recent[0] ?? now))) / 1000));
  }
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 10_000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= LIMITS.windowMs)) hits.delete(k);
  }
  return null;
}

export const resetRateLimitsForTests = () => hits.clear();

export type JsonResult = { ok: true; body: unknown } | { ok: false; status: number; message: string };

/** Read a JSON body: the content type must be JSON and the body no larger than LIMITS.bodyBytes. */
export async function readJsonBody(request: Request): Promise<JsonResult> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("json")) return { ok: false, status: 415, message: "Send the request as JSON." };
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > LIMITS.bodyBytes) return { ok: false, status: 413, message: "The request is too large." };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > LIMITS.bodyBytes) return { ok: false, status: 413, message: "The request is too large." };
  try {
    return { ok: true, body: text ? JSON.parse(text) : null };
  } catch {
    return { ok: false, status: 400, message: "The request is not valid JSON." };
  }
}

/** Headers every replay response carries. */
export const SAFE_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "cache-control": "no-store",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-demo-replay": "1",
};
