import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import {
  GITHUB_COMMENT_LIMIT,
  changeSentence,
  renderCheckOutput,
  renderComment,
  renderJobSummary,
} from "../src/core/render/markdown";
import { sanitizeWorkspaceReport } from "../src/core/validate";
import { addCounts, emptyCounts, type AggregateReport, type WorkspaceReport } from "../src/core/types";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

function aggregate(workspaces: WorkspaceReport[]): AggregateReport {
  return {
    schema: 1,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta: { repo: "acme/infra", sha: "abcdef1234567", prNumber: 7 },
  };
}

const dev = () =>
  parsePlan(fixture("plan-mixed.json"), { label: "dev / eu-west-1", directory: "envs/dev" });
const prod = () => parsePlan(fixture("plan-no-changes.json"), { label: "prod / us-east-1" });

describe("changeSentence", () => {
  it("lists only non-zero actions", () => {
    expect(changeSentence({ ...emptyCounts(), create: 2, delete: 1 })).toBe("2 to add, 1 to destroy");
  });

  it("says no changes for an empty plan", () => {
    expect(changeSentence(emptyCounts())).toBe("no changes");
  });
});

describe("renderComment", () => {
  it("renders full detail for a small plan", () => {
    const { body, level } = renderComment(aggregate([dev()]));
    expect(level).toBe("full");
    expect(body).toContain("<!-- tf-diff-viz -->");
    expect(body).toContain("2 to add, 2 to change, 1 to replace, 1 to destroy");
    expect(body).toContain("@@ - delete  aws_s3_bucket.legacy_logs @@");
  });

  it("uses diff fences so GitHub colours the change lines", () => {
    const { body } = renderComment(aggregate([dev()]));
    expect(body).toContain("```diff");
    expect(body).toMatch(/^! instance_type = "t3\.micro" -> "t3\.small"$/m);
    expect(body).toMatch(/^\+ tags\.Owner = "platform-team"$/m);
    expect(body).toMatch(/^! password = \(sensitive value\) -> \(sensitive value\)$/m);
  });

  it("warns about destructive changes with a GitHub alert", () => {
    expect(renderComment(aggregate([dev()])).body).toContain("> [!WARNING]");
  });

  it("adds a workspace table only when there is more than one workspace", () => {
    expect(renderComment(aggregate([dev()])).body).not.toContain("| Workspace |");
    const multi = renderComment(aggregate([dev(), prod()])).body;
    expect(multi).toContain("| Workspace |");
    expect(multi).toContain("prod / us-east-1");
  });

  it("links to published reports from the table", () => {
    const ws = dev();
    ws.reportUrl = "https://example.com/pr-7/dev/index.html";
    const body = renderComment(aggregate([ws, prod()])).body;
    expect(body).toContain("[open](https://example.com/pr-7/dev/index.html)");
  });

  it("escapes pipes so a resource name cannot break the table", () => {
    const ws = prod();
    ws.label = "weird | label";
    expect(renderComment(aggregate([ws, dev()])).body).toContain("weird \\| label");
  });

  it("never leaks sensitive values", () => {
    const body = renderComment(aggregate([dev()])).body;
    expect(body).not.toContain("hunter2");
    expect(body).toContain("(sensitive value)");
  });

  it("degrades detail instead of exceeding the GitHub comment limit", () => {
    const many: WorkspaceReport[] = [];
    for (let i = 0; i < 40; i++) {
      const ws = dev();
      ws.label = `workspace-${i}`;
      ws.slug = `workspace-${i}`;
      many.push(ws);
    }
    const { body, level } = renderComment(aggregate(many));
    expect(body.length).toBeLessThanOrEqual(GITHUB_COMMENT_LIMIT);
    expect(level).not.toBe("full");
  });

  it("always fits, even with an absurd number of workspaces", () => {
    const many: WorkspaceReport[] = [];
    for (let i = 0; i < 4000; i++) {
      const ws = prod();
      ws.label = `ws-${i}`;
      many.push(ws);
    }
    expect(renderComment(aggregate(many)).body.length).toBeLessThanOrEqual(GITHUB_COMMENT_LIMIT);
  });

  it("handles a run where no plans were found", () => {
    expect(renderComment(aggregate([])).body).toContain("No terraform plans were found");
  });
});

describe("renderCheckOutput", () => {
  it("summarises the workspace in the check title", () => {
    const output = renderCheckOutput(dev());
    expect(output.title).toBe("2 to add, 2 to change, 1 to replace, 1 to destroy");
    expect(output.summary).toContain("dev / eu-west-1");
    expect(output.summary).toContain("envs/dev");
  });

  it("marks an errored plan in the title", () => {
    const ws = dev();
    ws.errored = true;
    expect(renderCheckOutput(ws).title).toMatch(/^Plan errored/);
  });

  it("stays inside the check run field limits", () => {
    const output = renderCheckOutput(dev());
    expect(output.title.length).toBeLessThanOrEqual(255);
    expect(output.summary.length).toBeLessThanOrEqual(65535);
    expect(output.text.length).toBeLessThanOrEqual(65535);
  });
});

describe("comment marker", () => {
  it("is present by default so the sticky comment can be found again", () => {
    expect(renderComment(aggregate([dev()])).body).toContain("<!-- tf-diff-viz -->");
  });

  it("can be omitted for check run output, which is addressed by name", () => {
    const body = renderComment(aggregate([dev()]), { includeMarker: false }).body;
    expect(body).not.toContain("<!-- tf-diff-viz -->");
    expect(body.startsWith("### ◈")).toBe(true);
  });

  it("honours a custom marker so two reports can share one pull request", () => {
    const body = renderComment(aggregate([dev()]), { marker: "tf-diff-viz:apply" }).body;
    expect(body).toContain("<!-- tf-diff-viz:apply -->");
  });
});

describe("label escaping", () => {
  it("neutralises markup in a workspace label", () => {
    const ws = prod();
    ws.label = '<img src=x onerror=alert(1)>';
    const body = renderComment(aggregate([ws, dev()])).body;
    expect(body).not.toContain("<img ");
    expect(body).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("keeps a pipe from breaking the summary table", () => {
    const ws = prod();
    ws.label = "a | b";
    const body = renderComment(aggregate([ws, dev()])).body;

    const tableRow = body.split("\n").find((line) => line.startsWith("|") && line.includes("a \\| b"));
    expect(tableRow).toBeDefined();
    // Every pipe inside the cell must be escaped, or the row grows a column.
    expect(tableRow).not.toMatch(/[^\\]\| b/);
  });
});

describe("data source reads", () => {
  const withReads = () =>
    parsePlan(fixture("plan-mixed.json"), { label: "dev / eu-west-1", includeDataSources: true });

  it("are left out by default, exactly as before", () => {
    const { body, level } = renderComment(aggregate([dev()]));
    expect(level).toBe("full");
    expect(body).not.toContain("data.aws_ami.ubuntu");
    expect(renderJobSummary(aggregate([dev()]))).not.toContain("data.aws_ami.ubuntu");
    expect(renderCheckOutput(dev()).text).not.toContain("data.aws_ami.ubuntu");
  });

  it("follow the changes in comment, job summary and check run with includeDataSources", () => {
    const { body } = renderComment(aggregate([withReads()]));
    expect(body).toMatch(/@@ <= \w+ +data\.aws_ami\.ubuntu @@/);
    expect(body.indexOf("data.aws_ami.ubuntu")).toBeGreaterThan(body.indexOf("aws_s3_bucket.legacy_logs"));
    expect(renderJobSummary(aggregate([withReads()]))).toContain("data.aws_ami.ubuntu");
    expect(renderCheckOutput(withReads()).text).toContain("data.aws_ami.ubuntu");
  });

  it("keep the flag through a model read back by the aggregate action", () => {
    const model = sanitizeWorkspaceReport(JSON.parse(JSON.stringify(withReads())));
    expect(model.dataReadsInMarkdown).toBe(true);
    expect(renderComment(aggregate([model])).body).toContain("data.aws_ami.ubuntu");
    const plain = sanitizeWorkspaceReport(JSON.parse(JSON.stringify(dev())));
    expect(plain).not.toHaveProperty("dataReadsInMarkdown");
    expect(renderComment(aggregate([plain])).body).not.toContain("data.aws_ami.ubuntu");
  });

  it("say when the list of reads was capped, separately from the changes", () => {
    const reads = Array.from({ length: 5 }, (_, i) => ({
      address: `data.null_data_source.d${i}`,
      mode: "data",
      type: "null_data_source",
      name: `d${i}`,
      provider_name: "registry.terraform.io/hashicorp/null",
      change: { actions: ["read"], before: null, after: {}, after_unknown: {} },
    }));
    const plan = { format_version: "1.2", resource_changes: reads };
    const capped = parsePlan(plan, { label: "x", maxResources: 2, includeDataSources: true });
    const note = "_Showing 2 of 5 data source reads._";
    expect(renderComment(aggregate([capped])).body).toContain(note);
    expect(renderJobSummary(aggregate([capped]))).toContain(note);
    expect(renderCheckOutput(capped).text).toContain(note);
    expect(renderComment(aggregate([capped])).body).not.toContain("changed resources._");

    // Reads left out of markdown, or all of them listed: nothing to say.
    const hidden = parsePlan(plan, { label: "x", maxResources: 2 });
    expect(renderComment(aggregate([hidden])).body).not.toContain("data source reads");
    const all = parsePlan(plan, { label: "x", includeDataSources: true });
    expect(renderComment(aggregate([all])).body).not.toContain("data source reads");
  });
});
