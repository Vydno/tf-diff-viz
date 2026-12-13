import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { STYLESHEET } from "../src/core/render/theme";
import { CLIENT_SCRIPT } from "../src/core/render/client";
import { assignReportUrls, sanitizeWorkspaceReport as sanitizeModel } from "../src/core/validate";
import { addCounts, emptyCounts, type AggregateReport, type WorkspaceReport } from "../src/core/types";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

function aggregate(workspaces: WorkspaceReport[]): AggregateReport {
  return {
    schema: 1,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta: { repo: "acme/infra", prNumber: 7, sha: "abcdef1234567" },
  };
}

const mixed = () => parsePlan(fixture("plan-mixed.json"), { label: "dev / eu-west-1" });
const longValues = () => parsePlan(fixture("plan-long-values.json"), { label: "long values" });

/** Cheap well-formedness check for the container elements we generate. */
function unbalancedTags(html: string, tag: string): number {
  const open = html.match(new RegExp(`<${tag}[\\s>]`, "g"))?.length ?? 0;
  const close = html.match(new RegExp(`</${tag}>`, "g"))?.length ?? 0;
  return open - close;
}

describe("renderHtml", () => {
  it("produces a self-contained document with no external requests", () => {
    const html = renderHtml(aggregate([mixed()]));
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+rel="stylesheet"/);
    expect(html).not.toMatch(/https?:\/\/(?!github\.com)/);
  });

  it("balances every container element it emits", () => {
    const html = renderHtml(aggregate([mixed(), longValues()]));
    for (const tag of ["div", "details", "pre", "span", "section", "main", "body"]) {
      expect({ tag, unbalanced: unbalancedTags(html, tag) }).toEqual({ tag, unbalanced: 0 });
    }
  });

  it("escapes values that would otherwise inject markup", () => {
    const ws = mixed();
    ws.label = '</title><script>alert(1)</script>';
    ws.resources[0]!.address = '<img src=x onerror=alert(2)>';
    ws.resources[0]!.attrs[0]!.after = '"><script>alert(3)</script>';

    const html = renderHtml(aggregate([ws]));

    // No raw tag can survive, and the payload can never close its own tag or
    // terminate the attribute it sits in.
    expect(html).not.toContain("<script>alert(");
    expect(html).not.toContain("<img ");
    expect(html).not.toContain("alert(2)>");
    expect(html).not.toContain('"><script');

    // The payload is still visible to the reader, just inert.
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(2)&gt;");

    // Ids are sanitised down to an id-safe alphabet rather than escaped.
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it("never writes a sensitive value, including into the search index", () => {
    const html = renderHtml(aggregate([mixed()]));
    expect(html).not.toContain("hunter2");
    expect(html).not.toContain("postgres://user:pass");
    expect(html).toContain("(sensitive value)");

    const searchAttributes = [...html.matchAll(/data-search="([^"]*)"/g)].map((m) => m[1]!);
    expect(searchAttributes.length).toBeGreaterThan(0);
    for (const index of searchAttributes) expect(index).not.toContain("hunter2");
  });

  it("gives every resource a unique anchor", () => {
    const ids = [...renderHtml(aggregate([mixed(), longValues()])).matchAll(/<details class="res[^"]*" id="([^"]+)"/g)].map(
      (m) => m[1]!,
    );
    expect(ids.length).toBeGreaterThan(5);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("marks computed and sensitive values with the muted style", () => {
    const html = renderHtml(aggregate([mixed()]));
    expect(html).toContain('<span class="val val-special">(known after apply)</span>');
    expect(html).toContain('<span class="val val-special">(sensitive value)</span>');
  });

  it("flags the attribute that forces a replacement", () => {
    expect(renderHtml(aggregate([mixed()]))).toContain('<span class="forces"># forces replacement</span>');
  });

  it("pretty prints an IAM policy stored as an opaque JSON string", () => {
    const html = renderHtml(aggregate([longValues()]));
    expect(html).toContain("&quot;Version&quot;: &quot;2012-10-17&quot;");
    // The escaped-quote soup terraform stores must not survive into the block.
    expect(html).not.toContain('\\&quot;Version\\&quot;');
  });

  it("keeps real line breaks in a shell script instead of printing \\n", () => {
    const html = renderHtml(aggregate([longValues()]));
    expect(html).toContain("#!/bin/bash\nset -euo pipefail");
  });

  it("renders short values inline and long ones as a block", () => {
    const html = renderHtml(aggregate([longValues()]));
    expect(html).toMatch(/<span class="dl-p">short<\/span><span class="dl-eq">=<\/span>/);
    // A block row drops the `=` because the values sit underneath.
    expect(html).toMatch(/<span class="dl-p">policy<\/span><\/div><pre>/);
  });

  it("shows the sidebar only when there is more than one workspace", () => {
    expect(renderHtml(aggregate([mixed()]))).not.toContain('class="sidebar"');
    expect(renderHtml(aggregate([mixed(), longValues()]))).toContain('class="sidebar"');
  });

  it("renders an explicit empty state for a plan with no changes", () => {
    const clean = parsePlan(fixture("plan-no-changes.json"), { label: "prod" });
    expect(renderHtml(aggregate([clean]))).toContain("No changes. Infrastructure matches the configuration.");
  });

  it("warns about destructive plans in the body", () => {
    expect(renderHtml(aggregate([mixed()]))).toContain("will be destroyed or replaced");
  });
});

describe("renderHtml default expansion", () => {
  it("expands destroys and replaces so the danger is visible without clicking", () => {
    const html = renderHtml(aggregate([mixed()]));
    expect(html).toMatch(/<details class="res res-delete"[^>]* open>/);
    expect(html).toMatch(/<details class="res res-replace"[^>]* open>/);
    // Everything else stays collapsed.
    expect(html).not.toMatch(/<details class="res res-create"[^>]* open>/);
    expect(html).not.toMatch(/<details class="res res-update"[^>]* open>/);
  });

  it("keeps a mass deletion collapsed so the page stays scannable", () => {
    const ws = mixed();
    const doomed = ws.resources.find((r) => r.action === "delete")!;
    ws.resources = Array.from({ length: 25 }, (_, i) => ({ ...doomed, address: `aws_s3_bucket.b${i}` }));
    expect(renderHtml(aggregate([ws]))).not.toMatch(/<details class="res[^>]* open>/);
  });
});

describe("responsive layout", () => {
  const multi = () => renderHtml(aggregate([mixed(), longValues()]));

  it("offers a workspace picker for viewports that hide the sidebar", () => {
    // The sidebar is display:none below 900px, so without this control the
    // other workspaces would be unreachable on a laptop split-screen or phone.
    const html = multi();
    expect(html).toContain('id="ws-picker"');
    const picker = /<select class="ws-picker"[\s\S]*?<\/select>/.exec(html)?.[0] ?? "";
    expect((picker.match(/<option value="/g) ?? []).length).toBe(2);
  });

  it("omits the picker when there is nothing to switch between", () => {
    expect(renderHtml(aggregate([mixed()]))).not.toContain('id="ws-picker"');
  });

  it("labels picker options with the change summary", () => {
    expect(multi()).toMatch(/<option value="dev-eu-west-1">[^<]*2 to add/);
  });
});

describe("stylesheet", () => {
  it("derives sticky offsets from the measured top bar, not a fixed number", () => {
    // The bar is 54px on a desktop and over 100px once it wraps; a constant
    // made the toolbar slide underneath it.
    expect(STYLESHEET).not.toMatch(/top:\s*53px/);
    expect(STYLESHEET).toContain("top: var(--topbar-h)");
    expect(CLIENT_SCRIPT).toContain("--topbar-h");
  });

  it("places responsive overrides after the rules they override", () => {
    // Same specificity means source order decides; the media queries were
    // silently losing to the base rules when declared earlier.
    const media900 = STYLESHEET.indexOf("@media (max-width: 900px)");
    const media620 = STYLESHEET.indexOf("@media (max-width: 620px)");
    for (const base of [".toolbar {", ".topbar {", ".res > summary {", ".stat {"]) {
      expect(STYLESHEET.indexOf(base)).toBeGreaterThan(-1);
      expect(media620).toBeGreaterThan(STYLESHEET.indexOf(base));
    }
    expect(media900).toBeGreaterThan(STYLESHEET.indexOf(".sidebar {"));
    expect(media900).toBeLessThan(media620);
  });

  it("lets the top bar and resource headers wrap instead of overflowing", () => {
    expect(STYLESHEET).toMatch(/\.topbar \{[^}]*flex-wrap: wrap/s);
    expect(STYLESHEET).toMatch(/\.res > summary \{[^}]*flex-wrap: wrap/s);
  });
});

describe("report hardening", () => {
  it("ships a content security policy that matches its own style and script", async () => {
    const { createHash } = await import("node:crypto");
    const { sanitizeWorkspaceReport } = await import("../src/core/validate");
    const { renderHtml: render } = await import("../src/core/render/html");
    const ws = sanitizeWorkspaceReport({ schema: 2, label: "x", resources: [] });
    const html = render({ schema: 2, generatedAt: "", workspaces: [ws], counts: ws.counts, meta: {} });

    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
    const policy = csp.replace(/&#39;/g, "'");
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toContain("unsafe");

    const hash = (s: string) => `'sha256-${createHash("sha256").update(s, "utf8").digest("base64")}'`;
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!;
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
    expect(policy).toContain(`style-src ${hash(style)}`);
    expect(policy).toContain(`script-src ${hash(script)}`);

    // Anything the policy would block must not be in the document.
    expect(html).not.toMatch(/\sstyle="/);
    expect(html).not.toMatch(/\son[a-z]+="/);
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
  });

  it("drops links that are not plain http(s)", async () => {
    const { safeHttpUrl } = await import("../src/core/util");
    expect(safeHttpUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeHttpUrl("data:text/html,x")).toBeUndefined();
    expect(safeHttpUrl("https://user:pw@example.com/")).toBeUndefined();
    expect(safeHttpUrl("//example.com")).toBeUndefined();
    expect(safeHttpUrl(42)).toBeUndefined();
    expect(safeHttpUrl("https://example.com/a) [x](javascript:1")).not.toMatch(/[()[\]\s]/);
    expect(safeHttpUrl("https://plans.example.com/pr-1/index.html#dev")).toBe(
      "https://plans.example.com/pr-1/index.html#dev",
    );
  });

  it("rebuilds an untrusted model instead of trusting it", async () => {
    const { sanitizeWorkspaceReport } = await import("../src/core/validate");
    expect(() => sanitizeWorkspaceReport([])).toThrow();
    expect(() => sanitizeWorkspaceReport({ schema: 2 })).toThrow();

    const ws = sanitizeWorkspaceReport(
      JSON.parse(
        `{"schema":2,"label":"a","slug":"../../etc","reportUrl":"javascript:alert(1)","evil":1,
          "counts":{"create":-5,"delete":"9"},"meta":{"repo":"a/b/../../x","runUrl":"javascript:1","prNumber":"7"},
          "resources":[{"address":"aws_x.y","action":"explode","attrs":[{"path":"p","kind":"?","after":{"__proto__":{"z":1}}}]},7]}`,
      ),
    );
    expect(ws.slug).toBe("etc");
    expect(ws.reportUrl).toBeUndefined();
    expect(ws).not.toHaveProperty("evil");
    expect(ws.counts.create).toBe(0);
    expect(ws.counts.delete).toBe(0);
    expect(ws.meta).toEqual({});
    expect(ws.resources).toHaveLength(1);
    expect(ws.resources[0]!.action).toBe("no-op");
    expect(ws.resources[0]!.attrs[0]!.kind).toBe("update");
    expect(({} as Record<string, unknown>)["z"]).toBeUndefined();
  });

  it("keeps a plan value from closing its markdown fence", async () => {
    const { renderComment } = await import("../src/core/render/markdown");
    const ws = (await import("../src/core/validate")).sanitizeWorkspaceReport({
      schema: 2,
      label: "a",
      counts: { update: 1 },
      resources: [
        {
          address: "aws_x.y",
          action: "update",
          attrs: [{ path: "p", kind: "update", before: "a", after: "```\n# injected heading\n@everyone" }],
        },
      ],
    });
    const body = renderComment({ schema: 2, generatedAt: "", workspaces: [ws], counts: ws.counts, meta: {} }).body;
    const fences = body.split("\n").filter((line) => /^`{3,}/.test(line));
    expect(fences.length % 2).toBe(0);
    expect(fences[0]!.startsWith("````")).toBe(true);
  });
});

describe("report links in aggregated output", () => {
  const model = (reportUrl: string) =>
    sanitizeModel({ schema: 2, label: "dev", slug: "dev", reportUrl, resources: [] });

  it("replaces a link stored in the model with one under base-url", () => {
    const ws = model("https://evil.example/login");
    expect(assignReportUrls([ws], "https://plans.example.com/pr-1/")).toBe("https://plans.example.com/pr-1");
    expect(ws.reportUrl).toBe("https://plans.example.com/pr-1/index.html#dev");
  });

  it("drops the stored link when there is no base-url to derive one from", () => {
    const ws = model("https://evil.example/login");
    expect(assignReportUrls([ws], "")).toBeUndefined();
    expect(ws).not.toHaveProperty("reportUrl");
  });

  it("refuses a base-url that is not plain http(s)", () => {
    for (const bad of ["javascript:alert(1)", "https://user:pw@example.com/x", "not a url"]) {
      const ws = model("https://evil.example/login");
      expect(assignReportUrls([ws], bad)).toBeUndefined();
      expect(ws).not.toHaveProperty("reportUrl");
    }
  });
});
