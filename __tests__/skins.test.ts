import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { DEFAULT_SKIN, SKINS, parseSkin } from "../src/core/render/skins";
import type { AggregateReport } from "../src/core/types";

function aggregate(): AggregateReport {
  const plan = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "plan-mixed.json"), "utf8"));
  const ws = parsePlan(plan, { label: "dev" });
  return { schema: ws.schema, generatedAt: ws.generatedAt, workspaces: [ws], counts: ws.counts, meta: {} };
}

describe("skins", () => {
  it("defaults to the terraform theme", () => {
    expect(DEFAULT_SKIN).toBe("terraform");
    expect(parseSkin(undefined)).toBe("terraform");
    expect(parseSkin("")).toBe("terraform");
    expect(parseSkin(" GitHub ")).toBe("github");
  });

  it("rejects unknown themes", () => {
    expect(() => parseSkin("solarized")).toThrow(/Invalid theme/);
    expect(() => parseSkin('"><script>')).toThrow(/Invalid theme/);
  });

  it.each(SKINS)("renders the %s theme as the initial one", (skin) => {
    const html = renderHtml(aggregate(), { theme: skin });
    expect(html).toMatch(new RegExp(`<html[^>]*data-skin="${skin}"`));
    for (const other of SKINS) expect(html).toContain(`<option value="${other}"`);
  });

  it("ships every palette in both modes and keeps the CSP hash valid", () => {
    const html = renderHtml(aggregate(), { theme: "aws" });
    for (const skin of SKINS) {
      expect(html).toContain(`[data-skin="${skin}"]`);
      expect(html).toContain(`[data-skin="${skin}"][data-theme="dark"]`);
    }
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!;
    const hash = createHash("sha256").update(style, "utf8").digest("base64");
    expect(html.replace(/&#39;/g, "'")).toContain(`style-src 'sha256-${hash}'`);
    expect(html).not.toMatch(/\sstyle="/);
  });
});
