/**
 * Redaction is the one thing this tool must never get wrong: the model file is
 * uploaded as a build artifact and the comment is world-readable on public
 * repositories. Every path that emits a value without descending into it has to
 * consult the whole shadow subtree, not just its root.
 */
import { describe, expect, it } from "vitest";
import { diffAttributes, shadowContainsTrue } from "../src/core/attrdiff";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { renderComment } from "../src/core/render/markdown";
import { addCounts, emptyCounts, type AggregateReport, type WorkspaceReport } from "../src/core/types";

const SECRET = "TOPSECRET-do-not-print";

describe("shadowContainsTrue", () => {
  it.each([
    [true, true],
    [false, false],
    [undefined, false],
    [null, false],
    [{}, false],
    [{ a: false }, false],
    [{ a: true }, true],
    [{ a: { b: { c: true } } }, true],
    [[false, false], false],
    [[false, { x: true }], true],
  ])("scans %j as %s", (spec, expected) => {
    expect(shadowContainsTrue(spec)).toBe(expected);
  });

  it("errs towards redaction on pathological nesting", () => {
    let deep: unknown = true;
    for (let i = 0; i < 200; i++) deep = { nested: deep };
    expect(shadowContainsTrue(deep)).toBe(true);
  });
});

describe("diffAttributes redaction", () => {
  it("masks a nested secret when the whole subtree becomes unknown", () => {
    const result = diffAttributes(
      { config: { user: "admin", password: SECRET } },
      {},
      { config: true },
      { config: { password: true } },
      { config: { password: true } },
    );
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(result.attrs[0]).toMatchObject({ path: "config", beforeSensitive: true, before: undefined });
  });

  it("masks a nested secret when maxDepth stops the walk above it", () => {
    const result = diffAttributes(
      { a: { b: { c: { password: SECRET } } } },
      { a: { b: { c: { password: "other" } } } },
      {},
      { a: { b: { c: { password: true } } } },
      { a: { b: { c: { password: true } } } },
      { maxDepth: 2 },
    );
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });

  it("masks a nested secret when a container turns into a scalar", () => {
    const result = diffAttributes(
      { creds: { token: SECRET } },
      { creds: "moved-to-secrets-manager" },
      {},
      { creds: { token: true } },
      {},
    );
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });

  it("masks a secret nested inside a list element", () => {
    const result = diffAttributes(
      { rules: [{ name: "a", secret: SECRET }] },
      {},
      { rules: true },
      { rules: [{ secret: true }] },
      {},
    );
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });

  it("still masks only the secret leaf when it can descend normally", () => {
    const result = diffAttributes(
      { config: { user: "admin", password: SECRET } },
      { config: { user: "root", password: "changed" } },
      {},
      { config: { password: true } },
      { config: { password: true } },
    );
    const paths = result.attrs.map((a) => a.path);
    expect(paths).toEqual(["config.password", "config.user"]);

    const user = result.attrs.find((a) => a.path === "config.user")!;
    expect(user.before).toBe("admin"); // not over-redacted
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });
});

describe("output redaction", () => {
  const planWithOutput = (before: unknown, after: unknown, sensitive: unknown) => ({
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: [],
    output_changes: {
      db: {
        actions: ["update"],
        before,
        after,
        after_unknown: false,
        before_sensitive: sensitive,
        after_sensitive: sensitive,
      },
    },
  });

  it("redacts a complex output where only one member is sensitive", () => {
    const report = parsePlan(
      planWithOutput({ host: "old", password: SECRET }, { host: "new", password: "x" }, { password: true }),
      { label: "x" },
    );
    expect(JSON.stringify(report)).not.toContain(SECRET);
    expect(report.outputs[0]?.sensitive).toBe(true);
  });

  it("redacts a secret nested in a list output", () => {
    const report = parsePlan(
      planWithOutput([{ token: SECRET }], [{ token: "x" }], [{ token: true }]),
      { label: "x" },
    );
    expect(JSON.stringify(report)).not.toContain(SECRET);
  });

  it("leaves a plainly non-sensitive output alone", () => {
    const report = parsePlan(planWithOutput({ host: "old" }, { host: "new" }, { host: false }), {
      label: "x",
    });
    expect(report.outputs[0]?.sensitive).toBe(false);
    expect(JSON.stringify(report)).toContain("old");
  });
});

describe("no secret reaches any rendered surface", () => {
  const plan = {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: [
      {
        address: "aws_db_instance.main",
        mode: "managed",
        type: "aws_db_instance",
        name: "main",
        provider_name: "registry.terraform.io/hashicorp/aws",
        change: {
          actions: ["update"],
          before: { conn: { user: "app", password: SECRET } },
          after: {},
          after_unknown: { conn: true },
          before_sensitive: { conn: { password: true } },
          after_sensitive: {},
        },
      },
    ],
    output_changes: {
      url: {
        actions: ["update"],
        before: { dsn: SECRET },
        after: { dsn: "x" },
        after_unknown: false,
        before_sensitive: { dsn: true },
        after_sensitive: { dsn: true },
      },
    },
  };

  function aggregate(ws: WorkspaceReport): AggregateReport {
    return {
      schema: 1,
      generatedAt: "2026-09-08T10:00:00.000Z",
      workspaces: [ws],
      counts: addCounts(emptyCounts(), ws.counts),
      meta: {},
    };
  }

  it.each([
    ["the serialized model", (ws: WorkspaceReport) => JSON.stringify(ws)],
    ["the HTML report", (ws: WorkspaceReport) => renderHtml(aggregate(ws))],
    ["the pull request comment", (ws: WorkspaceReport) => renderComment(aggregate(ws)).body],
  ])("keeps it out of %s", (_name, render) => {
    expect(render(parsePlan(plan, { label: "prod" }))).not.toContain(SECRET);
  });
});
