// Live project chat for the hosted demo (Vercel Function, reached via /demo-api/api/chat).
//
// Everything else in the demo is replayed; chat runs live on OpenRouter's FREE models only, so a visitor can
// ask anything about the two sample projects at no cost. Guards:
//   - only ":free" models (and openrouter/free, which falls back to free models only): a paid fallback would be billed
//   - per-visitor limits (per minute, per hour, per day) plus a daily cap for this instance
//   - input size caps, and only the recorded sample projects (their context is the backend's own recorded prompt)
// The key lives in the OPENROUTER_API_KEY environment variable on Vercel; it never reaches the browser.
//
// Limits are counted in this instance's memory: a visitor spread across instances gets somewhat more. That is enough
// for free models (nothing to spend); add Upstash Redis if a paid model is ever used.

import { existsSync, promises as fs } from "node:fs";
import path from "node:path";

import { SAFE_HEADERS, clientKey, readJsonBody } from "../demo-server/demo-guard.js";

const DEMO = ["VITE_DEMO", "DEMO"].some((k) => process.env[k] === "1");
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
const DEFAULT_MODELS =
  "nvidia/nemotron-3-ultra-550b-a55b:free,z-ai/glm-5.3:free,google/gemma-4-31b-it:free," +
  "nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3.5-lightning:free," +
  "google/gemma-4-26b-a4b-it:free,prime-intellect/intellect-4:free,openrouter/free";
const MODELS = (process.env.OPENROUTER_MODELS || DEFAULT_MODELS)
  .split(",")
  .map((m) => m.trim())
  .filter((m) => m.endsWith(":free") || m === "openrouter/free");

export const CHAT_LIMITS = {
  perMinute: 5,
  perHour: 20,
  perDay: 40,
  instancePerDay: 500,
  messageChars: 1000,
  historyTurns: 6,
  historyChars: 1500,
};

const hits = new Map<string, number[]>();
let instanceDay = { day: "", count: 0 };

/** Seconds to wait if this visitor is over a limit, else null (and the request is counted). */
function overLimit(visitor: string, now = Date.now()): { wait: number; window: string } | null {
  const windows: [string, number, number][] = [
    ["minute", 60_000, CHAT_LIMITS.perMinute],
    ["hour", 3_600_000, CHAT_LIMITS.perHour],
    ["day", 86_400_000, CHAT_LIMITS.perDay],
  ];
  const times = (hits.get(visitor) ?? []).filter((t) => now - t < 86_400_000);
  for (const [name, ms, limit] of windows) {
    const inWindow = times.filter((t) => now - t < ms);
    if (inWindow.length >= limit) {
      hits.set(visitor, times);
      return { wait: Math.max(1, Math.ceil((ms - (now - inWindow[0])) / 1000)), window: name };
    }
  }
  times.push(now);
  hits.set(visitor, times);
  if (hits.size > 20_000) for (const [k, v] of hits) if (v.every((t) => now - t >= 86_400_000)) hits.delete(k);
  return null;
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...SAFE_HEADERS, "content-type": "application/json", ...extra } });

let contexts: Map<string, string> | null = null;
/** The backend's own chat prompt for each recorded sample project (GET /api/chat/context/<id>). */
async function loadContexts(): Promise<Map<string, string>> {
  if (contexts) return contexts;
  const index = JSON.parse(await fs.readFile(path.join(DATA, "routes.json"), "utf-8"));
  contexts = new Map();
  for (const [key, entry] of Object.entries<{ file: string }>(index.routes ?? {})) {
    const m = key.match(/^GET \/api\/chat\/context\/([\w-]+)$/);
    if (m) {
      const body = JSON.parse(await fs.readFile(path.join(DATA, entry.file), "utf-8"));
      contexts.set(m[1], String(body.system_prompt ?? ""));
    }
  }
  return contexts;
}

type Turn = { role: string; content: string };

async function askOpenRouter(messages: Turn[], key: string): Promise<{ reply: string; model: string } | null> {
  // One primary model + at most 3 fallbacks per request (OpenRouter's limit), group after group
  for (let i = 0; i < MODELS.length; i += 4) {
    const group = MODELS.slice(i, i + 4);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
          "http-referer": "https://buildora-demo.vercel.app",
          "x-title": "Buildora hosted demo",
        },
        body: JSON.stringify({
          model: group[0],
          ...(group.length > 1 ? { models: group.slice(1) } : {}),
          messages,
          max_tokens: 700,
          temperature: 0.4,
        }),
      });
      if (res.status === 401 || res.status === 403) return null; // bad key: no point trying more groups
      if (!res.ok) continue;
      const data = (await res.json()) as { model?: string; choices?: { message?: { content?: string } }[] };
      const reply = data.choices?.[0]?.message?.content?.trim();
      if (reply) return { reply, model: data.model ?? group[0] };
    } catch {
      // timeout or network: try the next group
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (!DEMO) return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return json({ detail: "Use POST." }, 405);

    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return json({ reply: "The live chat isn't switched on for this demo yet." });

    const visitor = clientKey(request);
    const limited = overLimit(visitor);
    if (limited) {
      const when = limited.wait < 120 ? `${limited.wait} seconds` : `${Math.ceil(limited.wait / 60)} minutes`;
      return json(
        { detail: `You've reached the demo's chat limit for this ${limited.window}. Try again in ${when}.` },
        429,
        { "retry-after": String(limited.wait) },
      );
    }
    const today = new Date().toISOString().slice(0, 10);
    if (instanceDay.day !== today) instanceDay = { day: today, count: 0 };
    if (++instanceDay.count > CHAT_LIMITS.instancePerDay) {
      return json({ detail: "The demo chat is very busy today. Please try again tomorrow." }, 429);
    }

    const read = await readJsonBody(request);
    if (!read.ok) return json({ detail: read.message }, read.status);
    const body = (read.body ?? {}) as { project_id?: string; message?: string; history?: Turn[]; selected_sources?: string[] };
    const message = String(body.message ?? "").trim();
    if (!message) return json({ detail: "Type a question first." }, 400);
    if (message.length > CHAT_LIMITS.messageChars) {
      return json({ detail: `Please keep questions under ${CHAT_LIMITS.messageChars} characters.` }, 400);
    }

    const prompt = (await loadContexts()).get(String(body.project_id ?? ""));
    if (!prompt) return json({ detail: "In the hosted demo, chat works for the two sample projects." }, 404);

    let system =
      prompt +
      "\n\nYou are running in Buildora's public hosted demo, on sample project data." +
      "\nFormat: short sentences or \'-\' bullet points only. Never use tables, headings or code blocks (the chat window cannot render them).";
    const sources = (body.selected_sources ?? []).filter((s) => typeof s === "string").slice(0, 10);
    if (sources.length) system += "\n\nSELECTED SOURCE DOCUMENTS: " + sources.join(", ").slice(0, 800);

    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
      .slice(-CHAT_LIMITS.historyTurns)
      .map((t) => ({ role: t.role, content: t.content.slice(0, CHAT_LIMITS.historyChars) }));

    const answer = await askOpenRouter([{ role: "system", content: system }, ...history, { role: "user", content: message }], key);
    if (!answer) return json({ reply: "All the free AI models are busy right now. Please try again in a minute." });
    return json(answer);
  },
};
