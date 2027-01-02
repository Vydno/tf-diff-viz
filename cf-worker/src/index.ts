/**
 * tf-diff-viz runs: a read-only view over the reports the action uploads to
 * R2. GET and HEAD only; the bucket is read with get, head and list.
 *
 *   /                                   recent runs, newest first
 *   /pr, /workspace                     lists of pull requests and workspaces
 *   /pr/<n>, /manual                    the runs of one scope (?sha= one commit)
 *   /workspace/<slug>                   one workspace's history
 *   /workspace/<slug>/latest            redirects to the newest report it still has
 *   /view/<scope>/<sha>/<run>/<slug>    a run's report, framed, with navigation
 *   /runs/<scope>/<sha>/<run>/<slug>/   the stored report (and run.json), as is
 *
 * With BASE_PATH set, all of these are under that prefix and nothing is outside it.
 */
import { accessConfig, checkAccess, type AccessKeys, type Fetcher } from "./access";
import type { Env } from "./env";
import { DATA_CSP, headers, htmlResponse, sandboxMode, textResponse, withoutBody, type SandboxMode } from "./http";
import { parseHomeCursor } from "./home-cursor";
import { isSha, isSlug, parseRawPath, parseViewPath, prScope, runKey } from "./layout";
import { forgeOrigin } from "./meta";
import { serveRaw } from "./raw";
import { hostLink, Site } from "./site";
import { MetaCache, Store } from "./store";
import { STYLESHEET, STYLESHEET_PATH } from "./style";
import { homePage, messagePage, namesPage, otherAttemptPage, scopePage, viewPage, workspacePage } from "./views";

export interface HandlerDeps {
  fetch: Fetcher;
  now: () => number;
  cache: MetaCache;
  keyCaches?: Map<string, AccessKeys>;
}

const PAGE_NUMBER = /^[1-9][0-9]{0,4}$/;
/** R2 cursors are opaque; accept printable ASCII of sane length and let R2 judge the rest. */
const CURSOR = /^[\x21-\x7e]{1,1024}$/;

function notFound(site: Site): Response {
  return htmlResponse(messagePage(site, "Not found", "There is nothing at this address."), 404);
}

function badRequest(site: Site, message: string): Response {
  return htmlResponse(messagePage(site, "Bad request", message), 400);
}

async function route(request: Request, env: Env, deps: HandlerDeps, mode: SandboxMode, forge: string, site: Site): Promise<Response> {
  const url = new URL(request.url);
  if (site.isBare(url.pathname)) return textResponse("Moved", 308, { Location: site.home() + url.search });
  const path = site.pathOf(url.pathname);
  if (path === undefined) return notFound(site);
  const query = url.searchParams;
  const now = deps.now();
  const store = new Store(env.BUCKET, deps.cache, now, forge);

  if (path === STYLESHEET_PATH) {
    return new Response(STYLESHEET, {
      headers: headers({
        "Content-Type": "text/css; charset=utf-8",
        "Content-Security-Policy": DATA_CSP,
        "Cache-Control": "private, max-age=31536000, immutable",
      }),
    });
  }

  if (path.startsWith("/runs/")) {
    const raw = parseRawPath(path);
    return raw ? serveRaw(request.method, raw, env.BUCKET, mode) : textResponse("Not found", 404);
  }

  if (path === "/") {
    const afterParam = query.get("after");
    const after = afterParam === null ? undefined : parseHomeCursor(afterParam);
    if (afterParam !== null && !after) return badRequest(site, "This page link is not valid.");
    return htmlResponse(homePage(site, await store.home(after), now, after !== undefined));
  }

  if (path === "/pr" || path === "/pr/") {
    const scopes = await store.scopes();
    return htmlResponse(namesPage(site, "prs", scopes.names, scopes.complete));
  }

  if (path === "/workspace" || path === "/workspace/") {
    const slugs = await store.workspaceSlugs();
    return htmlResponse(namesPage(site, "workspaces", slugs.names, slugs.complete));
  }

  const scopeMatch = /^\/pr\/([^/]+)\/?$/.exec(path);
  if (scopeMatch || path === "/manual" || path === "/manual/") {
    const scope = scopeMatch ? prScope(scopeMatch[1]!) : "manual";
    if (!scope) return notFound(site);
    const sha = query.get("sha") ?? undefined;
    const pageParam = query.get("page") ?? "1";
    if ((sha !== undefined && !isSha(sha)) || !PAGE_NUMBER.test(pageParam)) return badRequest(site, "This page link is not valid.");
    const pageNumber = Number(pageParam);
    return htmlResponse(scopePage(site, scope, sha, pageNumber, await store.scope(scope, sha, pageNumber), now));
  }

  const workspaceMatch = /^\/workspace\/([^/]+)\/?$/.exec(path);
  if (workspaceMatch) {
    const slug = workspaceMatch[1]!;
    if (!isSlug(slug)) return notFound(site);
    const cursor = query.get("cursor") ?? undefined;
    if (cursor !== undefined && !CURSOR.test(cursor)) return badRequest(site, "This page link is not valid.");
    let data;
    try {
      data = await store.workspace(slug, cursor);
    } catch (err) {
      // An R2 cursor from an old or edited link is refused by R2 itself.
      if (cursor !== undefined) return badRequest(site, "This page link is not valid any more. Start again from the newest runs.");
      throw err;
    }
    return htmlResponse(workspacePage(site, slug, data, now, cursor !== undefined));
  }

  const latestMatch = /^\/workspace\/([^/]+)\/latest\/?$/.exec(path);
  if (latestMatch) {
    const slug = latestMatch[1]!;
    const newest = isSlug(slug) ? await store.latest(slug) : undefined;
    return newest ? textResponse("Found", 302, { Location: site.view(newest) }) : notFound(site);
  }

  const ref = parseViewPath(path);
  if (ref) {
    const [meta, hasReport, siblings, neighbours, attempts] = await Promise.all([
      store.readMeta(runKey(ref, "run.json"), ref),
      store.exists(runKey(ref, "index.html")),
      store.siblings(ref),
      store.neighbours(ref.slug, ref.run),
      store.otherAttempts(ref),
    ]);
    if (!hasReport && meta.status === "missing") {
      const same = attempts.legs.filter((leg) => leg.slug === ref.slug);
      return same.length > 0 ? htmlResponse(otherAttemptPage(site, ref, { legs: same, complete: attempts.complete }), 404) : notFound(site);
    }
    return htmlResponse(viewPage(site, { ref, meta, hasReport, siblings, neighbours, attempts }, now, mode));
  }

  return notFound(site);
}

export function createHandler(overrides: Partial<HandlerDeps> = {}) {
  const deps: HandlerDeps = {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    cache: new MetaCache(),
    ...overrides,
  };

  let saidUnchecked = false;

  return async function handle(request: Request, env: Env): Promise<Response> {
    const method = request.method;
    if (method !== "GET" && method !== "HEAD") {
      return textResponse("Method not allowed: this site is read-only.", 405, { Allow: "GET, HEAD" });
    }

    const config = accessConfig(env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD, env.ACCESS_IN_FRONT_IS_ONLY_CHECK);
    if (config.kind === "off" && !saidUnchecked) {
      // Once per isolate, on its first request: variables arrive with a request.
      saidUnchecked = true;
      console.warn("ACCESS_IN_FRONT_IS_ONLY_CHECK is set: this Worker does not check Access tokens, Cloudflare Access in front of it is the only check");
    }
    const access = await checkAccess(request, config, deps);
    if (!access.ok) {
      // A fixed reason, never the token or its claims.
      console.warn(`access check failed: ${access.reason}`);
      const text = access.status === 403 ? "Forbidden" : access.status === 503 ? "Cannot verify access right now" : access.reason;
      return textResponse(text, access.status);
    }

    const mode = sandboxMode(env.REPORT_SANDBOX);
    if (!mode) return textResponse('REPORT_SANDBOX must be "strict" or "same-origin"', 500);
    const forge = forgeOrigin(env.GITHUB_ORIGIN);
    if (!forge) return textResponse('GITHUB_ORIGIN must be an https origin, such as "https://github.example.com"', 500);
    const host = hostLink(env.HOME_URL, env.HOME_LABEL);
    if (!host) return textResponse('HOME_URL must be empty, an https URL or a path such as "/"', 500);
    const site = Site.at(env.BASE_PATH, host === "none" ? undefined : host);
    if (!site) return textResponse('BASE_PATH must be empty or a path such as "/live", without a trailing slash', 500);

    let response: Response;
    try {
      response = await route(request, env, deps, mode, forge, site);
    } catch (err) {
      console.error(`request failed: ${err instanceof Error ? err.message : String(err)}`.slice(0, 500));
      response = htmlResponse(messagePage(site, "Storage error", "The bucket could not be read. Try again in a moment."), 502);
    }
    return method === "HEAD" ? withoutBody(response) : response;
  };
}

const handle = createHandler();

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
};
