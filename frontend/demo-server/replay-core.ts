// The hosted demo's backend: it replays responses recorded from the real backend by scripts/record.py into demo-data/.
// No model is called and nothing a visitor does is stored. Built with the app's API base pointed at /demo-api, the frontend
// talks to this exactly as it talks to the real API.
//
// Generalised from Synapse FYP2 (web/app/demo-api/[...path]/route.ts). Wire it up with next-route.ts (Next.js) or
// vercel-function.ts (Vite, CRA, Flutter web, any static build). Keys must match record.py's key_of(): keep the two in step.
//
//   GET            served as recorded; anything not recorded gets a 404 that says so.
//   POST/PUT/...   the exact body first; else, for routes named in _meta.match, the closest recorded question (word overlap);
//                  else a write the demo cannot make, refused with a reason. Streams are replayed with their recorded pacing,
//                  compressed so a long answer still finishes in a few seconds.

import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

import { LIMITS, SAFE_HEADERS, clientKey, rateLimited, readJsonBody } from "./demo-guard.js";

type Entry = { status: number; type: string; file: string; stream?: boolean; binary?: boolean; match?: string | null };
type Rewrite = string | { from: string; to: string };
type Meta = {
  rewriteOrigins?: Rewrite[];
  match?: Record<string, string>;
  messages?: { readonly?: string; notRecorded?: string; repo?: string };
  notRecordedFrame?: string;
  matchThreshold?: number;
  pace?: number;
};
type Index = { _meta: Meta; routes: Record<string, Entry> };
type Chunk = { t: number; data: string };

/** On only in a demo build: the flag the frontend is built with, read on the server. */
export const DEMO_ENABLED = ["NEXT_PUBLIC_DEMO", "VITE_DEMO", "PUBLIC_DEMO", "DEMO"].some((k) => process.env[k] === "1");
/** Where the replayed API is mounted; URLs in recordings are rewritten to <origin><MOUNT>. */
export const MOUNT = process.env.DEMO_MOUNT ?? "/demo-api";
/** Where the recordings are: the function's working directory is the app folder for a CLI deploy, but the repo
 *  root for a Git deploy with rootDirectory=frontend (files then sit under frontend/). */
function findDataDir(): string {
  const candidates = [
    process.env.DEMO_DATA_DIR,
    path.join(process.cwd(), "demo-data"),
    path.join(process.cwd(), "frontend", "demo-data"),
  ].filter((p): p is string => !!p);
  return candidates.find((p) => existsSync(path.join(p, "routes.json"))) ?? candidates[candidates.length - 1];
}
const DATA = findDataDir();

const VOLATILE = new Set([
  "id", "ids", "timestamp", "createdAt", "created_at", "updatedAt", "requestId", "request_id", "sessionId", "session_id",
  "nonce", "trace_id", "traceId", "messageId", "message_id", "clientId", "client_id", "seed",
]);

let indexCache: Index | null = null;
async function loadIndex(): Promise<Index> {
  if (!indexCache) {
    const parsed = JSON.parse(await fs.readFile(path.join(DATA, "routes.json"), "utf-8")) as Partial<Index>;
    indexCache = { _meta: parsed._meta ?? {}, routes: parsed.routes ?? {} };
  }
  return indexCache;
}

// ── keys (same rules as record.py) ───────────────────────────────────────────

function stripVolatile(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stripVolatile);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (!VOLATILE.has(k)) out[k] = stripVolatile(x);
    return out;
  }
  return v;
}

/** JSON with sorted keys and no spaces: Python's json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=False). */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const keys = Object.keys(v).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

export function keyOf(method: string, pathname: string, search: URLSearchParams, body?: unknown): string {
  const pairs = [...search.entries()].sort(([a, x], [b, y]) => (a === b ? (x < y ? -1 : x > y ? 1 : 0) : a < b ? -1 : 1));
  const q = pairs.map(([k, v]) => `${k}=${v}`).join("&");
  let key = `${method.toUpperCase()} ${pathname}${q ? `?${q}` : ""}`;
  if (body !== undefined) key += "#" + createHash("sha1").update(canonical(stripVolatile(body)), "utf8").digest("hex").slice(0, 12);
  return key;
}

// ── fuzzy matching of free text (a typed question) ───────────────────────────

const STOP = new Set(
  "a an the of on in for to and or is are was were be what which how why who does do did can could would should it its this that these those me my i you your with by from about as at into their there please tell".split(" "),
);
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w && !STOP.has(w)));

function similarity(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  if (x.size === 0 || y.size === 0) return 0;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / (x.size + y.size - both);
}

function pick(body: unknown, dotted: string): string | null {
  let cur: unknown = body;
  for (const part of dotted.split(".")) {
    if (Array.isArray(cur) && /^-?\d+$/.test(part)) {
      const i = Number(part);
      cur = cur[i < 0 ? cur.length + i : i];
    } else if (cur && typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  if (Array.isArray(cur)) cur = cur.map((p) => (p && typeof p === "object" ? String((p as { text?: unknown }).text ?? "") : String(p))).join(" ");
  return typeof cur === "string" ? cur : null;
}

// ── responses ────────────────────────────────────────────────────────────────

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...SAFE_HEADERS, "content-type": "application/json", ...extra } });

/** Both `error` and `message`, so most frontends' error handling shows the words. */
const refusal = (message: string, status: number, code: string) => json({ error: message, message, code, detail: message }, status);

function messages(meta: Meta) {
  const repo = meta.messages?.repo ? ` The source code is at ${meta.messages.repo}.` : "";
  return {
    readonly:
      meta.messages?.readonly ??
      `This is the hosted demo: it replays answers recorded from the real system, so it cannot save or change anything.${repo}`,
    notRecorded:
      meta.messages?.notRecorded ??
      `This hosted demo replays answers recorded from the real system, and that one was not recorded. Try one of the suggested examples.${repo}`,
  };
}

function rewrite(text: string, meta: Meta, origin: string): string {
  for (const r of meta.rewriteOrigins ?? []) {
    const from = typeof r === "string" ? r : r.from;
    const to = (typeof r === "string" ? "{origin}" + MOUNT : r.to).replace("{origin}", origin);
    text = text.split(from).join(to);
  }
  return text;
}

async function serve(entry: Entry, meta: Meta, origin: string): Promise<Response> {
  const headers = { ...SAFE_HEADERS, "content-type": entry.type };
  const file = path.join(DATA, entry.file);
  if (entry.binary) return new Response(new Uint8Array(await fs.readFile(file)), { status: entry.status, headers });
  if (!entry.stream) return new Response(rewrite(await fs.readFile(file, "utf-8"), meta, origin), { status: entry.status, headers });

  const { chunks } = JSON.parse(await fs.readFile(file, "utf-8")) as { chunks: Chunk[] };
  const pace = meta.pace ?? 0.25;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let last = 0;
      for (const c of chunks) {
        const wait = Math.min(Math.max(0, c.t - last) * pace, 900);
        last = c.t;
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        controller.enqueue(encoder.encode(rewrite(c.data, meta, origin)));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: entry.status,
    headers: { ...headers, "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" },
  });
}

function notRecorded(meta: Meta, streaming: boolean): Response {
  const message = messages(meta).notRecorded;
  if (streaming && meta.notRecordedFrame) {
    const frame = meta.notRecordedFrame.replace("{{message}}", JSON.stringify(message));
    return new Response(frame, { status: 200, headers: { ...SAFE_HEADERS, "content-type": "text/event-stream" } });
  }
  return refusal(message, 404, "not_recorded");
}

/** A clean API path: starts with "/", no "..", no control characters, not too long. Null when it is not. */
function cleanPath(p: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(p);
  } catch {
    return null;
  }
  // eslint-disable-next-line no-control-regex
  if (decoded.length > LIMITS.pathChars || /[\u0000-\u001f\\]/.test(decoded) || decoded.split("/").includes("..")) return null;
  return "/" + decoded.replace(/^\/+/, "");
}

/**
 * Answer one request to the replayed API. `apiPath` is the path after the mount ("/api/chat" for "/demo-api/api/chat").
 * `dropParams` are query parameters added by a rewrite (vercel-function.ts adds __path) that are not part of the key.
 */
export async function handleReplay(request: Request, apiPath: string, dropParams: string[] = []): Promise<Response> {
  if (!DEMO_ENABLED) return new Response("Not found", { status: 404 });
  const method = request.method.toUpperCase();
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: SAFE_HEADERS });
  const isRead = method === "GET" || method === "HEAD";
  const wait = rateLimited(clientKey(request), isRead ? "read" : "replay");
  if (wait) return refusal(`Too many requests from this browser. Try again in ${wait} seconds.`, 429, "rate_limited");

  const pathname = cleanPath(apiPath);
  if (!pathname) return refusal("That request is not part of the hosted demo.", 400, "bad_request");
  const url = new URL(request.url);
  const search = new URLSearchParams(url.searchParams);
  for (const p of dropParams) search.delete(p);
  if ([...search.keys()].length > 30) return refusal("That request is not part of the hosted demo.", 400, "bad_request");

  const { _meta: meta, routes } = await loadIndex();
  const origin = url.origin;

  if (isRead && pathname === "/__demo/questions") return json({ questions: await recordedQuestions() });
  if (isRead) {
    const hit = routes[keyOf("GET", pathname, search)];
    return hit ? serve(hit, meta, origin) : refusal(messages(meta).notRecorded, 404, "not_recorded");
  }

  const prefix = `${method} ${pathname}`;
  const recordedHere = Object.entries(routes).filter(([k]) => k === prefix || k.startsWith(prefix + "#") || k.startsWith(prefix + "?"));
  if (recordedHere.length === 0) return refusal(messages(meta).readonly, 400, "read_only_demo");

  // A POST with no body (a "start" or "reset" button) is keyed without a body hash, as record.py does.
  const hasBody = (request.headers.get("content-type") ?? "") !== "" || Number(request.headers.get("content-length") ?? "0") > 0;
  let body: unknown = undefined;
  if (hasBody) {
    const read = await readJsonBody(request);
    if (!read.ok) return refusal(read.status === 415 ? messages(meta).readonly : read.message, read.status, "bad_request");
    body = read.body ?? undefined;
  }
  const exact = routes[keyOf(method, pathname, search, body)];
  if (exact) return serve(exact, meta, origin);

  const field = meta.match?.[prefix];
  const streaming = recordedHere.some(([, e]) => e.stream);
  if (!field) return notRecorded(meta, streaming);
  const asked = pick(body, field);
  if (!asked) return refusal(`Send a question in "${field}".`, 422, "validation_failed");
  let best: Entry | null = null;
  let score = 0;
  for (const [, e] of recordedHere) {
    if (!e.match) continue;
    const s = norm(e.match) === norm(asked) ? 1 : similarity(asked, e.match);
    if (s > score) [best, score] = [e, s];
  }
  return best && score >= (meta.matchThreshold ?? 0.6) ? serve(best, meta, origin) : notRecorded(meta, streaming);
}

/** The questions with recorded answers, for a "Try one of these" list in the UI (served at <MOUNT>/__demo/questions). */
export async function recordedQuestions(): Promise<string[]> {
  const { routes } = await loadIndex();
  return [...new Set(Object.values(routes).map((e) => e.match).filter((m): m is string => !!m))];
}

export const resetIndexForTests = () => {
  indexCache = null;
};
