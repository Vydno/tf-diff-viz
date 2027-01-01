import { describe, expect, it } from "vitest";

import { branchName, invertedTime, layoutKind, readRunRecord, recordJson, runRecord, siteFiles, siteLocation, SiteLayoutError, workspaceLabel, type SiteContext } from "../src/core/site";
import { emptyCounts } from "../src/core/types";
import { slugify } from "../src/core/util";
import { VERSION } from "../src/version";
import grammar from "../fixtures/site-layout-grammar.json";
import pkg from "../package.json";
import { assignWorkspaceUrls, workspaceUrlTemplate } from "../src/core/validate";
import type { WorkspaceReport } from "../src/core/types";

const SHA = "0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b";
const CONTEXT: SiteContext = { prNumber: 12, headSha: SHA, runId: "4242", runAttempt: "2", slug: "prod-eu-west-1" };

describe("siteLocation", () => {
  it("places a pull request's run under its number", () => {
    expect(siteLocation(CONTEXT)).toEqual({
      scope: "pr-12",
      pr: 12,
      sha: SHA,
      run: "4242-2",
      slug: "prod-eu-west-1",
      prefix: `runs/pr-12/${SHA}/4242-2/prod-eu-west-1/`,
    });
  });

  it("places any other run under manual", () => {
    const location = siteLocation({ ...CONTEXT, prNumber: undefined });
    expect(location.scope).toBe("manual");
    expect(location.pr).toBeNull();
    expect(location.prefix).toBe(`runs/manual/${SHA}/4242-2/prod-eu-west-1/`);
  });

  it("writes the sha in lowercase", () => {
    expect(siteLocation({ ...CONTEXT, headSha: SHA.toUpperCase() }).sha).toBe(SHA);
  });

  it("takes a run without an attempt as the first", () => {
    expect(siteLocation({ ...CONTEXT, runAttempt: undefined }).run).toBe("4242-1");
  });

  it.each([
    ["no sha", { headSha: undefined }],
    ["an empty sha", { headSha: "" }],
    ["a short sha", { headSha: "0a1b2c3" }],
    ["a sha with a slash", { headSha: `${SHA.slice(0, 39)}/` }],
    ["no run id", { runId: undefined }],
    ["a run id with a path", { runId: "../4242" }],
    ["an attempt that is not a number", { runAttempt: "1/../2" }],
  ])("fails with %s rather than write a wrong path", (_name, change) => {
    expect(() => siteLocation({ ...CONTEXT, ...change })).toThrow(SiteLayoutError);
  });

  it.each([
    ["a fraction", 1.5],
    ["a negative number", -1],
    ["a number too long", 10_000_000_000],
  ])("refuses %s as a pull request rather than file the run under manual", (_name, prNumber) => {
    expect(() => siteLocation({ ...CONTEXT, prNumber })).toThrow(/not a pull request number/);
  });
});

// The same edges cf-worker/test/layout.test.ts runs through the Worker.
describe("the layout grammar", () => {
  const expand = (value: string) => value.replace(/\{(.)\*(\d+)\}/g, (_all, char: string, n: string) => char.repeat(Number(n)));
  const place: Record<"slug" | "scope" | "sha" | "run", (value: string) => string> = {
    slug: (slug) => siteLocation({ ...CONTEXT, slug }).slug,
    scope: (scope) => siteLocation({ ...CONTEXT, prNumber: scope === "manual" ? undefined : Number(scope.slice(3)) }).scope,
    sha: (headSha) => siteLocation({ ...CONTEXT, headSha }).sha,
    run: (run) => {
      const dash = run.lastIndexOf("-");
      return siteLocation({ ...CONTEXT, runId: run.slice(0, dash), runAttempt: run.slice(dash + 1) }).run;
    },
  };

  for (const kind of ["slug", "scope", "sha", "run"] as const) {
    it.each(grammar[kind].valid.map(expand))(`writes the ${kind} %j`, (value) => {
      expect(place[kind](value)).toBe(value);
    });
    it.each(grammar[kind].invalid.map(expand))(`refuses the ${kind} %j`, (value) => {
      expect(() => place[kind](value)).toThrow(SiteLayoutError);
    });
  }

  it.each(grammar.inv.valid)("counts $createdAt down to $inv", ({ createdAt, inv }) => {
    expect(invertedTime(createdAt)).toBe(inv);
  });
  it.each(grammar.inv.invalid)("refuses the time $createdAt", ({ createdAt }) => {
    expect(() => invertedTime(createdAt)).toThrow(SiteLayoutError);
  });

  it("holds for whatever slugify gives", () => {
    for (const label of ["prod / eu-west-1", "Staging_US", "../..", "", "ünï", "-x-", `${"a".repeat(79)}--b`, "Z".repeat(500)]) {
      const slug = slugify(label);
      expect(siteLocation({ ...CONTEXT, slug }).slug).toBe(slug);
    }
  });
});

describe("invertedTime", () => {
  it("counts down from 9999999999999, with 13 digits", () => {
    expect(invertedTime("2026-12-17T09:30:00.000Z")).toBe(String(9999999999999 - Date.parse("2026-12-17T09:30:00.000Z")));
    expect(invertedTime("1970-01-01T00:00:00.000Z")).toBe("9999999999999");
    expect(invertedTime("2286-11-20T17:46:39.999Z")).toBe("0000000000000");
  });

  it("sorts a later run first as plain text", () => {
    const times = ["2026-01-01T00:00:00.000Z", "2026-12-17T09:30:00.000Z", "2026-12-17T09:30:00.001Z"];
    const keys = times.map(invertedTime);
    expect([...keys].sort()).toEqual([...keys].reverse());
    for (const key of keys) expect(key).toMatch(/^[0-9]{13}$/);
  });

  it("refuses a time it cannot place", () => {
    expect(() => invertedTime("not a time")).toThrow(SiteLayoutError);
  });
});

describe("run.json", () => {
  const location = siteLocation(CONTEXT);
  const record = runRecord(location, {
    workspace: "prod / eu-west-1",
    ref: "feature/x",
    actor: "octocat",
    repository: "acme/infra",
    runUrl: "https://github.com/acme/infra/actions/runs/4242",
    createdAt: "2026-12-17T09:30:00.000Z",
    counts: { ...emptyCounts(), create: 2, update: 1, delete: 1, replace: 1, read: 4, "no-op": 9 },
    hasChanges: true,
    sensitive: true,
  });

  it("holds the contract's keys, in its order", () => {
    expect(Object.keys(record)).toEqual([
      "schema",
      "version",
      "workspace",
      "slug",
      "scope",
      "pr",
      "sha",
      "ref",
      "actor",
      "repository",
      "run",
      "runUrl",
      "createdAt",
      "counts",
      "hasChanges",
      "destructive",
      "sensitive",
      "path",
    ]);
    expect(record).toEqual({
      schema: 1,
      version: pkg.version,
      workspace: "prod / eu-west-1",
      slug: "prod-eu-west-1",
      scope: "pr-12",
      pr: 12,
      sha: SHA,
      ref: "feature/x",
      actor: "octocat",
      repository: "acme/infra",
      run: "4242-2",
      runUrl: "https://github.com/acme/infra/actions/runs/4242",
      createdAt: "2026-12-17T09:30:00.000Z",
      counts: { create: 2, update: 1, delete: 1, replace: 1, total: 5 },
      hasChanges: true,
      destructive: true,
      sensitive: true,
      path: `runs/pr-12/${SHA}/4242-2/prod-eu-west-1/index.html`,
    });
  });

  it("carries the version of package.json", () => {
    expect(VERSION).toBe(pkg.version);
  });

  it("cuts long labels, so the record stays far below the Worker's 16 KiB", () => {
    const long = runRecord(siteLocation({ ...CONTEXT, slug: "x".repeat(80) }), {
      workspace: "\u{1F600}".repeat(5000),
      ref: "\u0001".repeat(5000),
      actor: "a".repeat(39),
      repository: `${"o".repeat(39)}/${"r".repeat(100)}`,
      runUrl: "https://github.com/acme/infra/actions/runs/4242",
      createdAt: "2026-12-17T09:30:00.000Z",
      counts: emptyCounts(),
      hasChanges: false,
      sensitive: false,
    });
    expect(long.workspace).toMatch(/^\u{1F600}{102}… [0-9a-f]{16}$/u);
    expect(Array.from(long.workspace)).toHaveLength(120);
    expect(Array.from(long.ref)).toHaveLength(200);
    expect(Buffer.byteLength(JSON.stringify(long, null, 2))).toBeLessThan(4096);
    const fits = { ...record, ref: "r".repeat(200) };
    expect(runRecord(location, fits as never).ref).toBe(fits.ref);
  });

  it("keeps long labels apart that differ only where they are cut", () => {
    const fits = "x".repeat(120);
    expect(workspaceLabel(fits)).toBe(fits);
    const [dev, prod] = [`${fits}/dev`, `${fits}/prod`].map(workspaceLabel);
    expect(dev).not.toBe(prod);
    expect(dev!.slice(0, 103)).toBe(prod!.slice(0, 103));
    for (const cut of [dev!, prod!]) expect(workspaceLabel(cut)).toBe(cut);
  });

  it.each([true, false])("takes hasChanges: %s as given, not from the counts", (hasChanges) => {
    const quiet = runRecord(siteLocation({ ...CONTEXT, prNumber: undefined }), {
      workspace: "dev",
      ref: "",
      actor: "",
      repository: "acme/infra",
      runUrl: "",
      createdAt: "2026-12-17T09:30:00.000Z",
      counts: { ...emptyCounts(), read: 3 },
      hasChanges,
      sensitive: false,
    });
    expect(quiet).toMatchObject({ pr: null, scope: "manual", hasChanges, destructive: false, sensitive: false });
    expect(quiet.counts).toEqual({ create: 0, update: 0, delete: 0, replace: 0, total: 0 });
  });

  it("is written three times over two paths, the record twice in the same bytes", () => {
    const files = siteFiles(location, record, "<!doctype html>");
    expect(files.map((f) => f.path)).toEqual([
      `runs/pr-12/${SHA}/4242-2/prod-eu-west-1/index.html`,
      `runs/pr-12/${SHA}/4242-2/prod-eu-west-1/run.json`,
      `index/workspaces/prod-eu-west-1/${invertedTime(record.createdAt)}-4242-2.json`,
    ]);
    expect(files[0]!.content).toBe("<!doctype html>");
    expect(files[1]!.content).toBe(`${JSON.stringify(record, null, 2)}\n`);
    expect(files[2]!.content).toBe(files[1]!.content);
  });
});

describe("reading a tree back", () => {
  const location = siteLocation(CONTEXT);
  const input = {
    workspace: "prod",
    ref: "",
    actor: "",
    repository: "acme/infra",
    runUrl: "",
    createdAt: "2026-12-17T09:30:00.000Z",
    counts: { ...emptyCounts(), create: 2, read: 4 },
    hasChanges: true,
    sensitive: false,
  };

  it("knows a record it wrote, resources only forgotten among them", () => {
    for (const counts of [input.counts, emptyCounts(), { ...emptyCounts(), forget: 3 }]) {
      for (const hasChanges of [true, false]) {
        const record = runRecord(location, { ...input, counts, hasChanges });
        expect(readRunRecord(location, recordJson(record))).toEqual(record);
      }
    }
  });

  it("does not know one from elsewhere, or with a total its counts are above", () => {
    const record = runRecord(location, input);
    expect(readRunRecord(siteLocation({ ...CONTEXT, slug: "other" }), recordJson(record))).toBeUndefined();
    expect(readRunRecord(location, recordJson({ ...record, counts: { ...record.counts, total: 1 } }))).toBeUndefined();
    expect(readRunRecord(location, recordJson({ ...record, createdAt: "yesterday" }))).toBeUndefined();
    expect(readRunRecord(location, recordJson({ ...record, hasChanges: "yes" as never }))).toBeUndefined();
    expect(readRunRecord(location, JSON.stringify(record))).toBeUndefined();
    for (const text of ["", "null", "[]", "{"]) expect(readRunRecord(location, text)).toBeUndefined();
  });

  it("has a place for every file it writes and the directories above them, and for no other", () => {
    for (const { path } of siteFiles(location, runRecord(location, input), "")) {
      const parts = path.split("/");
      expect(layoutKind(location, path)).toBe("file");
      for (let i = 1; i < parts.length; i++) expect(layoutKind(location, parts.slice(0, i).join("/"))).toBe("directory");
    }
    expect(layoutKind(location, `runs/pr-12/${SHA}/4242-2/another`)).toBe("directory");
    for (const path of ["", "run", "runs/pr-1", "foo/bar/baz/1-4242-2.json", "index/x", `runs/pr-12/${SHA}/4242-2/a..b`, `${location.prefix}a/index.html`, "index/workspaces/prod/a/1-4242-2.json"]) {
      expect(layoutKind(location, path)).toBeUndefined();
    }
  });
});

describe("branchName", () => {
  it.each([
    ["feature/x", "feature/x"],
    ["refs/heads/main", "main"],
    ["refs/heads/feature/x", "feature/x"],
    ["refs/tags/v1.0.0", ""],
    ["refs/pull/7/merge", ""],
    [undefined, ""],
    ["", ""],
  ])("names %j as %j", (ref, name) => {
    expect(branchName(ref)).toBe(name);
  });
});

describe("workspace-url", () => {
  const TEMPLATE = `https://plans.example.com/runs/pr-12/${SHA}/4242-1/{slug}/index.html`;
  const ws = (slug: string, reportUrl?: string): WorkspaceReport => ({ slug, ...(reportUrl ? { reportUrl } : {}) }) as WorkspaceReport;

  it("links each workspace to its own page", () => {
    const workspaces = [ws("dev"), ws("prod-eu-west-1", "https://evil.example/")];
    expect(assignWorkspaceUrls(workspaces, TEMPLATE)).toBe(true);
    expect(workspaces.map((w) => w.reportUrl)).toEqual([
      `https://plans.example.com/runs/pr-12/${SHA}/4242-1/dev/index.html`,
      `https://plans.example.com/runs/pr-12/${SHA}/4242-1/prod-eu-west-1/index.html`,
    ]);
  });

  it("takes {slug} in a query or a fragment, and more than once", () => {
    const workspaces = [ws("dev")];
    expect(assignWorkspaceUrls(workspaces, "https://plans.example.com/view?ws={slug}#{slug}")).toBe(true);
    expect(workspaces[0]!.reportUrl).toBe("https://plans.example.com/view?ws=dev#dev");
  });

  it.each([
    ["../../evil", "..%2F..%2Fevil"],
    ["a/b?c#d", "a%2Fb%3Fc%23d"],
    ["x\"><script>alert(1)</script>", "x%22%3E%3Cscript%3Ealert%281%29%3C%2Fscript%3E"],
    ["@evil.example", "%40evil.example"],
    ["sp ace", "sp%20ace"],
    ["ünï", "%C3%BCn%C3%AF"],
  ])("encodes the hostile slug %j into the path", (slug, encoded) => {
    const workspaces = [ws(slug)];
    expect(assignWorkspaceUrls(workspaces, TEMPLATE)).toBe(true);
    const url = new URL(workspaces[0]!.reportUrl!);
    expect(url.origin).toBe("https://plans.example.com");
    expect(url.pathname).toBe(`/runs/pr-12/${SHA}/4242-1/${encoded}/index.html`);
    expect(workspaces[0]!.reportUrl).not.toMatch(/[<>"'\s()]/);
  });

  it.each([
    ["no placeholder", "https://plans.example.com/index.html"],
    ["another placeholder", "https://plans.example.com/{sha}/{slug}/index.html"],
    ["a stray brace", "https://plans.example.com/{slug}/index.html}"],
    ["a misspelt placeholder", "https://plans.example.com/{Slug}/"],
    ["a placeholder in the host", "https://{slug}.plans.example.com/index.html"],
    ["a placeholder as the host", "https://{slug}/index.html"],
    ["a placeholder in the port", "https://plans.example.com:{slug}/"],
    ["a placeholder in the credentials", "https://{slug}@plans.example.com/"],
    ["credentials", "https://user:pass@plans.example.com/{slug}/"],
    ["javascript", "javascript:alert('{slug}')"],
    ["data", "data:text/html,{slug}"],
    ["no scheme", "plans.example.com/{slug}/"],
    ["a relative path", "/runs/{slug}/index.html"],
    ["nothing", ""],
    ["a placeholder alone", "{slug}"],
    ["a placeholder a .. takes out", "https://plans.example.com/../{slug}/../x"],
    ["one an encoded .. takes out", "https://plans.example.com/runs/{slug}/%2e%2e/x"],
    ["one a .. takes out of the path and leaves in the fragment", "https://plans.example.com/{slug}/../x#{slug}"],
    ["a placeholder in the fragment only", "https://plans.example.com/index.html#{slug}"],
  ])("refuses a template with %s and changes no link", (_name, template) => {
    expect(workspaceUrlTemplate(template)).toBeUndefined();
    const workspaces = [ws("dev", "https://plans.example.com/index.html#dev")];
    expect(assignWorkspaceUrls(workspaces, template)).toBe(false);
    expect(workspaces[0]!.reportUrl).toBe("https://plans.example.com/index.html#dev");
  });

  it("takes a template whose .. leaves the slug in", () => {
    const workspaces = [ws("dev")];
    expect(assignWorkspaceUrls(workspaces, "https://plans.example.com/old/../{slug}/index.html")).toBe(true);
    expect(workspaces[0]!.reportUrl).toBe("https://plans.example.com/dev/index.html");
    expect(workspaceUrlTemplate("https://plans.example.com/{slug}/../view/{slug}")).toBeDefined();
  });

  it("takes plain http", () => {
    expect(workspaceUrlTemplate("http://plans.internal/{slug}/")).toBe("http://plans.internal/{slug}/");
  });
});
