/**
 * The two halves of docs/site-layout.md against each other: a tree written by
 * the real report action, read by the real worker. Everything else in this
 * directory uses a hand-written bucket, which would keep agreeing with the
 * worker after the action had moved on.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createHandler } from "../src/index";
import { epochMsToInv, parseIndexKey, parseRunKey } from "../src/layout";
import { parseRunMeta } from "../src/meta";
import { MetaCache } from "../src/store";
import { actionTree } from "./action-tree.mjs";
import { FakeBucket, SHA_A, SHA_B } from "./fake-bucket";

const LONG_REF = `feature/${"x".repeat(240)}`;
const PULL = { number: 12, ref: "feature/x" };

const PROD = `pr-12/${SHA_A}/500-1/prod-eu-west-1`;
const STAGING = `pr-12/${SHA_A}/500-1/staging-us`;
const RERUN = `pr-12/${SHA_A}/500-2/staging-us`;
const BOT = `pr-13/${SHA_B}/510-1/prod-eu-west-1`;
const TAG = `manual/${SHA_B}/520-1/prod-eu-west-1`;
const ALL = [PROD, STAGING, RERUN, BOT, TAG];

let tree: Map<string, string>;
let get: (path: string) => Promise<{ status: number; type: string; body: string }>;

beforeAll(() => {
  tree = actionTree([
    // One job over two workspaces, one of them unmasked, then a re-run that plans only the other.
    { plan: "plan-sensitive.json", label: "prod / eu-west-1", sha: SHA_A, runId: "500", job: "plan", pull: PULL, actor: "octocat", showSensitive: true },
    { plan: "plan-mixed.json", label: "Staging", slug: "Staging_US", sha: SHA_A, runId: "500", job: "plan", pull: PULL, actor: "octocat" },
    { plan: "plan-mixed.json", label: "Staging", slug: "Staging_US", sha: SHA_A, runId: "500", attempt: "2", pull: PULL, actor: "jane-doe_acme" },
    { plan: "plan-no-changes.json", label: "prod / eu-west-1", sha: SHA_B, runId: "510", pull: { number: 13, ref: LONG_REF }, actor: "dependabot[bot]" },
    // No pull request, no branch, no actor, and a label past the limit.
    { plan: "plan-mixed.json", label: `prod ${"y".repeat(300)}`, slug: "prod-eu-west-1", sha: SHA_B, runId: "520", ref: "refs/tags/v1.0.0" },
  ]);
  const bucket = new FakeBucket();
  for (const [key, content] of tree) bucket.putText(key, content);
  const handle = createHandler({ cache: new MetaCache() });
  get = async (path) => {
    const res = await handle(new Request(`https://plans.example.com${path}`), { BUCKET: bucket, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" });
    return { status: res.status, type: res.headers.get("Content-Type") ?? "", body: await res.text() };
  };
}, 60_000);

const views = (body: string) => [...new Set([...body.matchAll(/href="\/view\/([^"]*)"/g)].map((m) => m[1]!))].sort();

describe("a tree the action wrote", () => {
  it("holds nothing but keys the worker knows", () => {
    expect(tree.size).toBe(3 * ALL.length);
    for (const key of tree.keys()) expect(parseRunKey(key) ?? parseIndexKey(key), key).toBeDefined();
    for (const leg of ALL) for (const file of ["index.html", "run.json"]) expect([...tree.keys()]).toContain(`runs/${leg}/${file}`);
  });

  it("has records the worker takes field for field", () => {
    for (const [key, content] of tree) {
      const ref = parseRunKey(key) ?? parseIndexKey(key)!;
      if ("file" in ref && ref.file === "index.html") continue;
      const record = JSON.parse(content) as Record<string, unknown>;
      const expected = "file" in ref ? { scope: ref.scope, sha: ref.sha, run: ref.run, slug: ref.slug } : { slug: ref.slug, run: ref.run };
      const { schema, version, path, ...fields } = record;
      expect(schema).toBe(1);
      expect(version).toMatch(/^\d+\.\d+\.\d+/);
      const createdMs = Date.parse(record["createdAt"] as string);
      // Any field the worker dropped, cut or renamed differs here.
      expect(parseRunMeta(content, expected), key).toEqual({ ...fields, createdMs });
      if ("inv" in ref) {
        expect(epochMsToInv(createdMs)).toBe(ref.inv);
        expect(tree.get((path as string).replace("index.html", "run.json"))).toBe(content);
      }
    }
  });

  it("lists every run on the home page, a run's workspaces together", async () => {
    const { status, body } = await get("/");
    expect(status).toBe(200);
    expect(views(body)).toEqual([...ALL].sort());
    expect(body).not.toContain("skipped");
    const cards = body.split('<section class="run"').slice(1);
    expect(cards).toHaveLength(4);
    expect(views(cards.at(-1)!)).toEqual([PROD, STAGING]);
    expect(cards.at(-1)).toContain("unmasked");
    for (const actor of ["octocat", "jane-doe_acme", "dependabot[bot]"]) expect(body).toContain(`by ${actor}`);
  });

  it("answers every other list", async () => {
    const lists: [string, string[]][] = [
      ["/pr/12", [PROD, STAGING, RERUN]],
      [`/pr/12?sha=${SHA_A}`, [PROD, STAGING, RERUN]],
      ["/pr/13", [BOT]],
      ["/manual", [TAG]],
      ["/workspace/prod-eu-west-1", [PROD, BOT, TAG]],
      ["/workspace/staging-us", [STAGING, RERUN]],
    ];
    for (const [path, expected] of lists) {
      const { status, body } = await get(path);
      expect(status, path).toBe(200);
      expect(views(body), path).toEqual([...expected].sort());
      expect(body, path).not.toMatch(/skipped|no run\.json|could not be read/);
    }
    const prs = await get("/pr");
    for (const href of ["/pr/12", "/pr/13", "/manual"]) expect(prs.body).toContain(`href="${href}"`);
    const workspaces = await get("/workspace");
    for (const slug of ["prod-eu-west-1", "staging-us"]) expect(workspaces.body).toContain(`href="/workspace/${slug}"`);
  });

  it.each(ALL)("shows and serves %s", async (leg) => {
    const view = await get(`/view/${leg}`);
    expect(view.status).toBe(200);
    expect(view.body).toContain(`src="/runs/${leg}/index.html"`);
    expect(view.body).not.toMatch(/no run\.json|could not be read/);
    const report = await get(`/runs/${leg}/index.html`);
    expect(report).toMatchObject({ status: 200, type: "text/html; charset=utf-8", body: tree.get(`runs/${leg}/index.html`) });
    const record = await get(`/runs/${leg}/run.json`);
    expect(record).toMatchObject({ status: 200, type: "application/json; charset=utf-8", body: tree.get(`runs/${leg}/run.json`) });
  });

  it("links the attempts of a run", async () => {
    expect((await get(`/view/${RERUN}`)).body).toContain(`href="/view/${PROD}"`);
    const missed = await get(`/view/${PROD.replace("500-1", "500-2")}`);
    expect(missed.status).toBe(404);
    expect(views(missed.body)).toEqual([PROD]);
  });
});
