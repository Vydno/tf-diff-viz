/** The site under a path prefix (BASE_PATH): what it answers, and that no address it writes leaves the prefix but the link back (HOME_URL). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import { createHandler } from "../src/index";
import { hostLink, Site } from "../src/site";
import { MetaCache } from "../src/store";
import { STYLESHEET_PATH } from "../src/style";
import wranglerText from "../wrangler.jsonc?raw";
import { addRun, at, FakeBucket, inv, SHA_A, SHA_B, SHA_C } from "./fake-bucket";
import { AUD, certsFetcher, claims, ISSUER, NOW, sign } from "./tokens";

const ORIGIN = "https://plans.example.com";

const sources = import.meta.glob("../src/*.ts", { query: "?raw", import: "default", eager: true });
/** They build or match paths themselves. A link in HTML has to come from Site there too. */
const PATHS_ALLOWED = ["site.ts", "layout.ts", "index.ts", "store.ts", "access.ts", "style.ts"];

/** The lines that write an address without Site, each with what to do. */
function strayAddresses(file: string, source: string): string[] {
  // Quoted any other way, or not at all, an address would also escape addresses() below.
  const stray = [/\b(?:href|src|action)=(?!"(?:\$\{|#))/];
  if (!PATHS_ALLOWED.includes(file)) stray.push(/["'`]\/[\w$?"'`]/, /\b(?:viewPath|rawPath|scopePath|STYLESHEET_PATH)\b/);
  return source.split("\n").flatMap((line, i) => {
    const code = /^\s*(?:\/?\*|\/\/)/.test(line) ? "" : line.replace(/\s\/\/ .*/, "");
    return stray.some((pattern) => pattern.test(code)) ? [`${file}:${i + 1}: take this address from Site, which adds BASE_PATH: ${line.trim()}`] : [];
  });
}

let bucket: FakeBucket;
let handle: ReturnType<typeof createHandler>;

beforeEach(() => {
  bucket = new FakeBucket();
  handle = createHandler({ now: () => NOW, cache: new MetaCache(), fetch: certsFetcher(), keyCaches: new Map() });
  for (const level of ["warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => void vi.restoreAllMocks());

function send(path: string, basePath?: string, vars: Partial<Env> = { ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" }, init: RequestInit = {}): Promise<Response> {
  return handle(new Request(ORIGIN + path, init), { BUCKET: bucket, BASE_PATH: basePath, ...vars });
}

/** Every kind of page and link: pagers, attempts, a manual run, a report without run.json and a run.json without report. */
function history(): void {
  for (let i = 0; i < 45; i++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + i}-1`, slug: "many", createdAt: at(i) });
  for (const slug of ["network", "prod", "staging"]) addRun(bucket, { scope: "pr-12", sha: SHA_B, run: "200-1", slug, createdAt: at(50) });
  addRun(bucket, { scope: "pr-12", sha: SHA_B, run: "200-2", slug: "staging", createdAt: at(55) });
  addRun(bucket, { scope: "pr-12", sha: SHA_C, run: "210-1", slug: "prod", createdAt: at(60) });
  addRun(bucket, { scope: "pr-12", sha: SHA_C, run: "210-1", slug: "bare", createdAt: at(60), noMeta: true });
  addRun(bucket, { scope: "pr-12", sha: SHA_C, run: "210-1", slug: "gone", createdAt: at(60), noReport: true });
  addRun(bucket, { scope: "manual", sha: SHA_C, run: "220-1", slug: "prod", createdAt: at(70) });
}

/** A run and an index too long to read in full. ws-99 is not among the 100 workspaces the home page merges. */
function crowded(): void {
  for (let i = 0; i < 505; i++) addRun(bucket, { scope: "pr-3", sha: SHA_A, run: "300-1", slug: `ws-${i}`, createdAt: at(0) });
  for (let i = 1; i <= 2100; i++) bucket.putText(`index/workspaces/ws-99/${inv(at(i))}-${1000 + i}-1.json`, "{}");
}

/** Every address in a response: attributes, styles and Location. */
function addresses(res: Response, body: string): string[] {
  const found = [...body.matchAll(/\b(?:href|src|action)="([^"]*)"|url\(([^)]*)\)/g)].map((m) => (m[1] ?? m[2]!).replace(/&amp;/g, "&"));
  const location = res.headers.get("Location");
  return location === null ? found : [...found, location];
}

const elsewhere = (address: string) => address.startsWith("https://github.com/") || address.startsWith("data:") || address === "#main";

/**
 * One page under the prefix: no address leaves it, and apart from the prefix
 * the response is the one a site at the root gives. Returns its own addresses.
 */
async function check(path: string, status: number, base = "/live"): Promise<string[]> {
  const res = await send(base + path, base);
  const body = await res.text();
  expect(res.status, path).toBe(status);
  const own = addresses(res, body).filter((a) => !elsewhere(a));
  expect(own.filter((a) => !a.startsWith(`${base}/`)), `addresses on ${path} outside ${base}`).toEqual([]);

  const atRoot = await send(path);
  expect(atRoot.status, path).toBe(status);
  expect(body.replaceAll(`="${base}/`, '="/'), path).toBe(await atRoot.text());
  expect([...res.headers], path).toEqual([...atRoot.headers]);
  return own.map((a) => a.slice(base.length));
}

describe("the value", () => {
  it.each(["/live", "/a/b/c", "/tf-diff_viz.v1~x", "/.well-known", "/...", "/0"])("takes %j", async (base) => {
    expect((await send(`${base}/`, base)).status).toBe(200);
    expect(Site.at(base)?.pulls()).toBe(`${base}/pr`);
  });

  it.each(["/", "live", "/live/", "//live", "/a//b", "//", "/.", "/..", "/a/../b", "/a/.", "/./a", "/a b", " /live", "/live ", "/live\n", " ", "/live?x", "/live#x", "/li%76e", "/live\\x", "/é", '/"x', "https://plans.example.com/live"])(
    "answers 500 to %j, without a look at the bucket",
    async (base) => {
      for (const path of ["/", "/live/", "/live/pr"]) {
        const res = await send(path, base);
        expect(res.status).toBe(500);
        expect(await res.text()).toBe('BASE_PATH must be empty or a path such as "/live", without a trailing slash\n');
      }
      expect(bucket.total).toBe(0);
    },
  );

  it("ships empty, which is the root of the host", async () => {
    expect(JSON.parse(wranglerText.replace(/^\s*\/\/.*$/gm, ""))).toMatchObject({ vars: { BASE_PATH: "" } });
    for (const base of [undefined, ""]) {
      expect((await send("/pr", base)).status).toBe(200);
      expect((await send("/live/pr", base)).status).toBe(404);
    }
  });
});

describe("routing", () => {
  it.each(["/", "/pr", "/liv", "/livex", "/livex/", "/live-2/pr", "/LIVE/", "/x/live/", "//live/", "/live/../pr", "/live/live/", "/live//pr", "/live%2Fpr", STYLESHEET_PATH, `/runs/pr-1/${SHA_A}/100-1/many/index.html`])(
    "answers 404 to %s, with links into the prefix",
    async (path) => {
      history();
      const res = await send(path, "/live");
      const body = await res.text();
      expect(res.status).toBe(404);
      expect(body).toContain('<a href="/live/">Back to recent runs</a>');
      expect(addresses(res, body).filter((a) => !elsewhere(a) && !a.startsWith("/live/"))).toEqual([]);
      expect(bucket.total).toBe(0);
    },
  );

  it("takes the prefix off by whole segments", () => {
    const site = Site.at("/live")!;
    expect(["/live/", "/live/pr", "/live/live/"].map((p) => site.pathOf(p))).toEqual(["/", "/pr", "/live/"]);
    for (const path of ["/", "/live", "/livex", "/livex/pr", "/live-2/pr", "/x/live/"]) expect(site.pathOf(path), path).toBeUndefined();
  });

  it.each(["GET", "HEAD"])("redirects the bare prefix to its home page, query kept (%s)", async (method) => {
    for (const [path, to] of [["/live", "/live/"], ["/live?after=x&y=%20", "/live/?after=x&y=%20"]] as const) {
      const res = await send(path, "/live", undefined, { method });
      expect(res.status).toBe(308);
      expect(res.headers.get("Location")).toBe(to);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("checks the Access token first, inside the prefix and outside", async () => {
    history();
    const checked = { ACCESS_TEAM_DOMAIN: ISSUER, ACCESS_AUD: AUD };
    const headers = { "Cf-Access-Jwt-Assertion": await sign(claims()) };
    for (const [path, status] of [["/live", 308], ["/live/", 200], [`/live${STYLESHEET_PATH}`, 200], [`/live/runs/pr-1/${SHA_A}/100-1/many/index.html`, 200], ["/", 404]] as const) {
      bucket.resetCalls();
      expect((await send(path, "/live", checked)).status, path).toBe(403);
      expect((await send(path, "/live", {})).status, path).toBe(500);
      expect(bucket.total, path).toBe(0);
      expect((await send(path, "/live", checked, { headers })).status, path).toBe(status);
    }
  });
});

describe("addresses", () => {
  it.each(["/live", "/a/b"])("a crawl from the home page finds none outside %s", async (base) => {
    history();
    const seen = new Set(["/"]);
    for (const path of seen) for (const next of await check(path, 200, base)) seen.add(next);
    // Each kind of address was found, so each kind of page was read.
    const kinds = ["/?after=", "/pr", "/pr/12", `/pr/12?sha=${SHA_B}`, "/pr/1?page=2", `/pr/1?sha=${SHA_A}&page=2`, "/manual", "/workspace", "/workspace/many", "/workspace/many?cursor=", "/view/", "/runs/", STYLESHEET_PATH];
    for (const kind of kinds) expect([...seen].some((path) => (/[=/]$/.test(kind) ? path.startsWith(kind) : path === kind)), kind).toBe(true);
  });

  it("a page that only an old link leads to has none outside", async () => {
    history();
    expect(await check(`/view/pr-12/${SHA_B}/200-2/prod`, 404)).toEqual(expect.arrayContaining([`/view/pr-12/${SHA_B}/200-1/prod`, "/workspace/prod"]));
    for (const path of ["/?after=x", "/pr/12?page=x", "/workspace/many?cursor=%20", "/workspace/many?cursor=x"]) await check(path, 400);
    for (const path of ["/nope", "/pr/0", "/workspace/A", "/runs/x"]) await check(path, 404);
    await check(`/runs/pr-12/${SHA_B}/200-1/prod/`, 200);
    await check(`/runs/pr-12/${SHA_B}/200-1/prod/run.json`, 200);
    Object.assign(bucket, { list: async () => Promise.reject(new Error("unavailable")) });
    await check("/", 502);
  });

  it("the notes on long runs and indexes have none outside", async () => {
    crowded();
    expect(await (await send("/live/", "/live")).text()).toContain("only part of this run");
    await check("/", 200);
    const view = `/view/pr-3/${SHA_A}/300-1/ws-99`;
    expect(await (await send(`/live${view}`, "/live")).text()).toContain("too long to search in full");
    await check(view, 200);
  });

  it("come from Site in the source, so a new link has the prefix too", () => {
    expect(Object.keys(sources)).toContain("../src/views.ts");
    expect(Object.entries(sources).flatMap(([file, source]) => strayAddresses(file.replace("../src/", ""), source))).toEqual([]);
  });

  it("are found with their line in any file, but not in a comment", () => {
    const comments = '/**\n * href="/pr" and `/pr`\n */\n// src="/x"\nconst a = 1; // href="/y"\n';
    expect(strayAddresses("new.ts", comments)).toEqual([]);
    for (const line of ['html`<a href="/pr">`', "html`<a href='${x}'>`", "html`<a href=${x}>`", "const to = `/pr/${n}`;", "viewPath(ref)"]) {
      expect(strayAddresses("new.ts", `${comments}${line}\n`)).toEqual([`new.ts:6: take this address from Site, which adds BASE_PATH: ${line}`]);
    }
    expect(strayAddresses("site.ts", 'html`<a href="/pr">`')).toHaveLength(1);
  });
});

describe("the link back to the host (HOME_URL)", () => {
  const open = { ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" };
  const link = (href: string, label: string) => `\n<a href="${href}">← ${label}</a>`;
  /** One address of each kind of answer, error pages included, with its status. */
  const answers: [string, number][] = [
    ["/", 200], ["/?after=x", 400], ["/pr", 200], ["/pr/12", 200], ["/manual", 200], ["/workspace", 200], ["/workspace/many", 200],
    [`/view/pr-12/${SHA_C}/210-1/prod`, 200], [`/view/pr-12/${SHA_C}/210-1/gone`, 200], [`/view/pr-12/${SHA_B}/200-2/prod`, 404], ["/nope", 404],
  ];
  const noPage: [string, number][] = [["/workspace/prod/latest", 302], [STYLESHEET_PATH, 200], [`/runs/pr-12/${SHA_B}/200-1/prod/index.html`, 200], [`/runs/pr-12/${SHA_B}/200-1/prod/run.json`, 200], ["/runs/x", 404]];

  it("is on every page once, and is the only thing that changes", async () => {
    history();
    for (const base of ["", "/live"]) {
      for (const [path, status] of answers) {
        const without = await (await send(base + path, base)).text();
        const res = await send(base + path, base, { ...open, HOME_URL: "/", HOME_LABEL: "Product" });
        const body = await res.text();
        expect(res.status, path).toBe(status);
        expect(body.split(link("/", "Product")), path).toHaveLength(2);
        expect(body.replace(link("/", "Product"), ""), path).toBe(without);
        if (base) expect(addresses(res, body).filter((a) => !elsewhere(a) && !a.startsWith("/live/")), path).toEqual(["/"]);
      }
      for (const [path, status] of noPage) {
        const [without, res] = [await send(base + path, base), await send(base + path, base, { ...open, HOME_URL: "/" })];
        expect(res.status, path).toBe(status);
        expect([...res.headers], path).toEqual([...without.headers]);
        expect(await res.text(), path).toBe(await without.text());
      }
    }
    Object.assign(bucket, { list: async () => Promise.reject(new Error("unavailable")) });
    const failed = await send("/", "", { ...open, HOME_URL: "/" });
    expect(failed.status).toBe(502);
    expect(await failed.text()).toContain(link("/", "Back to site"));
  });

  it("ships empty, and empty is no link whatever the label", async () => {
    expect(JSON.parse(wranglerText.replace(/^\s*\/\/.*$/gm, ""))).toMatchObject({ vars: { HOME_URL: "", HOME_LABEL: "" } });
    const without = await (await send("/")).text();
    for (const HOME_LABEL of [undefined, "", "Product"]) expect(await (await send("/", "", { ...open, HOME_URL: "", HOME_LABEL })).text()).toBe(without);
  });

  it("escapes the label and the address", async () => {
    const body = await (await send("/", "", { ...open, HOME_URL: "/a?b='c'&d", HOME_LABEL: '<img src="x">&' })).text();
    expect(body).toContain(link("/a?b=&#39;c&#39;&amp;d", "&lt;img src=&quot;x&quot;&gt;&amp;"));
  });

  it.each(["/", "/docs/", "/a?b=c#d", "https://www.example.com", "https://www.example.com:8443/a/", "https://[::1]/"])("takes %j", (url) => {
    expect(hostLink(url, " ")).toEqual({ href: url, label: "Back to site" });
  });

  it.each(["//evil.example", "/\\evil.example", "/\t/evil.example", "docs", "./", "#x", "?x", " /", "/ ", "/\n", "/a b", "/é", '/"x', "http://www.example.com/", "HTTPS://www.example.com/", "https:/www.example.com", "https://", "https:///x", "https://:1/", "https://a:b@example.com/", "https://a@example.com/", "https://a:99999/", "javascript:alert(1)", "data:text/html,x"])(
    "answers 500 to %j, without a look at the bucket",
    async (url) => {
      const res = await send("/", "", { ...open, HOME_URL: url });
      expect(res.status).toBe(500);
      expect(await res.text()).toBe('HOME_URL must be empty, an https URL or a path such as "/"\n');
      expect(bucket.total).toBe(0);
    },
  );
});
