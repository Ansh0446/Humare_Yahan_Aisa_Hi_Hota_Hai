import "./lib/error-capture";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = { fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response };
let serverEntryPromise: Promise<ServerEntry> | undefined;
async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then((m) => (m.default ?? m) as ServerEntry);
  }
  return serverEntryPromise;
}
const errorResponse = () => new Response(renderErrorPage(), { status: 500, headers: { "content-type": "text/html; charset=utf-8" } });

async function normalize(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  if (!(response.headers.get("content-type") ?? "").includes("application/json")) return response;
  const body = await response.clone().text();
  try {
    const p = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    if (p.unhandled === true && p.message === "HTTPError") {
      console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
      return errorResponse();
    }
  } catch {
    /* not json */
  }
  return response;
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      return await normalize(await handler.fetch(request, env, ctx));
    } catch (error) {
      console.error(error);
      return errorResponse();
    }
  },
};
