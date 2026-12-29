import { describe, expect, it } from "vitest";

import { branchName, invertedTime, runRecord, siteFiles, siteLocation, SiteLayoutError, type SiteContext } from "../src/core/site";
import { emptyCounts } from "../src/core/types";
import { slugify } from "../src/core/util";
import { VERSION } from "../src/core/version";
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
      sensitive: false,
    });
    expect(long.workspace).toBe(`${"\u{1F600}".repeat(119)}…`);
    expect(Array.from(long.ref)).toHaveLength(200);
    expect(Buffer.byteLength(JSON.stringify(long, null, 2))).toBeLessThan(4096);
    const fits = { ...record, ref: "r".repeat(200) };
    expect(runRecord(location, fits as never).ref).toBe(fits.ref);
  });

  it("says a plan with nothing to do has no changes", () => {
    const quiet = runRecord(siteLocation({ ...CONTEXT, prNumber: undefined }), {
      workspace: "dev",
      ref: "",
      actor: "",
      repository: "acme/infra",
      runUrl: "",
      createdAt: "2026-12-17T09:30:00.000Z",
      counts: { ...emptyCounts(), read: 3 },
      sensitive: false,
    });
    expect(quiet).toMatchObject({ pr: null, scope: "manual", hasChanges: false, destructive: false, sensitive: false });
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
  ])("refuses a template with %s and changes no link", (_name, template) => {
    expect(workspaceUrlTemplate(template)).toBeUndefined();
    const workspaces = [ws("dev", "https://plans.example.com/index.html#dev")];
    expect(assignWorkspaceUrls(workspaces, template)).toBe(false);
    expect(workspaces[0]!.reportUrl).toBe("https://plans.example.com/index.html#dev");
  });

  it("takes plain http", () => {
    expect(workspaceUrlTemplate("http://plans.internal/{slug}/")).toBe("http://plans.internal/{slug}/");
  });
});
