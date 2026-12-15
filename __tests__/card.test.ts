import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { renderCardBody, NESTED_OPEN_LIMIT } from "../src/core/render/card";
import { renderHtml } from "../src/core/render/html";
import { LONG_VALUE_MAX_CHARS, longValueOf, number, preHtml } from "../src/core/render/longvalue";
import { addCounts, emptyCounts, MAX_UNCHANGED_PATHS, type AggregateReport, type AttrChange, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";
import { generateLargePlan } from "../scripts/gen-large-plan";

type Raw = Record<string, unknown>;

interface Change {
  address?: string;
  actions?: string[];
  before?: unknown;
  after?: unknown;
  after_unknown?: unknown;
  before_sensitive?: unknown;
  after_sensitive?: unknown;
  replace_paths?: unknown;
  action_reason?: string;
}

function plan(changes: Change[]): unknown {
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: changes.map(({ address, action_reason, ...change }, i) => ({
      address: address ?? `aws_thing.r${i}`,
      mode: "managed",
      type: "aws_thing",
      name: `r${i}`,
      provider_name: "registry.terraform.io/hashicorp/aws",
      ...(action_reason === undefined ? {} : { action_reason }),
      change: { actions: ["update"], before: {}, after: {}, after_unknown: {}, before_sensitive: {}, after_sensitive: {}, ...change },
    })),
  };
}

const parsed = (changes: Change[]) => parsePlan(plan(changes), { label: "dev", now: () => new Date(0) });

function render(ws: WorkspaceReport): string {
  const report: AggregateReport = {
    schema: 2,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces: [ws],
    counts: addCounts(emptyCounts(), ws.counts),
    meta: {},
  };
  return renderHtml(report);
}

/** A card to its own closing tag: its body holds details of its own. */
function cardOf(page: string, address: string): string {
  const start = page.indexOf(`data-search="${address.toLowerCase()} `);
  expect(start).toBeGreaterThan(-1);
  const open = page.lastIndexOf("<details", start);
  const tags = /<details[\s>]|<\/details>/g;
  tags.lastIndex = open;
  let depth = 0;
  for (let m = tags.exec(page); m; m = tags.exec(page)) {
    depth += m[0] === "</details>" ? -1 : 1;
    if (depth === 0) return page.slice(open, m.index + m[0].length);
  }
  throw new Error("unclosed card");
}

const bodyOf = (card: string) => card.slice(card.indexOf(`<div class="res-body`));
const count = (text: string, needle: string | RegExp) =>
  typeof needle === "string" ? text.split(needle).length - 1 : [...text.matchAll(needle)].length;
/** Lines a long value draws: numbered rows, and the lines of folds not yet opened. */
const linesIn = (body: string) =>
  count(body, /<li class="l[cdas]"/g) + [...body.matchAll(/<pre class="lfp">([^]*?)<\/pre>/g)].reduce((n, m) => n + count(m[1]!, "\n"), 0);
/** Attribute rows, the unit main drew one of per attribute. */
const rowsIn = (body: string) => count(body, /<div class="dl dl-/g);
const pathsIn = (body: string) =>
  [...body.matchAll(/<span class="dl-p">((?:<span class="dl-pp">[^<]*<\/span>)?[^<]*)<\/span>/g)].map((m) =>
    m[1]!.replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"),
  );

function policy(actions: string[], extra: Raw = {}): string {
  return JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow", Action: actions, Resource: "*", ...extra }] });
}

describe("card sections", () => {
  it("puts the rows that force a replacement first and known-after-apply rows last, otherwise in plan order", () => {
    const ws = parsed([
      {
        actions: ["delete", "create"],
        action_reason: "replace_because_cannot_update",
        before: { ami: "a", name: "n1", size: 1, zone: "z1" },
        after: { ami: "b", name: "n2", size: 2, zone: "z1" },
        after_unknown: { arn: true, id: true },
        replace_paths: [["size"]],
      },
    ]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(pathsIn(body)).toEqual(["size", "ami", "name", "arn", "id"]);
    const forces = body.indexOf("Forces replacement");
    const other = body.indexOf("Other changes");
    expect(forces).toBeGreaterThan(-1);
    expect(other).toBeGreaterThan(forces);
    expect(body.indexOf(">size<")).toBeLessThan(other);
  });

  it("calls the rows of a create Attributes and has no Forces section without a forcing row", () => {
    const ws = parsed([{ actions: ["create"], before: null, after: { b: 1, a: 2 } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    // A card with one section needs no heading for it.
    expect(body).not.toContain(`class="cs-h"`);
    expect(rowsIn(body)).toBe(2);
    expect(body).not.toContain("Forces replacement");
  });
});

describe("nested blocks", () => {
  const nested = (): WorkspaceReport =>
    parsed([
      {
        before: {
          tags: { Env: "dev", Team: "a" },
          rule: [{ port: 80, cidr: ["10.0.0.0/8"] }, { port: 443, cidr: [] }],
          "a.b": { "x\"]": 1, ["__proto__"]: 1 },
          plain: "x",
        },
        after: {
          tags: { Env: "prod", Team: "b", New: "c" },
          rule: [{ port: 8080, cidr: ["10.0.0.0/8", "192.168.0.0/16"] }, { port: 443, cidr: ["0.0.0.0/0"] }],
          "a.b": { "x\"]": 2, ["__proto__"]: 2 },
          plain: "y",
        },
        replace_paths: [["rule", 1, "cidr"]],
        actions: ["delete", "create"],
      },
    ]);

  it("keeps exactly one row per attribute change, none twice and none lost", () => {
    const ws = nested();
    const res = ws.resources[0]!;
    const body = bodyOf(cardOf(render(ws), res.address));
    expect(rowsIn(body)).toBe(res.attrs.length);
    expect([...pathsIn(body)].sort()).toEqual(res.attrs.map((a) => a.path).sort());
  });

  it("groups rows under their top-level name and their index or key, two levels at most", () => {
    const ws = nested();
    const body = bodyOf(cardOf(render(ws), ws.resources[0]!.address));
    expect(body).toContain(`<span class="nb-name">tags</span><span class="nb-n">3 changed</span>`);
    expect(body).toContain(`<div class="nb-sh">[0]</div>`);
    // An index with a single row under it is no block of its own.
    expect(body).not.toContain(`<div class="nb-sh">[1]</div>`);
    expect(body).toContain(`<span class="dl-p"><span class="dl-pp">rule</span>[1].cidr[0]</span>`);
    expect(count(body, `<details class="nb`)).toBe(3);
    // Never a block inside a block.
    expect(body).not.toMatch(/<div class="nb-body">(?:(?!<\/details>).)*<details class="nb/);
  });

  it("lists a block with a forcing row under Forces replacement, whole, and nowhere else", () => {
    const ws = nested();
    const body = bodyOf(cardOf(render(ws), ws.resources[0]!.address));
    const forces = body.slice(body.indexOf(`<div class="cs cs-forces">`), body.indexOf(`<div class="cs">`));
    expect(forces).toContain(`<span class="nb-name">rule</span>`);
    expect(forces).toContain(`<span class="flag flag-forces">forces replacement</span>`);
    expect(count(body, `<span class="nb-name">rule</span>`)).toBe(1);
    // The badge counts the rows the section holds, and says how many force it.
    expect(forces).toContain(`Forces replacement <span class="badge">1 forcing · 3 rows</span>`);
    expect(forces).toContain(`<span class="nb-name">rule</span><span class="nb-n">3 changed</span>`);
    expect(body).toContain(`Other changes <span class="badge">6</span>`);
  });

  it("escapes hostile segments and keeps a dotted name and a quoted key apart from paths", () => {
    const ws = nested();
    const body = bodyOf(cardOf(render(ws), ws.resources[0]!.address));
    expect(body).toContain(`<span class="nb-name">[&quot;a.b&quot;]</span>`);
    expect(body).not.toContain(`x"]`);
    expect(body).toContain(`<span class="dl-pp">[&quot;a.b&quot;]</span>.__proto__</span>`);
    expect(body).toContain(`<span class="dl-pp">[&quot;a.b&quot;]</span>[&quot;x\\&quot;]&quot;]</span>`);
  });

  it(`opens a small block and keeps one of more than ${NESTED_OPEN_LIMIT} rows closed unless it stands alone`, () => {
    const many = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, `v${i}`]));
    const ws = parsed([{ before: { big: {}, small: {} }, after: { big: many(NESTED_OPEN_LIMIT + 1), small: many(2) } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<details class="nb nb-c"><summary><span class="nb-name">big</span>`);
    expect(body).toContain(`<details class="nb" open><summary><span class="nb-name">small</span>`);
    const alone = bodyOf(cardOf(render(parsed([{ before: { big: {} }, after: { big: many(30) } }])), "aws_thing.r0"));
    expect(alone).toContain(`<details class="nb" open><summary><span class="nb-name">big</span>`);
  });
});

describe("replace summary", () => {
  // This tool's reading of each code, saying no more than the code's name.
  const KNOWN: Record<string, string> = {
    replace_because_tainted: "the resource instance is tainted",
    replace_because_cannot_update: "the provider cannot update this resource in place",
    replace_by_request: "replacement was requested",
    replace_by_triggers: "replacement was triggered by replace_triggered_by",
  };

  for (const [code, text] of Object.entries(KNOWN)) {
    it(`reads ${code} as a sentence, always next to the code`, () => {
      const ws = parsed([{ actions: ["create", "delete"], action_reason: code, before: { a: 1 }, after: { a: 2 } }]);
      const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
      expect(body).toContain(
        `<div class="rsum"><div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${text} <code class="rcode">${code}</code></span></div>` +
          `<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">create before destroy</span></div></div>`,
      );
    });
  }

  it("shows an unknown reason code as sent, never paraphrased", () => {
    const ws = parsed([{ actions: ["delete", "create"], action_reason: "replace_because_<b>new</b>", before: { a: 1 }, after: { a: 2 } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<span class="rsum-v"><code class="rcode">replace_because_&lt;b&gt;new&lt;/b&gt;</code></span>`);
    expect(body).not.toContain("replace because");
    expect(body).toContain(`<span class="rsum-v">destroy then create</span>`);
  });

  it("states only the order when the plan gives no reason", () => {
    const body = bodyOf(cardOf(render(parsed([{ actions: ["delete", "create"], before: { a: 1 }, after: { a: 2 } }])), "aws_thing.r0"));
    expect(body).not.toContain("Why replaced");
    expect(body).toContain(`<span class="rsum-k">Order</span><span class="rsum-v">destroy then create</span>`);
  });

  it("keeps a reason line, with its code, on cards that are not replacements", () => {
    const ws = parsed([{ actions: ["delete"], action_reason: "delete_because_no_module", before: { a: 1 }, after: null }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<p class="reason">no module instance is declared for it any more <code class="rcode">delete_because_no_module</code></p>`);
    expect(body).not.toContain("rsum");
  });
});

describe("unchanged attributes", () => {
  it("names the unchanged top-level attributes, sensitive ones included, never their values", () => {
    const ws = parsed([
      {
        before: { a: 1, z: "keep-me-hidden", secret: "hunter2", b: { c: 1 } },
        after: { a: 2, z: "keep-me-hidden", secret: "hunter2", b: { c: 1 } },
        before_sensitive: { secret: true },
        after_sensitive: { secret: true },
      },
    ]);
    const res = ws.resources[0]!;
    expect(res.unchangedPaths).toEqual(["b", "secret", "z"]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<details class="un"><summary>Unchanged attributes <span class="badge">3</span></summary><div class="un-list">b, secret, z</div></details>`);
    expect(body).not.toContain("keep-me-hidden");
    expect(body).not.toContain("hunter2");
  });

  it(`keeps at most ${MAX_UNCHANGED_PATHS} names, sorted, and says how many more there are`, () => {
    const same = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`k${String(i).padStart(2, "0")}`, i]));
    const ws = parsed([{ before: { ...same, x: 1 }, after: { ...same, x: 2 } }]);
    const res = ws.resources[0]!;
    expect(res.unchangedCount).toBe(70);
    expect(res.unchangedPaths).toHaveLength(MAX_UNCHANGED_PATHS);
    expect(res.unchangedPaths).toEqual(Object.keys(same).sort().slice(0, MAX_UNCHANGED_PATHS));
    expect(bodyOf(cardOf(render(ws), "aws_thing.r0"))).toContain("k49 and 20 more</div>");
  });

  it("rebuilds the names strictly from a model, and keeps the count alone for an older one", () => {
    const ws = parsed([{ before: { a: 1, b: 1, c: 1 }, after: { a: 2, b: 1, c: 1 } }]);
    const model = JSON.parse(JSON.stringify(ws));
    model.resources[0].unchangedPaths = ["c", 7, "", "x".repeat(10_000), "b", "c", { a: 1 }, "<img src=x onerror=alert(1)>", "__proto__"];
    model.resources[0].unchangedCount = 4;
    const back = sanitizeWorkspaceReport(model).resources[0]!;
    // Strings of a sane length, each once, sorted, no more than the count.
    expect(back.unchangedPaths).toEqual(["<img src=x onerror=alert(1)>", "__proto__", "b", "c"]);
    const html = render(sanitizeWorkspaceReport(model));
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");

    const older = JSON.parse(JSON.stringify(ws));
    delete older.resources[0].unchangedPaths;
    const old = sanitizeWorkspaceReport(older);
    expect(old.resources[0]!.unchangedPaths).toBeUndefined();
    expect(bodyOf(cardOf(render(old), "aws_thing.r0"))).toContain(`<div class="hidden-note"># (2 unchanged attributes hidden)</div>`);

    const notList = JSON.parse(JSON.stringify(ws));
    notList.resources[0].unchangedPaths = "b,c";
    expect(sanitizeWorkspaceReport(notList).resources[0]!.unchangedPaths).toBeUndefined();
  });
});

describe("long values", () => {
  it("diffs a JSON policy formatted with sorted keys, says so, and keeps the original for Copy", () => {
    const before = policy(["s3:GetObject"]);
    const after = `{"Statement":[{"Resource":"*","Action":["s3:GetObject","s3:PutObject"],"Effect":"Allow"}],"Version":"2012-10-17"}`;
    const ws = parsed([{ before: { policy: before }, after: { policy: after } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<span class="lv-fmt">JSON</span><span class="lv-meta">formatted, keys sorted · 12 → 13 lines · 98 B → 113 B`);
    expect(body).toContain(`<span class="lv-n"><span class="c-delete">-1</span><span class="c-create">+2</span></span>`);
    // A short value shows whole, and the removed line and the lines added in
    // its place are one change, which Split draws side by side.
    expect(body).toContain(
      `<li class="lh"><ul><li class="ld" data-o="5">        &quot;s3:GetObject&quot;</li>` +
        `<li class="la" data-n="5">        &quot;s3:GetObject&quot;,</li><li class="la" data-n="6">        &quot;s3:PutObject&quot;</li></ul></li>`,
    );
    expect(body).not.toContain(`class="lf"`);
    // The original after string, exactly, for Copy after and the reader.
    // The parser drops the line break written right after the start tag.
    const original = /<pre class="lv-orig">\n(.*?)<\/pre>/s.exec(body)![1]!;
    expect(original.replace(/&quot;/g, '"')).toBe(after);
    expect(body).toContain(`<span class="btl">Copy after</span><span class="sr"> of policy</span>`);
    // Key order alone is no change.
    const reordered = parsed([{ before: { policy: before }, after: { policy: JSON.stringify(JSON.parse(before), null, 4) } }]);
    expect(bodyOf(cardOf(render(reordered), "aws_thing.r0"))).toContain("Both values are the same JSON once formatted with sorted keys");
  });

  it("shows a create's long value as numbered lines of one side, with no counts", () => {
    const script = "#!/bin/bash\nset -eu\n<script>alert(1)</script>\necho done\ncurl -fsSL https://downloads.example.com/agent/install.sh | bash\n";
    const ws = parsed([{ actions: ["create"], before: null, after: { user_data: script } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<span class="lv-fmt">text</span><span class="lv-meta">5 lines · 121 B</span>`);
    expect(body).not.toContain(`class="lv-n"`);
    expect(body).toContain(`<li class="ls" data-o="3">&lt;script&gt;alert(1)&lt;/script&gt;</li>`);
    expect(body).not.toContain("<script>alert");
    // Copy gives the lines back with the final line break the plan has.
    expect(body).toContain(`class="icon-btn js-lv-copy" data-nl="1"><span class="btl">Copy value</span>`);
    expect(body).toContain(`class="ldv lw1 ldv1"`);
  });

  it("folds unchanged runs with three lines of context, as details that work without the script", () => {
    const lines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`);
    const changed = [...lines];
    changed[19] = "line twenty";
    const ws = parsed([{ before: { script: lines.join("\n") }, after: { script: changed.join("\n") } }]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    // A folded run is one text, numbered from the fold's attributes.
    expect(body).toContain(
      `<li class="lf" data-o="1" data-n="1"><details><summary>⋯ 16 unchanged lines (1–16)</summary><pre class="lfp">\n${lines.slice(0, 16).join("\n")}</pre></details></li>`,
    );
    expect(body).toContain(`<li class="lc" data-o="17" data-n="17">line 17</li>`);
    expect(body).toContain(`<li class="ld" data-o="20">line 20</li><li class="la" data-n="20">line twenty</li>`);
    expect(body).toContain(`<summary>⋯ 17 unchanged lines (24–40)</summary>`);
    expect(body).toContain(`<li class="lf" data-o="24" data-n="24"><details>`);
    // No figure: the diff has more rows (41) than either side has lines (40).
    expect(body).toContain(`>Expand all<span class="sr"> of script</span></button>`);
  });

  it("numbers the two sides apart once lines are added", () => {
    const base = Array.from({ length: 30 }, (_, i) => `l${i + 1}`);
    const after = [...base.slice(0, 5), "new", ...base.slice(5)];
    const body = bodyOf(cardOf(render(parsed([{ before: { v: base.join("\n") }, after: { v: after.join("\n") } }])), "aws_thing.r0"));
    expect(body).toContain(`<li class="lh"><ul><li class="la" data-n="6">new</li></ul></li><li class="lc" data-o="6" data-n="7">l6</li>`);
    expect(body).toContain(`(9–30 before, 10–31 after)`);
  });

  it("names a change of line endings and a missing final line break", () => {
    const lf = "alpha\nbravo\ncharlie\ndelta\necho\nfoxtrot\ngolf\nhotel\nindia\njuliett\nkilo\nlima\nmike\n";
    const crlf = lf.slice(0, -1).replace(/\n/g, "\r\n");
    const body = bodyOf(cardOf(render(parsed([{ before: { v: lf }, after: { v: crlf } }])), "aws_thing.r0"));
    expect(body).toContain("line endings LF → CRLF");
    expect(body).toContain("The after value has no line break at the end.");
    // A carriage return reaches the page as a character, for Copy.
    expect(body).toContain(`<li class="la" data-n="1">alpha&#13;</li>`);
  });

  it("does not label anything YAML or decode base64", () => {
    const yaml = "replicaCount: 2\nimage:\n  tag: v1\nresources:\n  limits:\n    cpu: 100m\n";
    const b64 = Buffer.from("secret text that is long enough to be shown as a block of its own, really".repeat(4)).toString("base64");
    const body = bodyOf(cardOf(render(parsed([{ before: { values: yaml, blob: "x" }, after: { values: yaml.replace("v1", "v2"), blob: b64 } }])), "aws_thing.r0"));
    expect(body).not.toMatch(/YAML|yaml/);
    expect(body).not.toContain("base64");
    expect(body).not.toContain("secret text");
    expect(body).toContain(`<span class="lv-fmt">text</span>`);
  });

  it("keeps values past the size bound on the plain row, cut as before", () => {
    const attr: AttrChange = {
      path: "v",
      segments: ["v"],
      kind: "update",
      before: "a\n".repeat(LONG_VALUE_MAX_CHARS / 2 + 1),
      after: "b\n",
      beforeSensitive: false,
      afterSensitive: false,
      unknown: false,
      forcesReplacement: false,
    };
    expect(longValueOf(attr)).toBeUndefined();
  });

  it("renders a 5,000-line JSON policy in bounded time and bytes, saying what it left out", () => {
    const statements = (tag: string) =>
      JSON.stringify({ Version: "2012-10-17", Statement: Array.from({ length: 600 }, (_, i) => ({ Sid: `S${i}`, Effect: "Allow", Action: [`svc:${tag}${i}`], Resource: `arn:aws:s3:::bucket-${i}/*` })) });
    const before = statements("A");
    const after = statements("B");
    const ws = parsed([{ before: { policy: before }, after: { policy: after } }]);
    const started = performance.now();
    const html = render(ws);
    const took = performance.now() - started;
    const body = bodyOf(cardOf(html, "aws_thing.r0"));
    expect(took).toBeLessThan(2_000);
    // 4 lines of context, then the changed part: the two sides take turns, so
    // each gets half of the 1,000 lines a value draws.
    expect(linesIn(body)).toBe(1_000);
    expect(count(body, `<li class="ld"`)).toBe(498);
    expect(count(body, `<li class="la"`)).toBe(498);
    expect(body.length).toBeLessThan(400_000);
    expect(body).toContain(`<li class="lf lf-x">4,295 removed, 4,295 added and 8 unchanged lines of this value not included in this page</li>`);
  });

  it("gives the added side its share when a rewritten value does not fit, and says what each side left out", () => {
    const value = (tag: string) => Array.from({ length: 1_200 }, (_, i) => `${tag}${i}`).join("\n");
    const body = bodyOf(cardOf(render(parsed([{ before: { v: value("old") }, after: { v: value("new") } }])), "aws_thing.r0"));
    expect(count(body, `<li class="ld"`)).toBe(500);
    expect(count(body, `<li class="la"`)).toBe(500);
    expect(body).toContain(`<li class="la" data-n="500">new499</li>`);
    expect(body).toContain(`<li class="lf lf-x">700 removed and 700 added lines of this value not included in this page</li>`);
    expect(body).not.toContain("js-lv-copy");
  });

  it("draws a single side up to the value's 1,000 lines, and counts the rest", () => {
    const lines = Array.from({ length: 1_500 }, (_, i) => `line ${i + 1}`);
    const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { v: lines.join("\n") } }])), "aws_thing.r0"));
    expect(linesIn(body)).toBe(1_000);
    expect(body).toContain(`<li class="lf" data-o="21"><details><summary>⋯ 980 more lines (21–1,000)</summary>`);
    expect(body).toContain(`<li class="lf lf-x">500 more lines of this value not included in this page</li>`);
    // Not all of it is in the page, so there is nothing to copy.
    expect(body).not.toContain("js-lv-copy");
  });

  it("shows a single side of 21 lines whole: a fold of one line would hide nothing", () => {
    const lines = Array.from({ length: 21 }, (_, i) => `line ${i + 1}`);
    const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { v: lines.join("\n") } }])), "aws_thing.r0"));
    expect(count(body, `<li class="ls"`)).toBe(21);
    expect(body).not.toContain(`class="lf`);
    expect(body).not.toContain("Expand all");
  });

  it("holds every card to its own budget, whatever its other values took", () => {
    const value = (tag: string) => Array.from({ length: 1_500 }, (_, i) => `${tag} ${i} ${"x".repeat(60)}`).join("\n");
    const before: Raw = {};
    const after: Raw = {};
    for (let i = 0; i < 6; i++) {
      before[`v${i}`] = value(`a${i}`);
      after[`v${i}`] = value(`b${i}`);
    }
    const body = bodyOf(cardOf(render(parsed([{ before, after }])), "aws_thing.r0"));
    // 1,000 lines for each of the first two values: the card's 2,000.
    expect(linesIn(body)).toBe(2_000);
    const text = body.replace(/<[^>]*>/g, "");
    expect(text.length).toBeLessThan(200_000 * 1.2);
    // The rest keep their plain rows, cut, and say why there is no line diff.
    expect(count(body, `class="ldv `)).toBe(2);
    expect(
      count(body, `<p class="lv-note">No line diff: this card reached its budget for long values (2,000 lines, 200,000 characters) before this one.</p>`),
    ).toBe(4);
  });
});

describe("sensitive and unknown values", () => {
  const SECRET = "s3cr3t-planted";
  // Long and JSON: a value that would be diffed if it were not sensitive.
  const secret = (tag: string) => `{"password":"${SECRET}-${tag}","pad":"${"p".repeat(500)}"}`;
  const visible = (tag: string) => `{"password":"visible-${tag}","pad":"${"p".repeat(500)}"}`;

  it("never diffs, parses or measures a sensitive value: whole, nested, one-sided and list elements", () => {
    const ws = parsed([
      // Whole value sensitive on both sides.
      { before: { p: secret("a") }, after: { p: secret("b") }, before_sensitive: { p: true }, after_sensitive: { p: true } },
      // Sensitive on one side only.
      { before: { p: visible("c") }, after: { p: secret("d") }, after_sensitive: { p: true } },
      { before: { p: secret("e") }, after: { p: visible("f") }, before_sensitive: { p: true } },
      // Nested, and in a list element.
      {
        before: { block: { inner: secret("g") }, list: [secret("h"), "x"] },
        after: { block: { inner: secret("i") }, list: [secret("j"), "y"] },
        before_sensitive: { block: { inner: true }, list: [true, false] },
        after_sensitive: { block: { inner: true }, list: [true, false] },
      },
      // A whole sensitive block holding long strings.
      { before: { cfg: { a: secret("k"), b: secret("l") } }, after: { cfg: { a: secret("m"), b: secret("n") } }, before_sensitive: { cfg: true }, after_sensitive: { cfg: true } },
    ]);
    const html = render(ws);
    expect(html).not.toContain(SECRET);
    for (let i = 0; i < 5; i++) {
      const body = bodyOf(cardOf(html, `aws_thing.r${i}`));
      expect(body).not.toContain(`class="ldv`);
      expect(body).not.toContain("lv-meta");
      expect(body, `card ${i}`).toContain(`(sensitive value)`);
    }
    // One side sensitive: the other keeps the plain row it had, never a diff.
    expect(bodyOf(cardOf(html, "aws_thing.r1"))).toContain("visible-c");
    expect(bodyOf(cardOf(html, "aws_thing.r2"))).toContain("visible-f");
  });

  it("never diffs a value known only after apply, nor a partly unknown one", () => {
    const ws = parsed([
      { before: { p: visible("a") }, after: { p: null }, after_unknown: { p: true } },
      { before: { m: { a: visible("b"), b: "1" } }, after: { m: { a: visible("b") } }, after_unknown: { m: { b: true } } },
      { before: { l: [visible("c")] }, after: { l: [visible("c"), null] }, after_unknown: { l: [false, true] } },
    ]);
    const html = render(ws);
    for (let i = 0; i < 3; i++) expect(bodyOf(cardOf(html, `aws_thing.r${i}`))).not.toContain(`class="ldv`);
    expect(html).toContain(`(known after apply)`);
  });
});

describe("review fingerprint", () => {
  const fp = (html: string, address: string) => /data-rv="([0-9a-f]{16})"/.exec(cardOf(html, address))![1]!;

  it("changes with any part of a value, past every cut the page makes, and with the unchanged names", () => {
    const lines = (n: number, edit?: number) => Array.from({ length: n }, (_, i) => (i === edit ? "edited" : `l${i}`)).join("\n");
    const fpOf = (change: Change) => fp(render(parsed([change])), "aws_thing.r0");
    const differ = (a: Change, b: Change) => expect(fpOf(a)).not.toBe(fpOf(b));
    const create = (v: string): Change => ({ actions: ["create"], before: null, after: { v } });
    // Line 45 sits in a fold the reader may never open.
    differ({ before: { v: lines(60) }, after: { v: lines(60, 10), keep: 1 } }, { before: { v: lines(60, 45) }, after: { v: lines(60, 10), keep: 1 } });
    // Line 1,400 is past the 1,000 lines a value draws.
    differ(create(lines(1_500)), create(lines(1_500, 1_400)));
    // Character 11,000 is past the cut of a long line.
    differ(create(`a\n${"y".repeat(12_000)}`), create(`a\n${"y".repeat(11_000)}z${"y".repeat(999)}`));
    // Character 550 is past the 400 characters a plain row shows.
    differ({ before: { s: "x" }, after: { s: "y".repeat(600) } }, { before: { s: "x" }, after: { s: `${"y".repeat(550)}z${"y".repeat(49)}` } });
    // The names of the unchanged attributes.
    differ({ before: { v: lines(60), keep: 1 }, after: { v: lines(60, 10), keep: 1 } }, { before: { v: lines(60), other: 1 }, after: { v: lines(60, 10), other: 1 } });
  });

  it("never takes in a sensitive or unknown value, nor depends on the cards before it", () => {
    const SECRET = "s3cr3t-fp";
    const with_ = (secret: string): Change => ({
      before: { p: secret, n: { a: secret }, u: "x" },
      after: { p: `${secret}!`, n: { a: `${secret}!` }, u: null },
      before_sensitive: { p: true, n: { a: true } },
      after_sensitive: { p: true, n: { a: true } },
      after_unknown: { u: true },
    });
    expect(fp(render(parsed([with_(SECRET)])), "aws_thing.r0")).toBe(fp(render(parsed([with_("other")])), "aws_thing.r0"));
  });

  it("does not depend on what is folded or open: the markup has no view state in it", () => {
    const changes: Change[] = Array.from({ length: 6 }, () => ({ before: { tags: {} }, after: { tags: { CostCenter: "x" } } }));
    const folded = render(parsed(changes));
    const alone = render(parsed([changes[0]!]));
    // Folded as a repeated change on one page, not on the other: same mark.
    expect(cardOf(folded, "aws_thing.r0")).toContain("dl-rep");
    expect(cardOf(alone, "aws_thing.r0")).not.toContain("dl-rep");
    expect(fp(folded, "aws_thing.r0")).toBe(fp(alone, "aws_thing.r0"));
    // The page never ships a fold open, nor a layout.
    expect(folded).not.toContain(`<details class="lf" open`);
    expect(folded).not.toMatch(/class="[^"]*\bld-(?:split|wrap)\b/);
  });
});

describe("tabs this phase does not touch", () => {
  // Digests of main's Outputs and Drift panels: neither may change here.
  const MAIN: Record<string, { outputs: string; drift: string }> = {
    mixed: {
      outputs: "33fa3d6eb7cc6035a90ed7b0cc3f175bd88e5c61221efe8ab84262e51e46aa97",
      drift: "cdf0b4b271fa288f3d5d20b47329b813d7cc3c81697183a2bbc8f0c98628d6de",
    },
    large: {
      outputs: "85e699152de959b0ff032911ace98bb02ebe57493a4f635bb621d6af07996a44",
      drift: "2061f0bd0a7897d79fa43ccf760f8792a3ae14d6b8f693bece9bfb155fd8b5e7",
    },
  };

  function panel(html: string, slug: string, tab: string): string {
    const at = html.indexOf(`id="${slug}--panel-${tab}"`);
    const next = html.indexOf(`<div class="tabpanel`, at);
    const end = html.indexOf(`</section>`, at);
    return html.slice(at, next === -1 ? end : Math.min(next, end));
  }

  for (const [name, input] of [
    ["mixed", () => JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "plan-mixed.json"), "utf8"))],
    ["large", () => generateLargePlan()],
  ] as const) {
    it(`renders the ${name} plan's Outputs and Drift byte for byte as before`, () => {
      const ws = parsePlan(input(), { label: name, now: () => new Date("2026-12-01T00:00:00.000Z") });
      const report: AggregateReport = {
        schema: 2,
        generatedAt: "2026-12-01T00:00:00.000Z",
        workspaces: [ws],
        counts: addCounts(emptyCounts(), ws.counts),
        meta: { repo: "acme/infra", prNumber: 7, sha: "abcdef1234567", runUrl: "https://github.com/acme/infra/actions/runs/1" },
      };
      const html = renderHtml(report, { title: "t", version: "v" });
      const sha = (text: string) => createHash("sha256").update(text).digest("hex");
      expect(sha(panel(html, ws.slug, "outputs"))).toBe(MAIN[name]!.outputs);
      expect(sha(panel(html, ws.slug, "drift"))).toBe(MAIN[name]!.drift);
    });
  }
});

describe("renderCardBody", () => {
  it("draws the same rows whatever folds, and fingerprints the unfolded drawing", () => {
    const ws = parsed([{ before: { a: 1, b: { c: 1 } }, after: { a: 2, b: { c: 2 } } }]);
    const res = ws.resources[0]!;
    const plain = renderCardBody(res, [false, false], "");
    const folded = renderCardBody(res, [true, true], `<div class="rep-note">note</div>`);
    expect(folded.fingerprint).toEqual(plain.fingerprint);
    expect(rowsIn(folded.html)).toBe(rowsIn(plain.html));
    expect(folded.html).toContain("dl-rep");
  });
});

describe("page budget", () => {
  const lines = (tag: string, n: number, width = 0) => Array.from({ length: n }, (_, i) => `${tag} ${i} ${"x".repeat(width)}`).join("\n");
  const name = (i: number) => `aws_thing.r${String(i).padStart(3, "0")}`;
  const workspace = (label: string, from: number, n: number, value: (i: number) => string) =>
    parsePlan(plan(Array.from({ length: n }, (_, i) => ({ address: name(from + i), actions: ["create"], before: null, after: { v: value(from + i) } }))), {
      label,
      now: () => new Date(0),
    });
  const page = (...workspaces: WorkspaceReport[]) =>
    renderHtml({
      schema: 2,
      generatedAt: "2026-09-08T10:00:00.000Z",
      workspaces,
      counts: workspaces.reduce((sum, ws) => addCounts(sum, ws.counts), emptyCounts()),
      meta: {},
    });
  const NOTE =
    "<p class=\"lv-note\">No line diff: this page reached its budget for long values (100,000 lines, 10,000,000 characters) before this one.</p>";

  it("shares 100,000 lines across every workspace, in document order, then says so instead", () => {
    const one = workspace("one", 0, 60, (i) => lines(`v${i}`, 1_000));
    const two = workspace("two", 60, 60, (i) => lines(`v${i}`, 1_000));
    const html = page(one, two);
    expect(count(html, `class="ldv `)).toBe(100);
    expect(count(html, NOTE)).toBe(20);
    for (let i = 0; i < 120; i++) {
      const body = bodyOf(cardOf(html, name(i)));
      if (i < 100) expect(body, name(i)).toContain(`class="ldv `);
      else expect(body, name(i)).toContain(NOTE);
    }
    // The note sits in the plain row the value had before line diffs.
    expect(bodyOf(cardOf(html, name(100)))).toMatch(/<pre><span class="val val-after">\+ v100 0 \nv100 1 [^]*…<\/span><\/pre><p class="lv-note">/);
    // Pure: the same report renders the same page.
    expect(page(one, two)).toBe(html);
  });

  it("shares 10,000,000 characters the same way", () => {
    // Ten lines of 10,000 characters: the 100,000 a value draws.
    const ws = workspace("wide", 0, 101, (i) => lines(`w${i}`, 10, 10_000));
    const html = page(ws);
    expect(count(html, `class="ldv `)).toBe(100);
    expect(count(html, NOTE)).toBe(1);
    expect(bodyOf(cardOf(html, name(100)))).toContain(NOTE);
  });

  it("keeps a card's mark whether or not the page had budget left for it", () => {
    const fp = (html: string, address: string) => /data-rv="([0-9a-f]{16})"/.exec(cardOf(html, address))![1]!;
    const heavy = Array.from({ length: 100 }, (_, i): Change => ({ address: name(i), actions: ["create"], before: null, after: { v: lines(`h${i}`, 1_000) } }));
    const last: Change = { address: name(100), actions: ["create"], before: null, after: { v: lines("b", 50) } };
    const crowded = render(parsed([...heavy, last]));
    const alone = render(parsed([last]));
    expect(bodyOf(cardOf(crowded, name(100)))).toContain(NOTE);
    expect(bodyOf(cardOf(alone, name(100)))).toContain(`class="ldv `);
    expect(fp(crowded, name(100))).toBe(fp(alone, name(100)));
  });

  for (const resources of [1_000, 9_800]) {
    it(`renders ${resources.toLocaleString("en-US")} resources with two 500-line values each, bounded`, () => {
      const value = (tag: string) => Array.from({ length: 500 }, (_, i) => `${tag}${i}`).join("\n");
      const changes = Array.from({ length: resources }, (_, i): Change => ({
        before: { a: value(`a${i}-`), b: value(`b${i}-`) },
        after: { a: value(`A${i}-`), b: value(`B${i}-`) },
      }));
      const ws = parsePlan(plan(changes), { label: "dev", now: () => new Date(0), maxResources: 10_000 });
      expect(ws.resources).toHaveLength(resources);
      const started = performance.now();
      const html = render(ws);
      const took = performance.now() - started;
      expect(took).toBeLessThan(20_000);
      // 100 values of 1,000 lines, then plain rows cut at 400 characters.
      expect(count(html, `class="ldv `)).toBe(100);
      expect(count(html, NOTE)).toBe(resources * 2 - 100);
      expect(html.length).toBeLessThan(resources * 4_000 + 20_000_000);
    }, 60_000);
  }
});

describe("counts", () => {
  /** The figure a badge or block shows with the fold toggle off. */
  const figureOf = (html: string) => (/<span class="n-all">([^<]*)<\/span>/.exec(html)?.[1] ?? html.replace(/<[^>]*>/g, "")).trim();
  /** The number of rows a figure states: "3", "3 changed", "1 forcing · 3 rows", "2 attributes". */
  const rowsOf = (figure: string) => Number(/(?:^|· )(\d+)(?: rows?| changed| attributes?)?$/.exec(figure)![1]);

  function check(html: string, ws: WorkspaceReport): number {
    let cards = 0;
    for (const res of ws.resources) {
      const body = bodyOf(cardOf(html, res.address));
      if (!body.startsWith(`<div class="res-body cb">`)) continue;
      cards++;
      const rows = rowsIn(body);
      expect(rows, res.address).toBe(res.attrs.length);
      const badges = [...body.matchAll(/<div class="cs-h">[^<]*<span class="badge">(.*?)<\/span><\/div>/g)].map((m) => rowsOf(figureOf(m[1]!)));
      if (badges.length > 0) expect(badges.reduce((a, b) => a + b, 0), res.address).toBe(rows);
      for (const m of body.matchAll(/<span class="nb-n">(.*?)<\/span>(?:<span class="flag[^"]*">[^<]*<\/span>)?<\/summary><div class="nb-body">([^]*?)<\/div><\/details>/g)) {
        expect(rowsOf(figureOf(m[1]!)), res.address).toBe(rowsIn(m[2]!));
      }
      if (res.action === "create" || res.action === "delete") expect(body).not.toMatch(/\d changed|Unchanged attributes/);
    }
    return cards;
  }

  for (const [label, input] of [
    ...["plan-mixed", "plan-long-values", "plan-multi-provider", "plan-no-changes"].map(
      (file) => [file, () => JSON.parse(readFileSync(join(__dirname, "..", "fixtures", `${file}.json`), "utf8"))] as const,
    ),
    ["generated", () => generateLargePlan()] as const,
  ]) {
    it(`adds up on every card of ${label}: blocks, sections and the card's rows`, () => {
      const ws = parsePlan(input(), { label, now: () => new Date(0) });
      check(render(ws), ws);
    });
  }

  it("lifts nothing out of a block: a forcing row's block sits whole under Forces replacement", () => {
    const ws = parsed([
      {
        actions: ["delete", "create"],
        before: { values: [{ a: 1, b: 1, c: 1 }], name: "x" },
        after: { values: [{ a: 2, b: 2, c: 2 }], name: "y" },
        replace_paths: [["values", 0, "a"]],
      },
    ]);
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`Forces replacement <span class="badge">1 forcing · 3 rows</span>`);
    expect(body).toContain(`Other changes <span class="badge">1</span>`);
    expect(check(render(ws), ws)).toBe(1);
  });

  it("says how many rows of a block fold away, in a figure that follows the fold toggle", () => {
    const changes: Change[] = Array.from({ length: 6 }, (_, i) => ({ before: { tags: { Name: `n${i}` } }, after: { tags: { Name: `m${i}`, CostCenter: "x" } } }));
    const body = bodyOf(cardOf(render(parsed(changes)), "aws_thing.r0"));
    expect(body).toContain(`<span class="nb-n"><span class="n-all">2 changed</span><span class="n-fold">1 changed, 1 folded</span></span>`);
  });

  it("calls a create's rows attributes, and lists no unchanged names on it", () => {
    const ws = parsed([{ actions: ["create"], before: null, after: { a: 1, tags: { x: "1", y: "2" }, empty: {}, none: null } }]);
    const res = ws.resources[0]!;
    const body = bodyOf(cardOf(render(ws), "aws_thing.r0"));
    expect(body).toContain(`<span class="nb-name">tags</span><span class="nb-n">2 attributes</span>`);
    expect(body).not.toContain("Unchanged attributes");
    expect(body).not.toMatch(/\d changed/);
    if (res.unchangedCount > 0) expect(body).toContain(`# (${res.unchangedCount} unchanged attribute${res.unchangedCount === 1 ? "" : "s"} hidden)`);
  });

  it("draws a block's single row as a row", () => {
    const body = bodyOf(cardOf(render(parsed([{ before: { values: [] }, after: { values: ["x"] } }])), "aws_thing.r0"));
    expect(body).not.toContain(`<details class="nb`);
    expect(pathsIn(body)).toEqual(["values[0]"]);
  });
});

describe("values as the plan has them", () => {
  it("writes a line break right after <pre>, so a value that starts with one keeps it", () => {
    expect(preHtml("x")).toBe("\nx");
    expect(preHtml("\n{}")).toBe("\n\n{}");
    expect(preHtml("\n\n{}")).toBe("\n\n\n{}");
    const doc = `{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::bucket/*"}]}`;
    for (const lead of ["\n", "\n\n"]) {
      const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { policy: `${lead}${doc}` } }])), "aws_thing.r0"));
      expect(body).toContain(`<pre class="lv-orig">\n${lead}{&quot;Version&quot;`);
    }
  });

  it("names mixed line endings, and keeps every carriage return for Copy", () => {
    const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { v: "a\r\nb\nc\n" } }])), "aws_thing.r0"));
    expect(body).toContain("3 lines · 7 B · mixed line endings");
    expect(body).toContain(`<li class="ls" data-o="1">a&#13;</li><li class="ls" data-o="2">b</li>`);
    expect(body).toContain(`js-lv-copy" data-nl="1"`);
    const two = bodyOf(cardOf(render(parsed([{ before: { v: "x\r\ny\r\n" }, after: { v: "x\ny\r\n" } }])), "aws_thing.r0"));
    expect(two).toContain("line endings CRLF → mixed");
    // A side with no line break has no line endings to name.
    const one = bodyOf(cardOf(render(parsed([{ before: { v: "x" }, after: { v: "x\r\ny" } }])), "aws_thing.r0"));
    expect(one).toContain(" · CRLF line endings");
    expect(one).not.toContain("LF →");
  });

  it("diffs a short value with a line break, and keeps a short single line on the row", () => {
    const body = bodyOf(cardOf(render(parsed([{ before: { v: "a\nb", s: "x" }, after: { v: "a\nc", s: "y" } }])), "aws_thing.r0"));
    expect(count(body, `class="ldv `)).toBe(1);
    expect(body).toContain(`<span class="dl-p">s</span><span class="dl-eq">=</span>`);
  });

  it("shows a JSON document next to an empty string as one formatted side, the empty one on the row", () => {
    const doc = `{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::bucket/*"}]}`;
    const body = bodyOf(cardOf(render(parsed([{ before: { policy: "" }, after: { policy: doc } }])), "aws_thing.r0"));
    expect(body).toContain(
      `<span class="dl-p">policy</span><span class="val val-before">&quot;&quot;</span><span class="arrow">→</span><span class="lv-fmt">JSON</span><span class="lv-meta">formatted, keys sorted · `,
    );
    expect(body).toContain(`class="ldv lw2 ldv1"`);
    expect(body).toContain(`<summary>Value as in the plan</summary>`);
  });

  it("never parses and writes a value again where it cannot be shown formatted", () => {
    const deep = `${"[".repeat(70)}12345678901234567890,1e400,-0${"]".repeat(70)}`;
    const mixed = { before: { a: "not json at all, but long enough to leave the row: ".repeat(3), deep }, after: { a: `{"n":12345678901234567890,"k":1,"k":2,"e":"\\u0041"}${" ".repeat(60)}`, deep: `${deep} ` } };
    const body = bodyOf(cardOf(render(parsed([mixed])), "aws_thing.r0"));
    expect(body).not.toContain(`class="ldv`);
    expect(body).toContain("12345678901234567890,1e400,-0");
    expect(body).toContain(`{\\&quot;n\\&quot;:12345678901234567890,\\&quot;k\\&quot;:1,\\&quot;k\\&quot;:2,\\&quot;e\\&quot;:\\&quot;\\\\u0041\\&quot;}`);
    expect(body).not.toContain("12345678901234567000");
  });

  it("offers no Copy for a value the page cannot carry exactly", () => {
    for (const v of ["a\u0000b\nc", "\uD800x\ny", "y\n\uDC00"]) {
      const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { v } }])), "aws_thing.r0"));
      expect(body, JSON.stringify(v)).toContain(`class="ldv `);
      expect(body, JSON.stringify(v)).not.toContain("js-lv-copy");
    }
  });

  it("offers no Copy for text with a line cut on screen", () => {
    const body = bodyOf(cardOf(render(parsed([{ actions: ["create"], before: null, after: { v: `a\n${"y".repeat(10_001)}` } }])), "aws_thing.r0"));
    expect(body).toContain(`<span class="lcut">… 1 more character</span>`);
    expect(body).not.toContain("js-lv-copy");
  });

  it("sees a missing final line break as a change of the last line", () => {
    const body = bodyOf(cardOf(render(parsed([{ before: { v: "a\nb\n" }, after: { v: "a\nb" } }])), "aws_thing.r0"));
    expect(body).toContain(`<span class="lv-n"><span class="c-delete">-1</span><span class="c-create">+1</span></span>`);
  });

  it("lists rows known now before those known only after apply, inside a block too", () => {
    const ws = parsed([{ before: { m: { a: 1, z: 1 } }, after: { m: { z: 2 } }, after_unknown: { m: { a: true } } }]);
    expect(ws.resources[0]!.attrs.map((a) => a.path)).toEqual(["m.a", "m.z"]);
    expect(pathsIn(bodyOf(cardOf(render(ws), "aws_thing.r0")))).toEqual(["m.z", "m.a"]);
  });

  it("writes numbers as en-US does", () => {
    for (const n of [0, 7, 999, 1_000, 12_345, 999_999, 1_000_000, 123_456_789, -1_234]) expect(number(n)).toBe(n.toLocaleString("en-US"));
  });

  it("keeps no more names than a model's own count", () => {
    const ws = parsed([{ before: { a: 1, b: 1, c: 1 }, after: { a: 2, b: 1, c: 1 } }]);
    const model = JSON.parse(JSON.stringify(ws));
    model.resources[0].unchangedCount = 1;
    expect(sanitizeWorkspaceReport(model).resources[0]!.unchangedPaths).toEqual(["b"]);
  });
});
