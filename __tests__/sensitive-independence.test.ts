/**
 * Nothing on an unmasked page but the drawn values may depend on a secret:
 * not a digest, an id, a key, a link or an order. Shown from two sides.
 *
 * - Swap: a plan drawn unmasked, and the same plan with every secret swapped
 *   for another of the same length and shape. Swapping the text back must give
 *   the same page byte for byte, so whatever is worked out from a secret, by
 *   whatever means and wherever it is written, fails.
 * - Flag: the same plan drawn masked and unmasked. Every attribute of every
 *   tag must be the same, apart from a short list named below, which is where
 *   a new one that depends on a value being shown at all would turn up.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { maskWorkspace } from "../src/core/mask";
import { parsePlan, type ParseOptions } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { addCounts, emptyCounts, type AggregateReport, type ReportMeta, type WorkspaceReport } from "../src/core/types";

const NOW = new Date("2026-12-17T09:30:00.000Z");
const FIXTURES = join(__dirname, "..", "fixtures");
const fixture = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURES, name), "utf8"));

const KNOWN: ReportMeta = { repo: "acme/infra", sha: "0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b" };

function parse(plan: unknown, showSensitive: boolean, options: Partial<ParseOptions> = {}): WorkspaceReport {
  return parsePlan(plan, { label: "prod", now: () => NOW, repeatThreshold: 2, ...options, ...(showSensitive ? { showSensitive } : {}) });
}

function page(workspaces: WorkspaceReport[], meta: ReportMeta = {}): string {
  const report: AggregateReport = {
    schema: workspaces[0]!.schema,
    generatedAt: NOW.toISOString(),
    workspaces,
    counts: workspaces.reduce((sum, ws) => addCounts(sum, ws.counts), emptyCounts()),
    meta,
  };
  return renderHtml(report);
}

const MARKUP = `"><img src=x onerror=alert(1)></style><script>alert(2)</script>`;

/**
 * A plan with a secret in every place the report draws one. `s(name)` is the
 * secret for a place: two calls with different `tag`s give plans that differ
 * in nothing but that one letter, which occurs nowhere else.
 */
function hostilePlan(tag: string): Record<string, unknown> {
  const s = (name: string) => `${tag}${name}${MARKUP}`;
  const lines = (name: string, n: number) => Array.from({ length: n }, (_, i) => `${tag}${name} line ${i} ${i % 9 === 0 ? MARKUP : ""}`).join("\n");
  const resource = (type: string, name: string, actions: string[], change: Record<string, unknown>) => ({
    address: `${type}.${name}`,
    mode: "managed",
    type,
    name,
    provider_name: "registry.terraform.io/hashicorp/aws",
    change: { actions, after_unknown: {}, ...change },
  });
  const both = (sensitive: unknown) => ({ before_sensitive: sensitive, after_sensitive: sensitive });
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    planned_values: { outputs: { object: { sensitive: true, type: ["object", { a: "string" }] } } },
    resource_changes: [
      resource("aws_db_instance", "short", ["update"], {
        before: { password: s("b"), port: 1, tags: { k: "old" } },
        after: { password: s("a"), port: 2, tags: { k: "new" } },
        ...both({ password: true }),
      }),
      resource("aws_db_instance", "one_side", ["update"], {
        before: { password: "was open", token: s("b"), n: 12 },
        after: { password: s("a"), token: "now open", n: 34 },
        before_sensitive: { token: true, n: true },
        after_sensitive: { password: true, n: true },
      }),
      resource("aws_db_instance", "long", ["update"], {
        before: {
          key: `${s("k")}${"x".repeat(900)}${tag}1`,
          pem: lines("pb", 40),
          json: JSON.stringify({ z: s("j1"), a: { deep: [s("j2"), 1] }, pad: "p".repeat(200) }),
          block: { x: s("o1"), list: [s("o2"), "y".repeat(500)] },
        },
        after: {
          key: `${s("k")}${"x".repeat(900)}${tag}2`,
          pem: lines("pa", 40),
          json: JSON.stringify({ z: s("j3"), a: { deep: [s("j4"), 1] }, pad: "p".repeat(200) }),
          block: { x: s("o3"), list: [s("o4"), "y".repeat(500)] },
        },
        ...both({ key: true, pem: true, json: true, block: true }),
      }),
      resource("tls_private_key", "gone", ["delete", "create"], {
        before: { algorithm: "RSA", pem: lines("old", 30), nested: { a: s("na"), b: s("nb") } },
        after: { algorithm: "ECDSA", nested: { a: s("nc"), b: s("nd") } },
        after_unknown: { pem: true },
        ...both({ pem: true, nested: { a: true, b: true } }),
        replace_paths: [["algorithm"], ["nested", "a"]],
      }),
      // The same sensitive change on several resources, next to an open one that repeats.
      ...["r1", "r2", "r3"].map((name) =>
        resource("aws_ssm_parameter", name, ["update"], {
          before: { value: s("rb"), tier: "Standard" },
          after: { value: s("ra"), tier: "Advanced" },
          ...both({ value: true }),
        }),
      ),
      resource("random_password", "new", ["create"], { before: null, after: { result: s("c") }, before_sensitive: false, after_sensitive: { result: true } }),
      resource("aws_secret", "old", ["delete"], { before: { value: s("d") }, after: null, before_sensitive: { value: true }, after_sensitive: false }),
      { ...resource("aws_secret", "read", ["read"], { before: null, after: { value: s("r"), key: lines("rk", 25) }, ...both({ value: true, key: true }) }), mode: "data" },
    ],
    resource_drift: [
      // Drifted from the value the plan sets again: never said of a secret.
      resource("aws_db_instance", "short", ["update"], { before: { password: s("a") }, after: { password: s("b") }, ...both({ password: true }) }),
      resource("aws_db_instance", "long", ["update"], { before: { pem: lines("db", 40) }, after: { pem: lines("da", 40) }, ...both({ pem: true }) }),
    ],
    output_changes: {
      scalar: { actions: ["update"], before: s("ob"), after: s("oa"), after_unknown: false, ...both(true) },
      pem: { actions: ["update"], before: lines("opb", 40), after: lines("opa", 40), after_unknown: false, ...both(true) },
      object: { actions: ["update"], before: { a: s("oo1"), pem: lines("oo2", 40), same: 1 }, after: { a: s("oo3"), pem: lines("oo4", 40), same: 1 }, after_unknown: false, ...both({ a: true, pem: true }) },
      created: { actions: ["create"], before: null, after: [s("oc"), "z".repeat(700)], after_unknown: false, before_sensitive: false, after_sensitive: true },
      open: { actions: ["update"], before: "one", after: "two", after_unknown: false, ...both(false) },
      idle: { actions: ["no-op"], before: s("oi"), after: s("oi"), after_unknown: false, ...both(true) },
    },
  };
}

/** U+E000 and U+E001: private use, so they occur nowhere in the page but in the secrets. */
const A = "\uE000";
const B = "\uE001";

/** Attributes that say how a shown value is drawn, or that the page is unmasked; every other one must not change. */
const DRAWN_ONLY = new Set([
  "class", // the drawing itself: long values, badges
  "content", // the policy's hash of the longer stylesheet
  "data-sensitive",
  "data-o", // line numbers of a long value
  "data-n",
  "data-rs", // the outputs' rank by size, and a sensitive output's size is shown
]);

/** Every attribute of every tag as sorted `name=value`, but those of a long value's own markup. */
function attributes(html: string): string[] {
  const body = html
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<script>[\s\S]*?<\/script>/, "")
    .replace(/<button type="button" class="icon-btn js-lv-all"[^>]*>/g, "")
    .replace(/<div class="ldv [^>]*>/g, "")
    // The dash a masked output has for a size.
    .replace(/<span aria-hidden="true">—<\/span>/g, "")
    // Structure folds of an output, open like any other; and the banner.
    .replace(/<details class="nb os-k[^>]*>/g, "")
    .replace(/<div class="unmasked" role="note">/, "");
  const out: string[] = [];
  for (const [, attrs] of body.matchAll(/<[a-z][a-z0-9]*((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>/g)) {
    for (const [, name, value] of attrs!.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)) {
      if (!DRAWN_ONLY.has(name!)) out.push(`${name}=${value ?? ""}`);
    }
  }
  return out.sort();
}

const reviewIds = (html: string) => [...html.matchAll(/ (data-rv|data-rv-key)="([^"]*)"/g)].map((m) => `${m[1]}=${m[2]}`);

describe("a page that shows secrets", () => {
  it.each([
    ["without a repository and commit", {}],
    ["with them", KNOWN],
  ] as [string, ReportMeta][])("depends on them nowhere but where it draws them, %s", (_name, meta) => {
    const draw = (tag: string) =>
      page([parse(hostilePlan(tag), true), parse(hostilePlan(tag), true, { label: "two", slug: "two" })], meta);
    const a = draw(A);
    const b = draw(B);
    expect(a).toContain(A);
    expect(reviewIds(a).length).toBeGreaterThan(10);
    expect(reviewIds(b)).toEqual(reviewIds(a));
    expect(b.replaceAll(B, A) === a).toBe(true);
  });

  const PLANS: [string, unknown, Partial<ParseOptions>][] = [
    ...["plan-sensitive.json", "plan-mixed.json", "plan-long-values.json", "plan-multi-provider.json", "plan-no-changes.json"].map(
      (name): [string, unknown, Partial<ParseOptions>] => [name, fixture(name), {}],
    ),
    ["the hostile plan", hostilePlan(A), {}],
  ];

  describe.each(PLANS)("%s", (_name, plan, options) => {
    it.each([
      ["no metadata", {}],
      ["a repository and commit", KNOWN],
    ] as [string, ReportMeta][])("has the ids, keys, links and digests of the masked page, with %s", (_meta, meta) => {
      // Followed by a second workspace, which shares the page's budgets.
      const draw = (show: boolean) => page([parse(plan, show, options), parse(fixture("plan-long-values.json"), show, { label: "next", slug: "next" })], meta);
      const masked = draw(false);
      const shown = draw(true);
      expect(reviewIds(shown)).toEqual(reviewIds(masked));
      expect(attributes(shown)).toEqual(attributes(masked));
    });

    it("masks back to exactly the model of a masked parse", () => {
      expect(JSON.stringify(maskWorkspace(parse(plan, true, options)))).toBe(JSON.stringify(parse(plan, false, options)));
    });
  });
});
