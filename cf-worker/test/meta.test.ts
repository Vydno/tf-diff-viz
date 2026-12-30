import { describe, expect, it } from "vitest";
import { cleanText, forgeLinks, forgeOrigin, parseRunMeta, safeHttpsUrl } from "../src/meta";
import { runJson, SHA_A, type RunSpec } from "./fake-bucket";

const spec: RunSpec = { scope: "pr-12", sha: SHA_A, run: "500-1", slug: "prod", createdAt: "2026-12-01T10:00:00.000Z" };
const expectAll = { scope: "pr-12", sha: SHA_A, run: "500-1", slug: "prod" };

function parse(patch: Record<string, unknown>, expect: Partial<typeof expectAll> = expectAll) {
  return parseRunMeta(JSON.stringify(runJson({ ...spec, patch })), expect);
}

describe("run.json validation", () => {
  it("accepts a well-formed file", () => {
    const meta = parse({});
    expect(meta).toMatchObject({
      ...expectAll,
      workspace: "infra/prod",
      pr: 12,
      ref: "feature/12",
      actor: "octocat",
      repository: "acme/infra",
      runUrl: "https://github.com/acme/infra/actions/runs/500/attempts/1",
      createdAt: "2026-12-01T10:00:00.000Z",
      createdMs: Date.parse("2026-12-01T10:00:00.000Z"),
      counts: { create: 1, update: 2, delete: 0, replace: 0, total: 3 },
      hasChanges: true,
      destructive: false,
      sensitive: false,
    });
    expect(forgeLinks(meta!)).toEqual({
      pr: "https://github.com/acme/infra/pull/12",
      commit: `https://github.com/acme/infra/commit/${SHA_A}`,
    });
  });

  it.each([
    ["not JSON", "{"],
    ["an array", "[]"],
    ["null", "null"],
  ])("refuses %s", (_name, text) => {
    expect(parseRunMeta(text, expectAll)).toBeUndefined();
  });

  it.each<[string, Record<string, unknown>]>([
    ["another schema", { schema: 2 }],
    ["a scope outside the grammar", { scope: "pr-012" }],
    ["a short commit", { sha: "abc123" }],
    ["a malformed run", { run: "500" }],
    ["a slug outside the grammar", { slug: "../prod" }],
    ["a pr that disagrees with the scope", { pr: 13 }],
    ["a pr given as a string", { pr: "12" }],
    ["a path elsewhere", { path: "runs/pr-12/x/index.html" }],
    ["a path to another workspace", { path: `runs/pr-12/${SHA_A}/500-1/other/index.html` }],
    ["negative counts", { counts: { create: -1, update: 0, delete: 0, replace: 0, total: 0 } }],
    ["fractional counts", { counts: { create: 0.5, update: 0, delete: 0, replace: 0, total: 0 } }],
    ["missing counts", { counts: { create: 1 } }],
    ["string flags", { destructive: "false" }],
    ["missing flags", { sensitive: undefined }],
  ])("refuses %s", (_name, patch) => {
    expect(parse(patch)).toBeUndefined();
  });

  it("refuses a file that describes another run than its key", () => {
    expect(parse({}, { ...expectAll, slug: "staging" })).toBeUndefined();
    expect(parse({}, { ...expectAll, run: "500-2" })).toBeUndefined();
    expect(parse({}, { ...expectAll, sha: "b".repeat(40) })).toBeUndefined();
    expect(parse({}, { slug: "prod", run: "500-1" })).toBeDefined();
  });

  it("requires pr to be null for manual runs", () => {
    const manual = { ...spec, scope: "manual" };
    const ok = parseRunMeta(JSON.stringify(runJson(manual)), { slug: "prod" });
    expect(ok?.pr).toBeNull();
    expect(forgeLinks(ok!).pr).toBeUndefined();
    expect(parseRunMeta(JSON.stringify(runJson({ ...manual, patch: { pr: 0 } })), {})).toBeUndefined();
  });

  it("drops display fields that look wrong without losing the entry", () => {
    const meta = parse({
      actor: "<script>",
      repository: "acme/infra/extra",
      runUrl: "javascript:alert(1)",
      createdAt: "yesterday",
    });
    expect(meta).toMatchObject({ actor: "", repository: "", runUrl: undefined, createdAt: undefined, createdMs: undefined });
    expect(forgeLinks(meta!)).toEqual({});
  });

  it.each(["dependabot[bot]", "octocat", "jane-doe_acme", "a".repeat(39), ""])("keeps the actor %j", (actor) => {
    expect(parse({ actor })?.actor).toBe(actor);
  });

  it("ignores keys it does not know, so a field can be added under schema 1", () => {
    expect(parse({ version: "9.9.9", later: { a: [1] } })).toEqual(parse({ version: undefined }));
  });

  it("cleans labels of control and bidirectional characters", () => {
    const rlo = String.fromCodePoint(0x202e);
    const zwsp = String.fromCodePoint(0x200b);
    const meta = parse({ workspace: `prod${rlo}lave${zwsp}\n\tx`, ref: "feature/\u0000x" });
    expect(meta?.workspace).toBe("prod lave x");
    expect(meta?.ref).toBe("feature/ x");
    expect(parse({ workspace: "   " })?.workspace).toBe("prod");
    expect(parse({ workspace: 42 })?.workspace).toBe("prod");
  });

  it("shortens long labels", () => {
    expect(cleanText("x".repeat(500), 120)).toHaveLength(120);
    expect(cleanText("x".repeat(500), 120).endsWith("…")).toBe(true);
    expect(cleanText("😀".repeat(200), 10)).toBe(`${"😀".repeat(9)}…`);
  });

  it("normalises times", () => {
    expect(parse({ createdAt: "2026-12-01T12:00:00+02:00" })?.createdAt).toBe("2026-12-01T10:00:00.000Z");
    expect(parse({ createdAt: "2026-13-45T99:00:00Z" })?.createdAt).toBeUndefined();
    expect(parse({ createdAt: 1764583200000 })?.createdAt).toBeUndefined();
  });
});

describe("the forge origin", () => {
  it.each<[string | undefined, string | undefined]>([
    [undefined, "https://github.com"],
    [" ", "https://github.com"],
    ["https://ghe.example.com", "https://ghe.example.com"],
    ["https://GHE.example.com:443/", "https://ghe.example.com"],
    ["https://ghe.example.com:8443", "https://ghe.example.com:8443"],
    ["ghe.example.com", undefined],
    ["http://ghe.example.com", undefined],
    ["https://ghe.example.com/path", undefined],
    ["https://ghe.example.com/?x", undefined],
    ["https://u:p@ghe.example.com", undefined],
    ["javascript:alert(1)", undefined],
  ])("reads %j as %j", (value, origin) => {
    expect(forgeOrigin(value)).toBe(origin);
  });

  it.each([
    "https://evil.example/x",
    "https://github.com.evil.example/acme/infra",
    "https://github.com:8443/acme/infra",
    "https://github.com@evil.example/acme/infra",
    "https://gist.github.com/x",
  ])("drops the run URL %s and the links made from it", (runUrl) => {
    const meta = parse({ runUrl });
    expect(meta?.runUrl).toBeUndefined();
    expect(forgeLinks(meta!)).toEqual({});
  });

  it("accepts a GitHub Enterprise Server host when it is the one set", () => {
    const read = (runUrl: string) => parseRunMeta(JSON.stringify(runJson({ ...spec, patch: { runUrl } })), expectAll, "https://ghe.example.com");
    expect(forgeLinks(read("https://ghe.example.com/acme/infra/actions/runs/500")!).pr).toBe("https://ghe.example.com/acme/infra/pull/12");
    expect(read("https://github.com/acme/infra/actions/runs/500")?.runUrl).toBeUndefined();
  });
});

describe("safeHttpsUrl", () => {
  it.each([
    ["https://github.com/acme/infra/actions/runs/1", "https://github.com/acme/infra/actions/runs/1"],
    ["https://ghe.example.com/a/b", "https://ghe.example.com/a/b"],
    ["http://github.com/a", undefined],
    ["javascript:alert(1)", undefined],
    ["data:text/html,x", undefined],
    ["https://user:pass@github.com/", undefined],
    ["//github.com/a", undefined],
    ["/relative", undefined],
    [" https://github.com/", "https://github.com/"],
    [42, undefined],
  ])("%j → %j", (input, output) => {
    expect(safeHttpsUrl(input)).toBe(output);
  });
});
