import { beforeEach, describe, expect, it, vi } from "vitest";
import readme from "../README.md?raw";
import type { Env } from "../src/env";
import { createHandler } from "../src/index";
import { LIMITS } from "../src/limits";
import { MetaCache } from "../src/store";
import { STYLESHEET_PATH } from "../src/style";
import { addRun, at, FakeBucket, inv, runJson, SHA_A, SHA_B, SHA_C, type RunSpec } from "./fake-bucket";

const ORIGIN = "https://plans.example.com";
const NOW = Date.parse("2026-12-01T12:00:00.000Z");

let bucket: FakeBucket;
let env: Env;
let handle: ReturnType<typeof createHandler>;
let now: number;

function fresh(): void {
  bucket = new FakeBucket();
  // The access check has tests of its own, in handler-access.test.ts.
  env = { BUCKET: bucket, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" };
  vi.spyOn(console, "warn").mockImplementation(() => {});
  now = NOW;
  handle = createHandler({ now: () => now, cache: new MetaCache(), fetch: async () => new Response("", { status: 500 }) });
}

async function get(path: string, init: RequestInit = {}): Promise<{ res: Response; body: string }> {
  const res = await handle(new Request(`${ORIGIN}${path}`, init), env);
  return { res, body: await res.text() };
}

/** The visible text of a page: tags dropped, entities decoded. */
function text(body: string): string {
  return body
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

function hrefs(body: string): string[] {
  return [...body.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => m[1]!.replace(/&amp;/g, "&"));
}

/**
 * A small history: PR 12 with two commits and two runs over two workspaces,
 * PR 7, and a manual run.
 */
function seed(): void {
  addRun(bucket, { scope: "pr-7", sha: SHA_C, run: "100-1", slug: "prod", createdAt: at(0) });
  addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug: "prod", createdAt: at(10) });
  addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug: "staging", createdAt: at(10) });
  addRun(bucket, {
    scope: "pr-12",
    sha: SHA_B,
    run: "300-1",
    slug: "prod",
    createdAt: at(20),
    counts: { create: 0, update: 0, delete: 1, replace: 2, total: 3 },
    sensitive: true,
  });
  addRun(bucket, { scope: "pr-12", sha: SHA_B, run: "300-1", slug: "staging", createdAt: at(20), counts: { create: 0, update: 0, delete: 0, replace: 0, total: 0 } });
  addRun(bucket, { scope: "manual", sha: SHA_C, run: "400-1", slug: "prod", createdAt: at(30) });
}

beforeEach(fresh);

describe("methods", () => {
  it.each(["POST", "PUT", "DELETE", "PATCH", "OPTIONS"])("refuses %s", async (method) => {
    seed();
    bucket.resetCalls();
    const { res } = await get("/", { method });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, HEAD");
    expect(bucket.total).toBe(0);
  });

  it("answers HEAD without a body", async () => {
    seed();
    const { res, body } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`, { method: "HEAD" });
    expect(res.status).toBe(200);
    expect(body).toBe("");
    expect(bucket.calls.get).toBe(0);
    expect(bucket.calls.head).toBe(1);
  });
});

describe("home", () => {
  it("lists runs newest first, grouped by run", async () => {
    seed();
    const { res, body } = await get("/");
    expect(res.status).toBe(200);
    const t = text(body);
    const order = ["Manual", "PR #12", "PR #12", "PR #7"].map((label, i, all) => {
      const from = all.slice(0, i).reduce((pos, l) => t.indexOf(l, pos) + l.length, 0);
      return t.indexOf(label, from);
    });
    expect(order.every((pos, i) => pos >= 0 && (i === 0 || pos > order[i - 1]!))).toBe(true);
    expect(body.match(/<section class="run"/g)).toHaveLength(4);
    expect(t).toContain("infra/staging");
    expect(t).toContain("destructive");
    expect(t).toContain("unmasked");
    expect(t).toContain("No changes");
    expect(t).toContain("1 h ago");
    expect(hrefs(body)).toContain(`/view/pr-12/${SHA_B}/300-1/prod`);
    expect(hrefs(body)).toContain(`/pr/12?sha=${SHA_B}`);
  });

  it("says so when the bucket is empty", async () => {
    const { res, body } = await get("/");
    expect(res.status).toBe(200);
    expect(text(body)).toContain("No runs yet");
  });

  it("pages through every entry exactly once, ties included", async () => {
    // 45 workspaces of one run share a timestamp, 30 more runs around them.
    for (let i = 0; i < 45; i++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "900-1", slug: `ws-${String(i).padStart(2, "0")}`, createdAt: at(50) });
    for (let i = 0; i < 30; i++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${800 + i}-1`, slug: `ws-${String(i % 7).padStart(2, "0")}`, createdAt: at(i * 3) });
    const seen: string[] = [];
    let path = "/";
    for (let pages = 0; pages < 10; pages++) {
      const { body } = await get(path);
      for (const h of hrefs(body)) if (h.startsWith("/view/")) seen.push(h);
      const next = hrefs(body).find((h) => h.startsWith("/?after="));
      if (!next) break;
      path = next;
    }
    expect(seen).toHaveLength(75);
    expect(new Set(seen).size).toBe(75);
  });

  /** Follow "Older" from the first page: the run cards of each page, as `run: slugs`. */
  async function homePages(): Promise<string[][]> {
    const pages: string[][] = [];
    let path: string | undefined = "/";
    while (path) {
      expect(pages.length).toBeLessThan(50);
      const { res, body }: { res: Response; body: string } = await get(path);
      expect(res.status).toBe(200);
      pages.push(
        body
          .split('<section class="run"')
          .slice(1)
          .map((card) => {
            const views = hrefs(card).filter((h) => h.startsWith("/view/")).map((h) => h.split("/"));
            return `${views[0]![4]}: ${views.map((v) => v[5]).sort().join(" ")}`;
          }),
      );
      path = hrefs(body).find((h) => h.startsWith("/?after="));
    }
    return pages;
  }

  it("keeps a run whole when its jobs finished at different times", async () => {
    // Every run plans "a" at once and "z" 100 minutes later, with 33 other runs between.
    for (let i = 0; i < 90; i++) {
      addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${1000 + i}-1`, slug: "a", createdAt: at(i * 3) });
      addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${1000 + i}-1`, slug: "z", createdAt: at(i * 3 + 100) });
    }
    for (const shortPages of [undefined, 7]) {
      bucket.shortPages = shortPages;
      const pages = await homePages();
      expect(pages.length).toBeGreaterThan(2);
      expect(pages.flat()).toEqual(Array.from({ length: 90 }, (_, i) => `${1089 - i}-1: a z`));
    }
  });

  it("shows a run once when one job came long after the others", async () => {
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "a", createdAt: at(0) });
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "b", createdAt: at(10_000) });
    for (let i = 0; i < 100; i++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${100 + i}-1`, slug: "a", createdAt: at(1 + i) });
    const pages = await homePages();
    expect(pages.flat()).toHaveLength(101);
    expect(new Set(pages.flat()).size).toBe(101);
    expect(pages[0]![0]).toBe("1-1: a b");
  });

  it("does not lose a run whose newest index entry is missing", async () => {
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "a", createdAt: at(0) });
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "b", createdAt: at(10_000), noIndex: true });
    for (let i = 0; i < 100; i++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${100 + i}-1`, slug: i % 2 ? "a" : "b", createdAt: at(1 + i) });
    const all = (await homePages()).flat();
    expect(all).toHaveLength(101);
    expect(all.at(-1)).toBe("1-1: a b");
  });

  it("orders runs with the same time, and pages between them", async () => {
    for (let i = 0; i < 60; i++) for (const slug of ["a", "b"]) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + i}-1`, slug: `${slug}-${i % 5}`, createdAt: at(0) });
    const all = (await homePages()).flat();
    expect(all).toHaveLength(60);
    expect(new Set(all).size).toBe(60);
  });

  it("lists a run larger than a page once, with links to all of it", async () => {
    for (let i = 0; i < 130; i++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: `ws-${String(i).padStart(3, "0")}`, createdAt: at(i) });
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "4-1", slug: "ws-000", createdAt: at(-5) });
    const all = (await homePages()).flat();
    expect(all).toHaveLength(2);
    expect(all[0]!.split(" ")).toHaveLength(131);
  });

  it("refuses a malformed page link", async () => {
    for (const after of ["x", "9999~1-1", `${inv(at(0))}~1-1~a`, `${inv(at(0))}~../x`, `${inv(at(0))}~1`]) {
      const { res } = await get(`/?after=${encodeURIComponent(after)}`);
      expect(res.status).toBe(400);
    }
  });
});

describe("pull requests and scopes", () => {
  it("lists pull requests, newest number first", async () => {
    seed();
    const { body } = await get("/pr");
    const links = hrefs(body).filter((h) => /^\/pr\/\d+$/.test(h));
    expect(links).toEqual(["/pr/12", "/pr/7"]);
    expect(hrefs(body)).toContain("/manual");
  });

  it("shows a pull request's runs and commits", async () => {
    seed();
    const { res, body } = await get("/pr/12");
    expect(res.status).toBe(200);
    const t = text(body);
    expect(t).toContain("Pull request #12");
    expect(t).toMatch(/0123456 1 run 2 workspace reports/);
    expect(body.indexOf("300-1")).toBeLessThan(body.indexOf("200-1"));
    expect(hrefs(body)).toContain("https://github.com/acme/infra/pull/12");
    expect(hrefs(body)).toContain(`/view/pr-12/${SHA_A}/200-1/staging`);
    expect(t).not.toContain("PR #7");
  });

  it("narrows to one commit", async () => {
    seed();
    const { body } = await get(`/pr/12?sha=${SHA_A}`);
    expect(hrefs(body)).toContain(`/view/pr-12/${SHA_A}/200-1/prod`);
    expect(hrefs(body)).not.toContain(`/view/pr-12/${SHA_B}/300-1/prod`);
    expect(hrefs(body)).toContain(`https://github.com/acme/infra/commit/${SHA_A}`);
  });

  it("shows manual runs", async () => {
    seed();
    const { body } = await get("/manual");
    expect(text(body)).toContain("Manual runs");
    expect(hrefs(body)).toContain(`/view/manual/${SHA_C}/400-1/prod`);
  });

  it("lists a workspace that has a report but no run.json", async () => {
    addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), noMeta: true });
    const { body } = await get("/pr/3");
    expect(hrefs(body)).toContain(`/view/pr-3/${SHA_A}/1-1/prod`);
    expect(text(body)).toContain("no run.json");
  });

  it("paginates large scopes", async () => {
    for (let r = 0; r < 40; r++) {
      for (const slug of ["a", "b", "c", "d", "e"]) addRun(bucket, { scope: "pr-5", sha: SHA_A, run: `${1000 + r}-1`, slug, createdAt: at(r) });
    }
    bucket.resetCalls();
    const first = await get("/pr/5");
    expect(bucket.calls.get).toBeLessThanOrEqual(LIMITS.scopePageReads);
    expect(hrefs(first.body)).toContain("/pr/5?page=2");
    expect(first.body.indexOf("1039-1")).toBeGreaterThan(0);
    const last = await get("/pr/5?page=5");
    expect(last.body).toContain("1000-1");
    expect(hrefs(last.body)).not.toContain("/pr/5?page=6");
    const beyond = await get("/pr/5?page=9");
    expect(text(beyond.body)).toContain("No runs here.");
  });

  it.each(["/pr/012", "/pr/0", "/pr/abc", "/pr/12/x", "/pr/-1"])("404s on %s", async (path) => {
    const { res } = await get(path);
    expect(res.status).toBe(404);
  });

  it.each(["/pr/12?sha=abc", "/pr/12?page=0", "/pr/12?page=x", `/pr/12?sha=${SHA_A.toUpperCase()}`])("400s on %s", async (path) => {
    const { res } = await get(path);
    expect(res.status).toBe(400);
  });
});

describe("workspaces", () => {
  it("lists workspaces", async () => {
    seed();
    const { body } = await get("/workspace");
    expect(hrefs(body).filter((h) => h.startsWith("/workspace/"))).toEqual(["/workspace/prod", "/workspace/staging"]);
  });

  it("shows a workspace's history newest first", async () => {
    seed();
    const { body } = await get("/workspace/prod");
    const views = hrefs(body).filter((h) => h.startsWith("/view/"));
    expect(views).toEqual([
      `/view/manual/${SHA_C}/400-1/prod`,
      `/view/pr-12/${SHA_B}/300-1/prod`,
      `/view/pr-12/${SHA_A}/200-1/prod`,
      `/view/pr-7/${SHA_C}/100-1/prod`,
    ]);
    expect(text(body)).toContain("infra/prod");
  });

  it("pages with the R2 cursor", async () => {
    for (let i = 0; i < 60; i++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + i}-1`, slug: "prod", createdAt: at(i) });
    const seen: string[] = [];
    let path = "/workspace/prod";
    for (let pages = 0; pages < 5; pages++) {
      const { body } = await get(path);
      for (const h of hrefs(body)) if (h.startsWith("/view/")) seen.push(h);
      const next = hrefs(body).find((h) => h.startsWith("/workspace/prod?cursor="));
      if (!next) break;
      path = next;
    }
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);
    expect(seen[0]).toContain("/159-1/");
  });

  it("shows only this workspace, whatever the listing returns", async () => {
    seed();
    const list = bucket.list.bind(bucket);
    // As if R2 honoured a cursor made for another prefix.
    bucket.list = (options) => list({ ...options, prefix: "index/workspaces/staging/" });
    const { res, body } = await get("/workspace/prod");
    expect(res.status).toBe(200);
    expect(hrefs(body).filter((h) => h.startsWith("/view/"))).toEqual([]);
    expect(body).not.toContain("infra/staging");
  });

  it("refuses a cursor R2 does not accept", async () => {
    seed();
    const { res } = await get("/workspace/prod?cursor=bm90LWEtY3Vyc29y");
    expect(res.status).toBe(400);
  });

  it.each(["/workspace/.x", "/workspace/Prod", "/workspace/a%2Fb", "/workspace/%2e%2e%2fx", "/workspace/a/b"])("404s on %s", async (path) => {
    const { res } = await get(path);
    expect(res.status).toBe(404);
  });

  it("sees dot segments already resolved by the URL parser", async () => {
    seed();
    // "/workspace/.." is "/" by the time the worker reads the path.
    const { body } = await get("/workspace/..");
    expect(text(body)).toContain("Recent runs");
  });
});

describe("view", () => {
  it("frames the report with navigation", async () => {
    seed();
    const { res, body } = await get(`/view/pr-12/${SHA_A}/200-1/prod`);
    expect(res.status).toBe(200);
    expect(body).toContain(
      `<iframe id="main" class="report" src="/runs/pr-12/${SHA_A}/200-1/prod/index.html" title="Plan report: infra/prod" sandbox="allow-scripts allow-modals" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>`,
    );
    const links = hrefs(body);
    // The other workspace of the run, the workspace's newer and older runs.
    expect(links).toContain(`/view/pr-12/${SHA_A}/200-1/staging`);
    expect(links).toContain(`/view/pr-12/${SHA_B}/300-1/prod`);
    expect(links).toContain(`/view/pr-7/${SHA_C}/100-1/prod`);
    expect(links).toContain("https://github.com/acme/infra/actions/runs/200/attempts/1");
    expect(links).toContain("https://github.com/acme/infra/pull/12");
    expect(links).toContain("/workspace/prod");
    expect(links).toContain(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`);
  });

  it("lets the report keep its own origin only when configured", async () => {
    seed();
    env.REPORT_SANDBOX = "same-origin";
    const { body } = await get(`/view/pr-12/${SHA_A}/200-1/prod`);
    expect(body).toContain('sandbox="allow-scripts allow-same-origin allow-modals" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>');
    env.REPORT_SANDBOX = "off";
    expect((await get(`/view/pr-12/${SHA_A}/200-1/prod`)).res.status).toBe(500);
  });

  it("still shows a report whose run.json is missing", async () => {
    addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), noMeta: true, noIndex: true });
    const { res, body } = await get(`/view/pr-3/${SHA_A}/1-1/prod`);
    expect(res.status).toBe(200);
    expect(body).toContain("<iframe");
    expect(text(body)).toContain("no run.json");
  });

  it("says when the report has expired", async () => {
    addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), noReport: true });
    const { res, body } = await get(`/view/pr-3/${SHA_A}/1-1/prod`);
    expect(res.status).toBe(200);
    expect(body).not.toContain("<iframe");
    expect(text(body)).toContain("is not in the bucket");
  });

  /** One workspace with more index entries than `/view` reads. */
  function deepHistory(): string[] {
    const last = 1000 * LIMITS.neighbourListPages;
    const runs = Array.from({ length: last + 2 }, (_, i) => `${10_000 - i}-1`);
    runs.forEach((run, i) => addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug: "prod", createdAt: at(-i) }));
    return runs;
  }

  it("says when the previous or next run may be missing because the index is too long", async () => {
    const note = "is too long to search in full";
    const runs = deepHistory();
    const last = 1000 * LIMITS.neighbourListPages - 1;
    const views = async (i: number) => {
      const { body } = await get(`/view/pr-1/${SHA_A}/${runs[i]}/prod`);
      return { note: text(body).includes(note), links: [...body.matchAll(/<a href="([^"]*)" rel="(prev|next)"/g)].map((m) => m[2]) };
    };
    expect(await views(0)).toEqual({ note: false, links: ["prev"] });
    expect(await views(last - 1)).toEqual({ note: false, links: ["prev", "next"] });
    expect(await views(last)).toEqual({ note: true, links: ["next"] });
    expect(await views(last + 1)).toEqual({ note: true, links: [] });
  });

  it("does not blame the limit for a run that has no neighbours", async () => {
    addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0) });
    expect(text((await get(`/view/pr-3/${SHA_A}/1-1/prod`)).body)).not.toContain("too long");
  });

  it("says when a run has more workspaces than the tabs show", async () => {
    const add = (n: number) => addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: `ws-${String(n).padStart(4, "0")}`, createdAt: at(0) });
    for (let n = 0; n < 1000; n++) add(n);
    const path = `/view/pr-3/${SHA_A}/1-1/ws-0000`;
    expect(text((await get(path)).body)).not.toContain("more workspaces");
    add(1000);
    expect(text((await get(path)).body)).toContain("This run has more workspaces than the 1000 listed here");
  });

  it("404s when nothing is there", async () => {
    const { res } = await get(`/view/pr-3/${SHA_A}/1-1/prod`);
    expect(res.status).toBe(404);
  });
});

/** The raw report's policy, without the sandbox directive that strict mode puts first. */
const REPORT_POLICY =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

describe("raw report", () => {
  it("serves the stored bytes with the report policy", async () => {
    seed();
    const { res, body } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`);
    expect(res.status).toBe(200);
    expect(body).toContain("report 200-1");
    expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("Content-Security-Policy")).toBe(`sandbox allow-scripts allow-modals; ${REPORT_POLICY}`);
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("is the same with a trailing slash", async () => {
    seed();
    const { res, body } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/`);
    expect(res.status).toBe(200);
    expect(body).toContain("report 200-1");
  });

  it("drops the sandbox directive in same-origin mode", async () => {
    seed();
    env.REPORT_SANDBOX = "same-origin";
    const { res } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`);
    expect(res.headers.get("Content-Security-Policy")).toBe(REPORT_POLICY);
  });

  it("is never stored by the browser, whatever run.json says", async () => {
    seed();
    addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), noMeta: true });
    for (const dir of [`pr-12/${SHA_A}/200-1/prod`, `pr-12/${SHA_B}/300-1/prod`, `pr-3/${SHA_A}/1-1/prod`]) {
      for (const method of ["GET", "HEAD"]) {
        expect((await get(`/runs/${dir}/index.html`, { method })).res.headers.get("Cache-Control"), dir).toBe("no-store");
      }
    }
    expect((await get(`/runs/pr-12/${SHA_A}/200-1/prod/run.json`)).res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("is not stored when an unmasked report replaces a masked one under the same key", async () => {
    const run: RunSpec = { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), html: "masked" };
    addRun(bucket, run);
    await get(`/runs/pr-1/${SHA_A}/1-1/prod/`);
    addRun(bucket, { ...run, html: "unmasked", sensitive: true });
    const { res, body } = await get(`/runs/pr-1/${SHA_A}/1-1/prod/`);
    expect(body).toBe("unmasked");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("costs one read", async () => {
    seed();
    bucket.resetCalls();
    await get(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`);
    expect(bucket.calls).toEqual({ list: 0, get: 1, head: 0 });
  });

  it("serves run.json as inert data", async () => {
    seed();
    const { res, body } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/run.json`);
    expect(res.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    expect(res.headers.get("Content-Security-Policy")).toBe("default-src 'none'; sandbox; frame-ancestors 'none'");
    expect(JSON.parse(body)).toMatchObject({ slug: "prod", run: "200-1" });
  });

  it("refuses everything outside the grammar without touching the bucket", async () => {
    seed();
    bucket.putText("runs/pr-12/secret.txt", "x");
    bucket.resetCalls();
    for (const path of [
      "/runs/",
      "/runs/pr-12/secret.txt",
      `/runs/pr-12/${SHA_A}/200-1/prod/plan.json`,
      `/runs/pr-12/${SHA_A}/200-1/prod/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/index/workspaces/prod/x.json`,
      `/runs/pr-12/${SHA_A}/200-1/prod%2Findex.html`,
      `/runs/pr-12/${SHA_A}/200-1/prod%5c..%5cstaging/index.html`,
      `/runs/pr-12/${SHA_A}/200-1/prod/../../../../index/workspaces/prod/x.json`,
      "/index/workspaces/prod/",
      `/runs/pr-12/${SHA_A}/200-1/Prod/index.html`,
    ]) {
      const { res } = await get(path);
      expect(res.status, path).toBe(404);
    }
    expect(bucket.total).toBe(0);
  });

  it("only ever asks the bucket for keys inside the grammar", async () => {
    seed();
    // The URL parser turns "%2e%2e" into ".." and resolves it: this lands on the
    // sibling workspace's report, a valid key, never outside runs/.
    const keys: string[] = [];
    const realGet = bucket.get.bind(bucket);
    bucket.get = async (key) => (keys.push(key), realGet(key));
    const { res } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/%2e%2e/staging/index.html`);
    expect(res.status).toBe(200);
    expect(keys.every((k) => /^runs\/pr-12\/a{40}\/200-1\/(prod|staging)\/(index\.html|run\.json)$/.test(k))).toBe(true);
  });

  it("404s on a key that matches but is absent", async () => {
    const { res } = await get(`/runs/pr-12/${SHA_A}/200-1/prod/index.html`);
    expect(res.status).toBe(404);
  });
});

describe("an index entry whose run has expired", () => {
  /** Drop a run's directory and leave its index entry. */
  function expire(prefix: string): void {
    for (const key of [...bucket.objects.keys()]) if (key.startsWith(prefix)) bucket.objects.delete(key);
  }

  it("is left out without a link, a note or an error", async () => {
    seed();
    expire(`runs/pr-12/${SHA_B}/`);
    for (const path of ["/", "/workspace/prod", "/pr/12", `/view/pr-12/${SHA_A}/200-1/prod`, `/view/manual/${SHA_C}/400-1/prod`]) {
      const { res, body } = await get(path);
      expect(res.status, path).toBe(200);
      expect(body, path).not.toContain("300-1");
      expect(text(body), path).not.toContain("skipped");
    }
    expect(hrefs((await get("/")).body)).toContain(`/view/pr-12/${SHA_A}/200-1/prod`);
  });

  it("drops one workspace of a run and keeps the others", async () => {
    seed();
    expire(`runs/pr-12/${SHA_B}/300-1/staging/`);
    const { body } = await get("/");
    expect(hrefs(body)).toContain(`/view/pr-12/${SHA_B}/300-1/prod`);
    expect(hrefs(body)).not.toContain(`/view/pr-12/${SHA_B}/300-1/staging`);
  });

  it("leaves empty pages when nothing is left", async () => {
    seed();
    expire("runs/");
    expect(text((await get("/")).body)).toContain("No runs yet");
    const { res, body } = await get("/workspace/prod");
    expect(res.status).toBe(200);
    expect(text(body)).toContain("No runs for this workspace.");
  });
});

describe("re-run attempts", () => {
  // Attempt 1 planned all three; "Re-run failed jobs" then ran only staging again.
  beforeEach(() => {
    for (const slug of ["network", "prod", "staging"]) addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug, createdAt: at(0) });
    addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-2", slug: "staging", createdAt: at(9) });
    // Another run whose id starts with the same digits.
    addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "2000-1", slug: "prod", createdAt: at(20) });
  });

  /** What the "Other attempts" line links to. */
  async function others(path: string): Promise<string[]> {
    const { body } = await get(path);
    const nav = /<nav class="meta" aria-label="Other attempts of this run">.*?<\/nav>/s.exec(body)?.[0] ?? "";
    return hrefs(nav);
  }

  it("links a re-run job to its earlier page and to the jobs that were not re-run", async () => {
    expect(await others(`/view/pr-12/${SHA_A}/200-2/staging`)).toEqual([
      `/view/pr-12/${SHA_A}/200-1/network`,
      `/view/pr-12/${SHA_A}/200-1/prod`,
      `/view/pr-12/${SHA_A}/200-1/staging`,
    ]);
  });

  it("links an earlier page to the later attempt", async () => {
    expect(await others(`/view/pr-12/${SHA_A}/200-1/staging`)).toEqual([`/view/pr-12/${SHA_A}/200-2/staging`]);
    expect(await others(`/view/pr-12/${SHA_A}/200-1/prod`)).toEqual([]);
    expect(await others(`/view/pr-12/${SHA_A}/2000-1/prod`)).toEqual([]);
  });

  it("finds the attempts behind junk keys that sort before them", async () => {
    for (let i = 0; i < 1100; i++) bucket.putText(`runs/pr-12/${SHA_A}/200-0junk${i}`, "x");
    expect(await others(`/view/pr-12/${SHA_A}/200-2/staging`)).toHaveLength(3);
    expect(hrefs((await get(`/view/pr-12/${SHA_A}/200-2/prod`)).body)).toContain(`/view/pr-12/${SHA_A}/200-1/prod`);
  });

  it("says when links to other attempts may be missing", async () => {
    const note = "links to other attempts may be missing";
    const path = `/view/pr-12/${SHA_A}/200-1/staging`;
    expect(text((await get(path)).body)).not.toContain(note);
    for (let i = 0; i < 500; i++) addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug: `a-${i}`, createdAt: at(0) });
    expect(text((await get(path)).body)).toContain(note);
    expect(text((await get(`/view/pr-12/${SHA_A}/200-2/a-1`)).body)).toContain(note);
  });

  it("links nowhere but this site from the attempts, whatever the forge", async () => {
    env.GITHUB_ORIGIN = "https://ghe.example.com";
    for (const h of await others(`/view/pr-12/${SHA_A}/200-2/staging`)) expect(h).toMatch(/^\/view\//);
    const missing = await get(`/view/pr-12/${SHA_A}/200-2/prod`);
    expect(missing.res.status).toBe(404);
    expect(hrefs(missing.body).filter((h) => h.startsWith("http"))).toEqual([]);
  });

  it("does not take a second index entry of the same run for the previous run", async () => {
    addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug: "prod", createdAt: at(1) });
    addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "100-1", slug: "prod", createdAt: at(-9) });
    const { body } = await get(`/view/pr-12/${SHA_A}/200-1/prod`);
    const links = [...body.matchAll(/<a href="([^"]*)" rel="(?:prev|next)"/g)].map((m) => m[1]);
    expect(links).toEqual([`/view/pr-12/${SHA_A}/100-1/prod`, `/view/pr-12/${SHA_A}/2000-1/prod`]);
  });

  it("points from an attempt without a page to the one that has it", async () => {
    const { res, body } = await get(`/view/pr-12/${SHA_A}/200-2/prod`);
    expect(res.status).toBe(404);
    expect(text(body)).toContain("Attempt 2 of run 200 has no report for prod");
    expect(hrefs(body).filter((h) => h.startsWith("/view/"))).toEqual([`/view/pr-12/${SHA_A}/200-1/prod`]);
    expect((await get(`/view/pr-12/${SHA_A}/200-2/unknown`)).body).toContain("Not found");
  });
});

describe("untrusted metadata", () => {
  const evil = '"><script>alert(1)</script><img src=x onerror=alert(2)>';

  it("escapes every field and drops unsafe links", async () => {
    addRun(bucket, {
      scope: "pr-9",
      sha: SHA_A,
      run: "1-1",
      slug: "prod",
      createdAt: at(0),
      workspace: evil,
      ref: evil,
      actor: evil,
      patch: { runUrl: "javascript:alert(3)", repository: '"><x>/y' },
    });
    for (const path of ["/", "/pr/9", "/workspace/prod", `/view/pr-9/${SHA_A}/1-1/prod`]) {
      const { body } = await get(path);
      // No tag came through, and with attribute values blanked out, no handler attribute either.
      expect(body, path).not.toMatch(/<script|<img|javascript:/i);
      expect(body.replace(/"[^"]*"/g, '""'), path).not.toMatch(/<[^>]*\son[a-z]+=/i);
      expect(text(body), path).toContain("<script>alert(1)</script>");
      // Same-site paths, the skip link, the favicon, and https links built from validated fields only.
      for (const h of hrefs(body)) expect(h, path).toMatch(/^(\/($|[^/\\])|#main$|data:image\/svg\+xml,|https:\/\/github\.com\/[^"<>]+$)/);
      expect(hrefs(body).some((h) => h.includes("x>")), path).toBe(false);
    }
  });

  it("links to the configured forge only", async () => {
    addRun(bucket, { scope: "pr-9", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0), patch: { runUrl: "https://evil.example/x" } });
    addRun(bucket, { scope: "pr-8", sha: SHA_A, run: "2-1", slug: "prod", createdAt: at(1), patch: { runUrl: "https://ghe.example.com/acme/infra/actions/runs/2" } });
    const external = async () => {
      const found = new Set<string>();
      for (const path of ["/", "/pr/9", `/pr/9?sha=${SHA_A}`, `/view/pr-9/${SHA_A}/1-1/prod`, "/pr/8", `/view/pr-8/${SHA_A}/2-1/prod`]) {
        for (const h of hrefs((await get(path)).body)) if (h.startsWith("https:")) found.add(new URL(h).origin);
      }
      return [...found];
    };
    expect(await external()).toEqual([]);
    handle = createHandler({ now: () => now });
    env.GITHUB_ORIGIN = "https://ghe.example.com";
    expect(await external()).toEqual(["https://ghe.example.com"]);
    env.GITHUB_ORIGIN = "ghe.example.com";
    expect((await get("/")).res.status).toBe(500);
  });

  it("finds the runs behind junk keys that sort before them", async () => {
    seed();
    for (let i = 0; i < 100; i++) bucket.putText(`index/workspaces/prod/0000-junk${i}`, "x");
    bucket.resetCalls();
    const { body } = await get("/");
    expect(hrefs(body)).toContain(`/view/manual/${SHA_C}/400-1/prod`);
    expect(bucket.listed.filter((o) => o.prefix === "index/workspaces/prod/")).toHaveLength(2);
  });

  it("skips entries that fail validation and says so", async () => {
    seed();
    const dir = `runs/pr-12/${SHA_A}/200-1/prod/`;
    // An index entry pointing at another workspace, and an oversized one.
    bucket.putText(`index/workspaces/staging/${inv(at(40))}-500-1.json`, JSON.stringify(runJson({ scope: "pr-12", sha: SHA_A, run: "500-1", slug: "prod", createdAt: at(40) })));
    bucket.putText(`index/workspaces/staging/${inv(at(41))}-501-1.json`, JSON.stringify({ ...runJson({ scope: "pr-12", sha: SHA_A, run: "501-1", slug: "staging", createdAt: at(41) }), pad: "x".repeat(20_000) }));
    bucket.putText(`index/workspaces/staging/not-an-entry.json`, "{}");
    bucket.putText(`${dir}run.json`, "{ broken");
    const home = await get("/");
    expect(text(home.body)).toContain("2 entries were skipped");
    expect(home.body).not.toContain("500-1");
    const view = await get(`/view/pr-12/${SHA_A}/200-1/prod`);
    expect(text(view.body)).toContain("run.json could not be read");
    expect(view.body).toContain("<iframe");
  });

  it("ignores keys outside the grammar when listing", async () => {
    seed();
    bucket.putText(`runs/pr-12/${SHA_A}/200-1/Bad Slug/index.html`, "x");
    bucket.putText(`runs/pr-12/${SHA_A}/200-1/prod/extra/index.html`, "x");
    bucket.putText(`runs/pr-x/${SHA_A}/1-1/prod/index.html`, "x");
    bucket.putText(`index/workspaces/Bad Slug/${inv(at(0))}-1-1.json`, "{}");
    const pr = await get("/pr/12");
    expect(pr.body).not.toContain("Bad Slug");
    expect(pr.body).not.toContain("extra");
    const prs = await get("/pr");
    expect(prs.body).not.toContain("pr-x");
    const ws = await get("/workspace");
    expect(ws.body).not.toContain("Bad Slug");
  });
});

describe("pages", () => {
  it("carry a policy with no script and a stylesheet that exists", async () => {
    seed();
    for (const path of ["/", "/pr", "/pr/12", "/manual", "/workspace", "/workspace/prod", `/view/pr-12/${SHA_A}/200-1/prod`, "/nope"]) {
      const { res, body } = await get(path);
      const csp = res.headers.get("Content-Security-Policy")!;
      expect(csp, path).toContain("default-src 'none'");
      expect(csp, path).not.toContain("script-src");
      expect(csp, path).toContain("frame-ancestors 'none'");
      expect(res.headers.get("X-Frame-Options"), path).toBe("DENY");
      expect(res.headers.get("Cache-Control"), path).toBe("no-store");
      expect(body, path).not.toMatch(/<script|\son[a-z]+=/i);
      expect(body, path).toContain(`<link rel="stylesheet" href="${STYLESHEET_PATH}">`);
    }
    const css = await get(STYLESHEET_PATH);
    expect(css.res.headers.get("Content-Type")).toBe("text/css; charset=utf-8");
    expect(css.res.headers.get("Cache-Control")).toBe("private, max-age=31536000, immutable");
    expect(css.body).toContain("prefers-color-scheme: dark");
  });

  it("answers 502 when the bucket fails, without details", async () => {
    seed();
    bucket.list = async () => {
      throw new Error("internal detail");
    };
    const { res, body } = await get("/");
    expect(res.status).toBe(502);
    expect(body).not.toContain("internal detail");
  });
});

describe("cost per request", () => {
  /**
   * 120 workspaces × 30 runs, spread over 60 pull requests: about 11,000
   * objects, more than any page may read.
   */
  function large(): void {
    for (let w = 0; w < 120; w++) {
      for (let r = 0; r < 30; r++) {
        const n = w * 30 + r;
        addRun(bucket, {
          scope: `pr-${1 + (n % 60)}`,
          sha: n % 2 === 0 ? SHA_A : SHA_B,
          run: `${10_000 + r}-1`,
          slug: `ws-${String(w).padStart(3, "0")}`,
          createdAt: at(n),
        });
      }
    }
  }

  const pages: [string, number][] = [
    // 1 list of workspaces, the lists of their indexes, then one budget for the
    // records, the runs' directories and the runs the cursor carries.
    ["/", 1 + LIMITS.homeListCalls + LIMITS.homeCalls],
    ["/pr", LIMITS.catalogueListPages],
    ["/workspace", LIMITS.catalogueListPages],
    ["/pr/1", LIMITS.scopeListPages + LIMITS.scopePageReads],
    ["/workspace/ws-000", 1 + 2 * LIMITS.workspacePage],
    // run.json, head of the report, siblings, other attempts, neighbours (lists + 2 gets and heads).
    [`/view/pr-1/${SHA_A}/10000-1/ws-000`, 3 + LIMITS.attemptListPages + LIMITS.neighbourListPages + 4],
    [`/runs/pr-1/${SHA_A}/10000-1/ws-000/index.html`, 1],
  ];

  it.each(pages)("%s stays within %i R2 calls", async (path, bound) => {
    large();
    for (const shortPages of [undefined, 7]) {
      bucket.shortPages = shortPages;
      handle = createHandler({ now: () => NOW, cache: new MetaCache() });
      bucket.resetCalls();
      const { res } = await get(path);
      expect(res.status, `${path} short=${shortPages}`).toBe(200);
      expect(bucket.total, `${path} short=${shortPages}`).toBeLessThanOrEqual(bound);
      for (const options of bucket.listed) expect(options.limit ?? 1000).toBeLessThanOrEqual(1000);
    }
  });

  // Cloudflare's limits on Workers Free, per request: subrequests in all by the strictest reading, and calls to its own services.
  it.each([...pages, ["/workspace/<slug>/latest", LIMITS.latestListPages + 2 * LIMITS.latestEntries] as const])("%s fits Workers Free", (path, bound) => {
    const accessKeys = 1;
    if (path === "/") expect(bound).toBeLessThan(1000);
    else expect(bound + accessKeys).toBeLessThan(50);
  });

  // `shortPages` makes the keys of the scope fill every list call it has.
  it.each([
    ["/pr/1", 24, { list: 5, get: 40, head: 0 }],
    ["/workspace/ws-000", undefined, { list: 1, get: 20, head: 20 }],
  ] as const)("%s really makes that many calls on a full bucket", async (path, shortPages, calls) => {
    large();
    bucket.shortPages = shortPages;
    bucket.resetCalls();
    expect((await get(path)).res.status).toBe(200);
    expect(bucket.calls).toEqual(calls);
    expect(readme).toContain(`**${bucket.total}**`);
  });

  it("keeps an older home page within its bound when every record lies about its time", async () => {
    for (let w = 0; w < 160; w++) {
      const spec: RunSpec = { scope: "pr-1", sha: SHA_A, run: "5-1", slug: `ws-${String(w).padStart(3, "0")}`, createdAt: at(0) };
      addRun(bucket, spec);
      // A time before the cursor, where no index entry is.
      const record = JSON.stringify(runJson({ ...spec, createdAt: at(900) }));
      bucket.putText(`index/workspaces/${spec.slug}/${inv(at(0))}-5-1.json`, record);
      bucket.putText(`runs/pr-1/${SHA_A}/5-1/${spec.slug}/run.json`, record);
    }
    bucket.resetCalls();
    const { body } = await get(`/?after=${inv(at(500))}~1-1`);
    expect(body).toContain('<section class="run"');
    expect(bucket.calls.head).toBe(0);
    expect(bucket.total).toBeLessThanOrEqual(1 + LIMITS.homeListCalls + LIMITS.homeCalls);
  });

  it("reads a run.json again after a minute, so a replaced one shows", async () => {
    const run: RunSpec = { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0) };
    addRun(bucket, run);
    expect(text((await get("/")).body)).not.toContain("unmasked");
    addRun(bucket, { ...run, sensitive: true });
    now += 59_999;
    expect(text((await get("/")).body)).not.toContain("unmasked");
    now += 1;
    expect(text((await get("/")).body)).toContain("unmasked");
  });

  it("shows a run.json that was missing as soon as it is there", async () => {
    // Without an index entry of its own, "late" is read from the run's directory.
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "prod", createdAt: at(0) });
    const late: RunSpec = { scope: "pr-1", sha: SHA_A, run: "1-1", slug: "late", createdAt: at(0), noIndex: true };
    addRun(bucket, { ...late, noMeta: true });
    expect(text((await get("/")).body)).toContain("no run.json");
    addRun(bucket, late);
    const { body } = await get("/");
    expect(text(body)).toContain("infra/late");
    expect(text(body)).not.toContain("no run.json");
  });

  it("keeps an entry it just read again when the cache is full", () => {
    const cache = new MetaCache(2);
    cache.set("a", null, 0);
    cache.set("b", null, 0);
    cache.set("a", null, 1);
    cache.set("c", null, 1);
    expect([cache.get("a", 1), cache.get("b", 1), cache.get("c", 1)]).toEqual([null, undefined, null]);
  });

  it("reads each run.json at most once in that minute", async () => {
    seed();
    await get("/");
    bucket.resetCalls();
    await get("/");
    expect(bucket.calls.get).toBe(0);
  });

  it("has the bounds the README states", () => {
    expect(pages.map(([, bound]) => bound)).toEqual([501, 3, 3, 45, 41, 11, 1]);
  });
});
