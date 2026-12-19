// Vercel Function adapter for the replay core, for any project that is not Next.js: Vite, Create React App, Vue, Svelte,
// Astro static, Flutter web, plain HTML. Copy to api/demo.ts at the Vercel project's root, with replay-core.ts and
// demo-guard.ts in demo-server/ (outside api/, so Vercel builds one function, not three). Then merge vercel-json-snippet.json
// into vercel.json: a rewrite sends /demo-api/* here, and includeFiles ships the recordings with the function.
//
// If the project's package.json has "type": "module" and the build cannot find the import, change it to
// "../demo-server/replay-core.js" (TypeScript resolves .js to the .ts file under NodeNext).

import { MOUNT, handleReplay } from "../demo-server/replay-core.js";

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // The rewrite passes the original path in __path; a direct call to /demo-api/... is handled too.
    const viaRewrite = url.searchParams.get("__path");
    const pathname =
      viaRewrite !== null
        ? "/" + viaRewrite.replace(/^\/+/, "")
        : url.pathname.startsWith(MOUNT)
          ? url.pathname.slice(MOUNT.length) || "/"
          : url.pathname.replace(/^\/api\/demo/, "") || "/";
    // Vercel also appends the rewrite's route parameter (path=...) to the query: neither is part of a recorded key.
    return handleReplay(request, pathname, ["__path", "path"]);
  },
};
