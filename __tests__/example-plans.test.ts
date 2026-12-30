import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseManifest } from "../src/core/modules";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { renderCheckOutput, renderComment, renderJobSummary } from "../src/core/render/markdown";
import { SKINS } from "../src/core/render/skins";
import { totalChanges, type AggregateReport, type WorkspaceReport } from "../src/core/types";

/**
 * The plans the product page, the demo and the screenshots use. Each one is
 * there to show something, and these tests hold it to that: a regenerated
 * plan that no longer shows it fails here, not on the page.
 */
const PLANS = join(__dirname, "..", "examples", "plans");
const NAMES = ["drift", "large", "mixed", "modules", "no-changes", "outputs"] as const;
type Name = (typeof NAMES)[number];

/** The plan's text, unpacked when it is kept compressed. */
function planText(name: Name): string {
  const packed = join(PLANS, name, "plan.json.gz");
  return existsSync(packed) ? gunzipSync(readFileSync(packed)).toString("utf8") : readFileSync(join(PLANS, name, "plan.json"), "utf8");
}

function load(name: Name): WorkspaceReport {
  const manifest = (file: string) => parseManifest(readFileSync(join(PLANS, name, file), "utf8"), file);
  return parsePlan(JSON.parse(planText(name)), {
    label: name,
    ...(existsSync(join(PLANS, name, "modules.json")) ? { modules: { manifest: manifest("modules.json"), base: manifest("base-modules.json") } } : {}),
  });
}

const reports = Object.fromEntries(NAMES.map((name) => [name, load(name)])) as Record<Name, WorkspaceReport>;

function aggregate(ws: WorkspaceReport): AggregateReport {
  return { schema: ws.schema, generatedAt: ws.generatedAt, workspaces: [ws], counts: ws.counts, meta: {} };
}

const tabs = (html: string) => [...html.matchAll(/ role="tab" id="[^"]*" data-tab="([a-z]+)"/g)].map((m) => m[1]);

describe("example plans", () => {
  it("covers every directory of examples/plans", () => {
    const dirs = readdirSync(PLANS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(dirs.sort()).toEqual([...NAMES]);
  });

  describe.each(NAMES)("%s", (name) => {
    it.each(SKINS)("renders with the %s theme", (skin) => {
      const html = renderHtml(aggregate(reports[name]), { theme: skin });
      expect(html).toMatch(new RegExp(`<html[^>]*data-skin="${skin}"`));
      expect(tabs(html)).toContain("changes");
      for (const res of reports[name].resources.slice(0, 5)) expect(html).toContain(res.address.replace(/"/g, "&quot;"));
    });

    it("renders as a comment, a job summary and a check run", () => {
      const report = aggregate(reports[name]);
      expect(renderComment(report)).not.toBe("");
      expect(renderJobSummary(report)).not.toBe("");
      expect(renderCheckOutput(reports[name]).summary).not.toBe("");
    });

    it("fits in the report whole", () => {
      expect(reports[name].resourcesTruncated).toBeUndefined();
      expect(reports[name].resources.some((r) => r.attrsTruncated)).toBe(false);
    });

    it("holds invented names and reserved addresses only", () => {
      const text = planText(name);
      for (const [ip] of text.matchAll(/(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])/g)) {
        expect(ip).toMatch(/^(10\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|0\.0\.0\.0$)/);
      }
      for (const [account] of text.matchAll(/(?<![\w-])\d{12}(?![\w-])/g)) expect(account).toBe("123456789012");
      for (const [host] of text.matchAll(/(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|cloud)\b/g)) {
        expect(host).toMatch(/(^|\.)(example\.(com|net|org)|amazonaws\.com|registry\.terraform\.io)$/);
      }
      expect(text).not.toMatch(/\b(AKIA|ASIA)[A-Z0-9]{16}\b|PRIVATE KEY|gh[pousr]_\w{20}|xox[abp]-/);
    });
  });

  it("mixed: every action, a replacement with its cause, a move and a repeated change", () => {
    const ws = reports.mixed;
    expect(ws.counts).toMatchObject({ create: 3, update: 30, replace: 2, delete: 3 });
    expect(ws.repeated).toHaveLength(1);
    expect(ws.repeated[0]).toMatchObject({ path: "tags_all.CostCenter", after: "cc-4120", resourceCount: 30 });
    const forced = ws.resources.filter((r) => r.action === "replace").map((r) => r.forcesReplacementPaths);
    expect(forced).toEqual([["container_definitions"], ["port"]]);
    expect(ws.resources.find((r) => r.address === "aws_s3_bucket.assets")?.previousAddress).toBe("aws_s3_bucket.static");
    expect(renderHtml(aggregate(ws))).toContain("Repeated changes");
  });

  it("modules: a Modules tab with a major version change, and several providers", () => {
    const ws = reports.modules;
    const row = (key: string) => ws.modules?.rows.find((r) => r.key === key);
    expect(row("network")).toMatchObject({ form: "registry", status: "version-changed", bump: "major" });
    expect(row("edge")).toMatchObject({ form: "git", status: "ref-changed", ref: "v1.5.0", baseRef: "v1.4.0" });
    expect(row("edge.waf")).toMatchObject({ form: "local", status: "same" });
    expect(row("observability.certificate")?.status).toBe("added");
    expect(row("legacy_redirects")?.status).toBe("removed");
    expect(ws.providers.map((p) => p.label).sort()).toEqual(["aws", "aws.us_east_1", "cloudflare", "datadog"]);
    expect(tabs(renderHtml(aggregate(ws)))).toEqual(expect.arrayContaining(["modules", "providers"]));
  });

  it("drift: some reverted by the plan, some left alone, one object deleted", () => {
    const ws = reports.drift;
    const outcomes = Object.fromEntries(ws.drift.map((d) => [d.address, d.outcome]));
    expect(outcomes).toEqual({
      "aws_cloudwatch_log_group.audit": "unplanned",
      "aws_cloudwatch_log_group.payments": "touched",
      "aws_ecs_service.payments": "untouched",
      "aws_iam_role_policy.payments": "touched",
      "aws_security_group.payments": "touched",
      "aws_sqs_queue.events": "touched",
      "aws_ssm_parameter.checkout_mode": "touched",
      "aws_ssm_parameter.webhook_url": "deleted-create",
    });
    const html = renderHtml(aggregate(ws));
    expect(tabs(html)).toContain("drift");
    expect(html).toContain("back to the value before the drift");
  });

  it("outputs: sensitive, unknown in part and in full, added and removed", () => {
    const ws = reports.outputs;
    const output = (name: string) => ws.outputs.find((o) => o.name === name);
    expect(output("warehouse_url")).toMatchObject({ action: "update", sensitive: true });
    expect(output("quality_topic_arn")).toMatchObject({ action: "create", unknown: true });
    expect(output("dataset_buckets")?.afterUnknown).toEqual({ shipments: { arn: true } });
    expect(output("legacy_ftp_host")?.action).toBe("delete");
    expect(ws.unchangedOutputs?.outputs.some((o) => o.sensitive)).toBe(true);
    const html = renderHtml(aggregate(ws));
    expect(tabs(html)).toContain("outputs");
    expect(html).not.toContain("not-a-real-secret");
  });

  it("large: about 2,000 resources, all of them in the report", () => {
    const ws = reports.large;
    const total = Object.values(ws.counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(1890);
    expect(ws.counts).toMatchObject({ create: 90, update: 1577, replace: 19, delete: 90 });
    expect(ws.resources).toHaveLength(totalChanges(ws.counts));
    expect(ws.repeated.map((r) => r.path)).toEqual(["tags_all.CostCenter", "retention_in_days"]);
  });

  it("no-changes: nothing to review", () => {
    const ws = reports["no-changes"];
    expect(totalChanges(ws.counts)).toBe(0);
    expect(ws.counts["no-op"]).toBe(6);
    expect(ws.drift).toEqual([]);
    expect(ws.outputs).toEqual([]);
  });
});
