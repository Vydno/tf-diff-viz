/** /workspace/<slug>/latest: a redirect to the newest report that still exists. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import readme from "../README.md?raw";
import type { Env } from "../src/env";
import { createHandler } from "../src/index";
import { LIMITS } from "../src/limits";
import { MetaCache } from "../src/store";
import { addRun, at, FakeBucket, inv, SHA_A, SHA_B, SHA_C, type RunSpec } from "./fake-bucket";
import { AUD, certsFetcher, claims, ISSUER, NOW, sign } from "./tokens";

const ORIGIN = "https://plans.example.com";
const BOUND = LIMITS.latestListPages + 2 * LIMITS.latestEntries;

let bucket: FakeBucket;
let handle: ReturnType<typeof createHandler>;
/** Every key read and every prefix listed. */
let touched: string[];

beforeEach(() => {
  bucket = new FakeBucket();
  touched = [];
  for (const call of ["get", "head"] as const) {
    const real = bucket[call].bind(bucket) as (key: string) => Promise<never>;
    Object.assign(bucket, { [call]: (key: string) => (touched.push(key), real(key)) });
  }
  handle = createHandler({ now: () => NOW, cache: new MetaCache(), fetch: certsFetcher(), keyCaches: new Map() });
  for (const level of ["warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => void vi.restoreAllMocks());

function send(path: string, vars: Partial<Env> = { ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" }, init: RequestInit = {}): Promise<Response> {
  return handle(new Request(ORIGIN + path, init), { BUCKET: bucket, ...vars });
}

/** Run `n` of the workspace, `n` minutes after the start. */
function run(n: number, spec: Partial<RunSpec> = {}): void {
  addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + n}-1`, slug: "prod", createdAt: at(n), ...spec });
}
const view = (n: number, slug = "prod") => `/view/pr-1/${SHA_A}/${100 + n}-1/${slug}`;

async function expectRedirect(path: string, to: string): Promise<void> {
  const res = await send(path);
  expect(res.status, path).toBe(302);
  expect(res.headers.get("Location"), path).toBe(to);
  expect(res.headers.get("Cache-Control"), path).toBe("no-store");
}

async function expectNotFound(path: string): Promise<void> {
  const res = await send(path);
  expect(res.status, path).toBe(404);
  expect(res.headers.get("Location"), path).toBeNull();
  expect(await res.text(), path).toBe(await (await send("/nope")).text());
}

/** The first run the workspace's own page links to. */
async function topOfHistory(slug: string): Promise<string | undefined> {
  return /href="(\/view\/[^"]*)"/.exec(await (await send(`/workspace/${slug}`)).text())?.[1];
}

describe("the newest report", () => {
  it("is the newest by time, not by run id or order of upload", async () => {
    run(5, { scope: "manual", sha: SHA_C, run: "50-2" });
    run(1);
    run(3, { scope: "pr-9", sha: SHA_B, run: "900-1" });
    run(9, { slug: "staging" });
    await expectRedirect("/workspace/prod/latest", `/view/manual/${SHA_C}/50-2/prod`);
    await expectRedirect("/workspace/prod/latest/", `/view/manual/${SHA_C}/50-2/prod`);
    // The list, the record and the head of its report: no more when the first one is there.
    handle = createHandler({ now: () => NOW, cache: new MetaCache() });
    bucket.resetCalls();
    await send("/workspace/prod/latest");
    expect(bucket.calls).toEqual({ list: 1, get: 1, head: 1 });
  });

  it("is the one the history shows first, ties and unreadable entries included", async () => {
    run(1);
    for (const id of ["30-1", "200-1", "200-2"]) run(5, { run: id });
    expect(await topOfHistory("prod")).toBe(`/view/pr-1/${SHA_A}/200-1/prod`);
    await expectRedirect("/workspace/prod/latest", (await topOfHistory("prod"))!);
    // Not JSON, another workspace's record, and a record that names a report elsewhere.
    bucket.putText(`index/workspaces/prod/${inv(at(9))}-900-1.json`, "{");
    run(8, { patch: { slug: "staging" } });
    run(7, { patch: { path: "https://evil.example/" } });
    await expectRedirect("/workspace/prod/latest", (await topOfHistory("prod"))!);
    expect(await topOfHistory("prod")).toBe(`/view/pr-1/${SHA_A}/200-1/prod`);
  });

  it("skips entries whose report has expired", async () => {
    run(1);
    run(2);
    run(3, { noReport: true });
    run(4, { noReport: true, noMeta: true });
    await expectRedirect("/workspace/prod/latest", view(2));
  });

  it("moves on when a new report comes and when it goes", async () => {
    run(1);
    await expectRedirect("/workspace/prod/latest", view(1));
    run(2);
    await expectRedirect("/workspace/prod/latest", view(2));
    bucket.objects.delete(`runs/pr-1/${SHA_A}/102-1/prod/index.html`);
    await expectRedirect("/workspace/prod/latest", view(1));
  });

  it("is not found when all have expired", async () => {
    for (let n = 0; n < 3; n++) run(n, { noReport: true });
    await expectNotFound("/workspace/prod/latest");
  });
});

describe("a storage error", () => {
  it.each(["list", "get", "head"] as const)("in %s answers 502, not that there is no report", async (call) => {
    run(1);
    Object.assign(bucket, { [call]: () => Promise.reject(new Error("internal detail")) });
    const res = await send("/workspace/prod/latest");
    expect(res.status).toBe(502);
    expect(res.headers.get("Location")).toBeNull();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.text()).not.toContain("internal detail");
  });
});

describe("the address", () => {
  it("is not found for an unknown workspace, from its own index alone", async () => {
    run(1);
    run(1, { slug: "prod-eu" });
    await expectNotFound("/workspace/pro/latest");
    expect(touched).toEqual([]);
    expect(bucket.listed.map((o) => o.prefix)).toEqual(["index/workspaces/pro/"]);
  });

  it.each(["Prod", ".x", "-x", "a%2Fb", "%2e%2e%2fruns", "a_b", "a".repeat(81), "https:", "%0d%0aLocation:x"])("is not found for the slug %s, without a look at the bucket", async (slug) => {
    run(1);
    await expectNotFound(`/workspace/${slug}/latest`);
    expect(bucket.total).toBe(0);
  });

  it.each(["/workspace/prod/latest/x", "/workspace/prod//latest", "/workspace//latest", "/workspace/prod/LATEST", "/workspace/prod/latestx", "/workspace/prod/x/latest", "//evil.example/workspace/prod/latest"])(
    "does not answer at %s",
    async (path) => {
      run(1);
      await expectNotFound(path);
      expect(bucket.total).toBe(0);
    },
  );

  it("leaves a workspace called latest its own pages", async () => {
    for (let n = 0; n < 30; n++) run(n, { slug: "latest" });
    const page = await send("/workspace/latest");
    expect(page.status).toBe(200);
    const older = /href="(\/workspace\/latest\?cursor=[^"]*)"/.exec(await page.text())![1]!;
    expect(await (await send(older)).text()).toContain(view(0, "latest"));
    await expectRedirect("/workspace/latest/latest", view(29, "latest"));
    expect((await send(view(29, "latest"))).status).toBe(200);
  });

  it("takes nothing else from the request", async () => {
    run(1);
    await expectRedirect("/workspace/prod/latest?cursor=x&to=https://evil.example/", view(1));
    const headers = { "X-Forwarded-Host": "evil.example", "X-Forwarded-Prefix": "/evil" };
    expect((await send("/workspace/prod/latest", undefined, { headers })).headers.get("Location")).toBe(view(1));
  });

  it.each(["/live", "/a/b"])("stays under BASE_PATH %s, and leads to a page", async (BASE_PATH) => {
    run(1);
    const vars = { BASE_PATH, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" };
    const res = await send(`${BASE_PATH}/workspace/prod/latest`, vars);
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(BASE_PATH + view(1));
    const page = await send(res.headers.get("Location")!, vars);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("<iframe");
    expect((await send("/workspace/prod/latest", vars)).status).toBe(404);
  });
});

describe("the request", () => {
  it("is checked by Access first", async () => {
    run(1);
    const checked = { ACCESS_TEAM_DOMAIN: ISSUER, ACCESS_AUD: AUD };
    for (const [vars, status] of [[checked, 403], [{}, 500]] as const) {
      const res = await send("/workspace/prod/latest", vars);
      expect(res.status).toBe(status);
      expect(res.headers.get("Location")).toBeNull();
    }
    expect(bucket.total).toBe(0);
    const headers = { "Cf-Access-Jwt-Assertion": await sign(claims()) };
    expect((await send("/workspace/prod/latest", checked, { headers })).status).toBe(302);
  });

  it("may be HEAD, with the same headers and no body", async () => {
    run(1);
    const get = await send("/workspace/prod/latest");
    const head = await send("/workspace/prod/latest", undefined, { method: "HEAD" });
    expect(head.status).toBe(302);
    expect([...head.headers]).toEqual([...get.headers]);
    expect(await head.text()).toBe("");
  });

  it.each(["POST", "PUT", "DELETE"])("may not be %s", async (method) => {
    run(1);
    const res = await send("/workspace/prod/latest", undefined, { method });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, HEAD");
    expect(bucket.total).toBe(0);
  });
});

describe("the bound", () => {
  /** A live report behind `expired` newer entries without one. */
  function behind(expired: number): void {
    run(0);
    for (let n = 1; n <= expired; n++) run(n, { noReport: true });
  }

  it("still finds a report at the last entry it tries", async () => {
    behind(LIMITS.latestEntries - 1);
    await expectRedirect("/workspace/prod/latest", view(0));
  });

  it("gives up after it, with a 404", async () => {
    behind(LIMITS.latestEntries);
    expect((await send("/workspace/prod/latest")).status).toBe(404);
    expect(bucket.calls).toEqual({ list: 1, get: LIMITS.latestEntries, head: LIMITS.latestEntries });
  });

  it("holds when R2 returns short pages", async () => {
    behind(40);
    // 9 keys, then 9 more: the second page brings more than are tried.
    bucket.shortPages = LIMITS.latestEntries - 1;
    expect((await send("/workspace/prod/latest")).status).toBe(404);
    expect(bucket.total).toBe(BOUND);
  });

  it("looks past keys outside the layout, in two lists and no more", async () => {
    run(0);
    for (let i = 0; i < 500; i++) bucket.putText(`index/workspaces/prod/0-${i}`, "x");
    await expectRedirect("/workspace/prod/latest", view(0));
    for (let i = 500; i < 1500; i++) bucket.putText(`index/workspaces/prod/0-${i}`, "x");
    bucket.resetCalls();
    touched = [];
    expect((await send("/workspace/prod/latest")).status).toBe(404);
    expect(bucket.calls).toEqual({ list: 2, get: 0, head: 0 });
  });

  it("is what the README states, under the 50 subrequests of Workers Free", () => {
    expect(BOUND).toBe(22);
    expect(readme).toContain(`${LIMITS.latestListPages} lists + ${LIMITS.latestEntries} gets + ${LIMITS.latestEntries} heads = **${BOUND}**`);
    expect(readme).toContain(`only the newest ${LIMITS.latestEntries}.`);
  });
});
