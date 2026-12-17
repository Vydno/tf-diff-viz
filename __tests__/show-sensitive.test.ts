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
