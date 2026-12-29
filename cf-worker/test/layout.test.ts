import { describe, expect, it } from "vitest";
import {
  compareRunsNewestFirst,
  epochMsToInv,
  invToEpochMs,
  parseIndexKey,
  parseRawPath,
  parseRunKey,
  parseViewPath,
  prScope,
  rawPath,
  runKey,
  viewPath,
} from "../src/layout";
import grammar from "../../fixtures/site-layout-grammar.json";
import { SHA_A } from "./fake-bucket";

const ref = { scope: "pr-12", sha: SHA_A, run: "123456-1", slug: "prod-eu" };

/** What a browser would send for a typed path: the URL parser's pathname. */
function pathname(path: string): string {
  return new URL(path, "https://plans.example.com").pathname;
}

describe("layout grammar", () => {
  it("round-trips keys and paths", () => {
    expect(runKey(ref, "index.html")).toBe(`runs/pr-12/${SHA_A}/123456-1/prod-eu/index.html`);
    expect(parseRunKey(runKey(ref, "run.json"))).toEqual({ ...ref, file: "run.json" });
    expect(parseViewPath(viewPath(ref))).toEqual(ref);
    expect(parseRawPath(rawPath(ref))).toEqual({ ...ref, file: "index.html" });
    expect(parseRawPath(`/runs/pr-12/${SHA_A}/123456-1/prod-eu/`)).toEqual({ ...ref, file: "index.html" });
    expect(parseRawPath(`/runs/manual/${SHA_A}/1-2/a/run.json`)).toMatchObject({ scope: "manual", run: "1-2", file: "run.json" });
  });

  it("parses index entries", () => {
    expect(parseIndexKey("index/workspaces/prod-eu/9998234567890-123456-1.json")).toEqual({
      key: "index/workspaces/prod-eu/9998234567890-123456-1.json",
      slug: "prod-eu",
      inv: "9998234567890",
      run: "123456-1",
    });
    expect(parseIndexKey("index/workspaces/prod-eu/998234567890-123456-1.json")).toBeUndefined();
    expect(parseIndexKey("index/workspaces/prod-eu/9998234567890-123456.json")).toBeUndefined();
    expect(parseIndexKey("index/workspaces/prod-eu/x/9998234567890-1-1.json")).toBeUndefined();
  });

  it.each([
    ["pr-0", "no pull request zero"],
    ["pr-012", "no leading zero"],
    ["pr-", "a number is required"],
    ["PR-12", "lower case only"],
    ["manual2", "only manual"],
  ])("refuses scope %s (%s)", (scope) => {
    expect(parseRunKey(`runs/${scope}/${SHA_A}/1-1/a/index.html`)).toBeUndefined();
  });

  it.each([
    ["a".repeat(39), "short"],
    ["A".repeat(40), "upper case"],
    ["g".repeat(40), "not hex"],
  ])("refuses commit %s (%s)", (sha) => {
    expect(parseRunKey(`runs/pr-1/${sha}/1-1/a/index.html`)).toBeUndefined();
  });

  it.each(["1", "1-0", "01-1", "1-01", "1-1-1", "x-1"])("refuses run %s", (run) => {
    expect(parseRunKey(`runs/pr-1/${SHA_A}/${run}/a/index.html`)).toBeUndefined();
  });

  it.each([".", "..", ".hidden", "-x", "_x", "Prod", "a b", "a%2Fb", "a/b", "", "a.b", "a_b", "x".repeat(81)])("refuses slug %j", (slug) => {
    expect(parseRunKey(`runs/pr-1/${SHA_A}/1-1/${slug}/index.html`)).toBeUndefined();
    expect(parseViewPath(`/view/pr-1/${SHA_A}/1-1/${slug}`)).toBeUndefined();
  });

  it("accepts the slugs tf-diff-viz writes", () => {
    for (const slug of ["prod", "prod-eu-west-1", "infra-aws", "0"]) {
      expect(parseRunKey(`runs/pr-1/${SHA_A}/1-1/${slug}/index.html`)?.slug).toBe(slug);
    }
  });

  it("serves only the two file names", () => {
    for (const file of ["index.htm", "plan.json", "index.html.bak", "INDEX.HTML", "run.json/"]) {
      expect(parseRawPath(`/runs/pr-1/${SHA_A}/1-1/a/${file}`)).toBeUndefined();
    }
  });

  it("cannot be walked out of runs/ with dot segments or escapes", () => {
    const attempts = [
      `/runs/pr-1/${SHA_A}/1-1/a/../../../../index/workspaces/a/x.json`,
      `/runs/pr-1/${SHA_A}/1-1/a/%2e%2e/%2e%2e/b/index.html`,
      `/runs/pr-1/${SHA_A}/1-1/a%2F..%2Fb/index.html`,
      `/runs/pr-1/${SHA_A}/1-1/a/index.html%00`,
      `/runs/pr-1/${SHA_A}/1-1/./a/index.html`,
      `/runs//pr-1/${SHA_A}/1-1/a/index.html`,
      `/runs/pr-1/${SHA_A}/1-1/a/index.html/`,
      `/runs/pr-1/${SHA_A}/1-1/a\\..\\b/index.html`,
    ];
    for (const attempt of attempts) {
      const parsed = parseRawPath(pathname(attempt));
      // Either refused, or (after the URL parser resolved dot segments) a plain, valid key.
      if (parsed) expect(runKey(parsed, parsed.file)).toMatch(/^runs\/pr-1\/a{40}\/1-1\/[a-z0-9][a-z0-9-]*\/(index\.html|run\.json)$/);
    }
    expect(parseRawPath(pathname(attempts[0]!))).toBeUndefined();
    expect(parseRawPath(pathname(attempts[1]!))).toBeUndefined();
    expect(parseRawPath(pathname(attempts[2]!))).toBeUndefined();
  });

  it("orders runs by id, then attempt, newest first", () => {
    const runs = ["99-1", "100-1", "100-2", "1000-1", "7-3"];
    expect([...runs].sort(compareRunsNewestFirst)).toEqual(["1000-1", "100-2", "100-1", "99-1", "7-3"]);
  });

  it("maps pull request numbers to scopes", () => {
    expect(prScope("12")).toBe("pr-12");
    expect(prScope("012")).toBeUndefined();
    expect(prScope("0")).toBeUndefined();
    expect(prScope("1e3")).toBeUndefined();
    expect(prScope("12345678901")).toBeUndefined();
  });

  it("decodes the inverted timestamp", () => {
    const ms = Date.parse("2026-12-01T10:00:00.000Z");
    const inv = String(9_999_999_999_999 - ms).padStart(13, "0");
    expect(invToEpochMs(inv)).toBe(ms);
  });
});

// The same edges __tests__/site.test.ts runs through the action.
describe("the grammar the action writes", () => {
  const expand = (value: string) => value.replace(/\{(.)\*(\d+)\}/g, (_all, char: string, n: string) => char.repeat(Number(n)));
  const parts = { slug: "a", scope: "pr-1", sha: SHA_A, run: "1-1" };

  for (const kind of ["slug", "scope", "sha", "run"] as const) {
    const accepted = (value: string) => {
      const p = { ...parts, [kind]: value };
      const dir = `${p.scope}/${p.sha}/${p.run}/${p.slug}`;
      const results = [parseRunKey(`runs/${dir}/index.html`), parseViewPath(`/view/${dir}`), parseRawPath(`/runs/${dir}/index.html`)];
      if (kind === "slug" || kind === "run") results.push(parseIndexKey(`index/workspaces/${p.slug}/9998234567890-${p.run}.json`) as never);
      return results.map((r) => r?.[kind]);
    };
    it.each(grammar[kind].valid.map(expand))(`reads the ${kind} %j`, (value) => {
      for (const got of accepted(value)) expect(got).toBe(value);
    });
    it.each(grammar[kind].invalid.map(expand))(`refuses the ${kind} %j`, (value) => {
      for (const got of accepted(value)) expect(got).toBeUndefined();
    });
  }

  it.each(grammar.inv.valid)("reads $inv as $createdAt", ({ createdAt, inv }) => {
    expect(parseIndexKey(`index/workspaces/a/${inv}-1-1.json`)?.inv).toBe(inv);
    expect(new Date(invToEpochMs(inv)).toISOString()).toBe(createdAt);
    expect(epochMsToInv(Date.parse(createdAt))).toBe(inv);
  });
  it.each(grammar.inv.invalid)("refuses $inv", ({ createdAt, inv }) => {
    expect(parseIndexKey(`index/workspaces/a/${inv}-1-1.json`)).toBeUndefined();
    expect(epochMsToInv(Date.parse(createdAt))).toBeUndefined();
  });
});
