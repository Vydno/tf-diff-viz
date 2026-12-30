/**
 * `showSensitive`: the HTML report, and only the HTML report, shows the
 * values terraform marked sensitive. The model, the markdown and anything
 * rebuilt from a model stay masked whatever the flag.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { parsePlan, type ParseOptions } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { SENSITIVE_MARK } from "../src/core/render/rows";
import { renderCheckOutput, renderComment, renderJobSummary } from "../src/core/render/markdown";
import { SKINS } from "../src/core/render/skins";
import { addCounts, emptyCounts, type AggregateReport, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";

const plan = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "plan-sensitive.json"), "utf8"));

/** Every value the fixture marks sensitive, one per case. */
const SECRETS = [
  "SECRET-create-password", // create, top-level attribute
  "SECRET-update-old", // update, both sides
  "SECRET-update-new",
  "SECRET-map-old", // nested in a map
  "SECRET-map-new",
  "SECRET-list-old", // nested in a list of objects
  "SECRET-list-new",
  "SECRET-replace-old-key", // replace, before side; after is unknown
  "SECRET-delete-result", // delete
  "SECRETOldline11", // a line of a long text value
  "SECRETNewline11",
  "-tail-old", // the end of a long value of one line
  "-tail-new",
  "SECRET-policy-old", // a JSON document
  "SECRET-policy-new",
  "SECRET-settings-old", // in an object marked whole
  "SECRET-settings-new",
  "SECRET-drift-old", // drift
  "SECRET-object-old", // in an output that is an object
  "SECRET-object-new",
  "SECRET-output-old", // changed sensitive output
  "SECRET-output-new",
  "SECRET-output-unchanged", // unchanged sensitive output
];

/**
 * The ones the HTML report shows: an output the plan leaves alone is listed
 * with its type and size, never its value, sensitive or not.
 */
const SHOWN = SECRETS.filter((secret) => secret !== "SECRET-output-unchanged");

const NOW = new Date("2026-12-17T09:30:00.000Z");
const OPTIONS: ParseOptions = { label: "prod", now: () => NOW };

function aggregate(ws: WorkspaceReport): AggregateReport {
  return { schema: ws.schema, generatedAt: ws.generatedAt, workspaces: [ws], counts: addCounts(emptyCounts(), ws.counts), meta: {} };
}

const masked = parsePlan(plan, OPTIONS);
const shown = parsePlan(plan, { ...OPTIONS, showSensitive: true });

/** Every surface a run writes or sends, each drawn as the report action draws it. */
const SURFACES: Array<[string, () => string]> = [
  ["the model file", () => JSON.stringify(masked, null, 2)],
  ["the pull request comment", () => renderComment(aggregate(masked)).body],
  ["the job summary", () => renderJobSummary(aggregate(masked))],
  ["the check run", () => JSON.stringify(renderCheckOutput(masked))],
];

describe("show-sensitive on", () => {
  const html = renderHtml(aggregate(shown));

  it.each(SHOWN)("shows %s in the HTML report", (secret) => {
    expect(html).toContain(secret);
  });

  it("lists an unchanged sensitive output with its type and size, as any other", () => {
    const row = /<tr[^>]*data-sens="1"[^>]*data-noop="1"[\s\S]*?<\/tr>/.exec(html)?.[0] ?? "";
    expect(row).toContain("conn_string");
    expect(row).toContain(`<span class="sens">sensitive</span>`);
    expect(row).not.toContain("SECRET-output-unchanged");
    expect(row).toContain(`<td class="or-size">25 B</td>`);
  });

  it("keeps a value not known until apply unknown", () => {
    const key = shown.resources.find((r) => r.address === "tls_private_key.signing")!;
    const pem = key.attrs.find((a) => a.path === "private_key_pem")!;
    expect(pem.before).toBe("SECRET-replace-old-key");
    expect(pem.after).toBeUndefined();
    expect(pem.unknown).toBe(true);
    expect(html).toContain("(known after apply)");
  });

  it("marks the page, the rows and the outputs it unmasks", () => {
    expect(html).toContain(`<html lang="en" data-theme="light" data-skin="github" data-sensitive="unmasked">`);
    expect(html).toContain("This report shows sensitive values unmasked.");
    expect(html).toContain("sensitive values are shown unmasked in this file.");
    // A mark per sensitive attribute row, and per sensitive output in the
    // table and in its detail.
    const marks = html.match(/<span class="sens">sensitive<\/span>/g) ?? [];
    expect(marks.length).toBeGreaterThanOrEqual(8);
    expect(html).not.toContain("(sensitive value)");
  });

  it("still counts its changes as the masked model does", () => {
    expect(shown.counts).toEqual(masked.counts);
    expect(shown.resources.map((r) => r.address)).toEqual(masked.resources.map((r) => r.address));
  });

  it("never copies a sensitive value into a search attribute", () => {
    const attrs = [...html.matchAll(/data-search="([^"]*)"/g)].map((m) => m[1]).join(" ");
    for (const secret of SECRETS) expect(attrs.toLowerCase()).not.toContain(secret.toLowerCase());
  });

  it("carries a stylesheet the policy allows, in every skin", () => {
    for (const theme of SKINS) {
      const page = renderHtml(aggregate(shown), { theme });
      const style = /<style>([\s\S]*?)<\/style>/.exec(page)![1]!;
      const hash = createHash("sha256").update(style, "utf8").digest("base64");
      expect(page.replace(/&#39;/g, "'")).toContain(`style-src 'sha256-${hash}'`);
      expect(style).toContain(".unmasked");
      expect(style).toContain(`[data-skin="aws"] .sens`);
      expect(page).not.toMatch(/\sstyle="/);
    }
  });

  it.each(SURFACES)("keeps every secret out of %s", (_name, render) => {
    const text = render();
    for (const secret of SECRETS) expect(text).not.toContain(secret);
  });

  it("is never carried into a model rebuilt from it", () => {
    const rebuilt = JSON.stringify(sanitizeWorkspaceReport(JSON.parse(JSON.stringify(shown))));
    for (const secret of SECRETS) expect(rebuilt).not.toContain(secret);
    expect(rebuilt).not.toContain("unmasked");
    // A page drawn from the rebuilt model is a masked page.
    const page = renderHtml(aggregate(sanitizeWorkspaceReport(JSON.parse(JSON.stringify(shown)))));
    for (const secret of SECRETS) expect(page).not.toContain(secret);
    expect(page).not.toContain("data-sensitive");
  });
});

describe("show-sensitive off", () => {
  it.each([
    ["the HTML report", () => renderHtml(aggregate(masked))],
    ...SURFACES,
  ] as Array<[string, () => string]>)("keeps every secret out of %s", (_name, render) => {
    const text = render();
    for (const secret of SECRETS) expect(text).not.toContain(secret);
  });

  it("draws the same page and model as before the flag existed", () => {
    const off = parsePlan(plan, { ...OPTIONS, showSensitive: false });
    expect(JSON.stringify(off)).toBe(JSON.stringify(masked));
    expect(JSON.stringify(masked)).not.toContain("unmasked");
    const html = renderHtml(aggregate(masked));
    expect(html).toContain(`<html lang="en" data-theme="light" data-skin="github">`);
    expect(html).not.toContain("data-sensitive");
    expect(html).not.toContain(`class="unmasked"`);
    expect(html).not.toContain(".unmasked");
    expect(html).not.toContain(`class="sens"`);
    expect(html).toContain("sensitive values are redacted before this file is written.");
  });
});

describe("how a shown value is drawn", () => {
  const unescape = (text: string) => text.replace(/&#13;/g, "\r").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const draw = (sensitive: boolean, before: unknown, after: unknown, change: Record<string, unknown> = {}) => {
    const flags = { before_sensitive: sensitive && before !== undefined ? { v: true } : {}, after_sensitive: sensitive ? { v: true } : {} };
    const ws = parsePlan(
      {
        resource_changes: [
          { address: "x.y", mode: "managed", type: "x", name: "y", change: { actions: ["update"], before: { v: before }, after: { v: after }, after_unknown: {}, ...flags, ...change } },
        ],
      },
      { ...OPTIONS, showSensitive: true },
    );
    return cardOf(renderHtml(aggregate(ws)));
  };
  const cardOf = (html: string) => /<div class="res-body cb">([\s\S]*?)<div class="no-results">/.exec(html)![1]!;
  const outputPage = (before: unknown, after: unknown, sensitive = true) =>
    /<div class="od-list">([\s\S]*?)<\/div><div class="sr ot-live"/.exec(
      renderHtml(
        aggregate(
          parsePlan(
            { resource_changes: [], output_changes: { o: { actions: ["update"], before, after, after_unknown: false, before_sensitive: sensitive, after_sensitive: sensitive } } },
            { ...OPTIONS, showSensitive: true },
          ),
        ),
      ),
    )![1]!;
  const lines = (tag: string, n: number, edit = -1) => Array.from({ length: n }, (_, i) => (i === edit ? `${tag} edited` : `FAKE line ${i}`)).join("\n");

  const LONG: [string, unknown, unknown][] = [
    ["text of many lines", lines("a", 60), lines("b", 60, 30)],
    ["a JSON document", JSON.stringify({ z: "FAKE".repeat(40), a: 1 }), JSON.stringify({ z: "FAKE".repeat(40), a: 2 })],
  ];

  it.each(LONG)("draws %s as any other long value, but marked and with no Copy", (_name, before, after) => {
    const secret = draw(true, before, after);
    const open = draw(false, before, after);
    expect(open).toContain("js-lv-copy");
    expect(secret).not.toContain("js-lv-copy");
    expect(secret).toContain(SENSITIVE_MARK);
    const same = (html: string) => html.replace(SENSITIVE_MARK, "").replace(/<button type="button" class="icon-btn js-lv-copy"[\s\S]*?<\/button>/, "").replace(/<span class="lv-acts dv-js"><\/span>/, "");
    expect(same(secret)).toBe(same(open));
  });

  it.each([
    ["one line of text", (end: string) => `FAKE${"k".repeat(5_000)}${end}`],
    ["an object", (end: string) => ({ a: "FAKE".repeat(300), b: { c: end } })],
    ["a list", (end: string) => ["FAKE".repeat(300), end]],
  ] as [string, (end: string) => unknown][])("draws %s in full, so two that differ at the end read apart", (_name, value) => {
    const html = unescape(draw(true, value("-END-ONE"), value("-END-TWO")));
    expect(html).toContain("-END-ONE");
    expect(html).toContain("-END-TWO");
    expect(html).not.toContain("…");
    expect(html).not.toContain("not included");
  });

  it("draws the known side in full when the other is known only after apply", () => {
    const html = unescape(draw(true, `${lines("a", 60)}\nFAKE-END`, undefined, { after: {}, after_unknown: { v: true } }));
    expect(html).toContain("FAKE-END");
    expect(html).toContain("(known after apply)");
  });

  it("draws in full a side that is open beside one that is not", () => {
    const html = unescape(draw(true, `${"o".repeat(900)}-END-ONE`, `${"o".repeat(900)}-END-TWO`, { before_sensitive: {} }));
    expect(html).toContain("-END-ONE");
    expect(html).toContain("-END-TWO");
  });

  it("says how much of a value past the limit it left out", () => {
    const html = unescape(draw(true, `FAKE${"k".repeat(149_996)}`, `FAKE${"k".repeat(149_995)}!`));
    expect(html).toMatch(/Cut: the first [\d,]+ of 150,002 characters of the value before and the first [\d,]+ of 150,002 characters of the value after are shown\. The two may differ in what is left out\./);
    expect(html.length).toBeLessThan(120_000);
  });

  it("says so too when earlier values used the card's budget up", () => {
    const attrs = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`k${i}`, `FAKE${i}${"k".repeat(60_000)}`]));
    const marks = Object.fromEntries(Object.keys(attrs).map((k) => [k, true]));
    const html = draw(true, undefined, undefined, { actions: ["create"], before: null, after: attrs, before_sensitive: false, after_sensitive: marks });
    const rows = html.split(`<div class="dl `).slice(1);
    expect(rows).toHaveLength(6);
    for (const row of rows) expect(row.includes("k".repeat(60_000)) || row.includes("Cut: the first ")).toBe(true);
    expect(rows[5]).toContain("Cut: the first ");
    // The same for long values of many lines, which have a note of their own.
    const many = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`k${i}`, lines("a", 900)]));
    const last = draw(true, undefined, undefined, { actions: ["create"], before: null, after: many, before_sensitive: false, after_sensitive: { k0: true, k1: true, k2: true, k3: true } })
      .split(`<div class="dl `)
      .pop()!;
    expect(last).toContain("this card reached its budget");
    expect(last).toContain("Cut: the first ");
  });

  it.each([
    ["one line", "FAKE-old", "FAKE-new"],
    ["a long line", `FAKE${"k".repeat(3_000)}1`, `FAKE${"k".repeat(3_000)}2`],
    ["text of many lines", lines("a", 60), lines("b", 60, 30)],
    ["an object", { a: "FAKE-old", pem: lines("a", 30) }, { a: "FAKE-new", pem: lines("b", 30, 3) }],
    ["a list", ["FAKE-old", lines("a", 30)], ["FAKE-new", lines("b", 30, 3)]],
    ["a container too large for a row", { a: { b: "x" } }, { a: Array.from({ length: 3_000 }, () => "FAKE-item") }],
  ])("draws a sensitive output that is %s with no Copy, every row marked", (name, before, after) => {
    const html = outputPage(before, after);
    // Nor for an open one too large to draw whole, which proves nothing.
    if (name !== "a container too large for a row") expect(outputPage(before, after, false)).toContain("js-lv-copy");
    expect(html).not.toContain("js-lv-copy");
    const rows = html.split(/<div class="dl /).slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toContain(SENSITIVE_MARK);
    if (typeof after === "string") expect(unescape(html).split(after.slice(-12)).length).toBeGreaterThan(2);
  });

  it("never folds a sensitive change as a repeated one, nor lists it", () => {
    const resource = (name: string) => ({
      address: `x.${name}`,
      mode: "managed",
      type: "x",
      name,
      change: { actions: ["update"], before: { v: "FAKE-old", w: 1 }, after: { v: "FAKE-new", w: 2 }, after_unknown: {}, before_sensitive: { v: true }, after_sensitive: { v: true } },
    });
    const ws = parsePlan({ resource_changes: ["a", "b", "c"].map(resource) }, { ...OPTIONS, showSensitive: true, repeatThreshold: 2 });
    expect(ws.repeated!.map((r) => r.path)).toEqual(["w"]);
    const html = renderHtml(aggregate(ws));
    for (const row of html.split(/<div class="dl /).filter((part) => part.includes("FAKE-new"))) expect(row.slice(0, 40)).not.toContain("dl-rep");
  });
});
