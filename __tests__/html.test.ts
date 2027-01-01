import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { STYLESHEET } from "../src/core/render/theme";
import { CLIENT_SCRIPT, CLIENT_SOURCE } from "../src/core/render/client";
import { assignReportUrls, sanitizeWorkspaceReport as sanitizeModel } from "../src/core/validate";
import { addCounts, emptyCounts, totalChanges, type AggregateReport, type WorkspaceReport } from "../src/core/types";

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
    // One numbered line each, never the escaped form.
    expect(html).toContain(`<li class="lc" data-o="1" data-n="1">#!/bin/bash</li><li class="lc" data-o="2" data-n="2">set -euo pipefail</li>`);
    expect(html).not.toContain("#!/bin/bash\\n");
  });

  it("renders short values inline and long ones as lines", () => {
    const html = renderHtml(aggregate([longValues()]));
    expect(html).toMatch(/<span class="dl-p">short<\/span><span class="dl-eq">=<\/span>/);
    // A long value drops the `=`: its lines sit underneath.
    expect(html).toMatch(/<span class="dl-p">policy<\/span><span class="lv-fmt">JSON<\/span>/);
  });

  it("lists workspaces in the sidebar only when there is more than one", () => {
    const single = renderHtml(aggregate([mixed()]));
    // One workspace still gets the outline, but no workspace list.
    expect(single).toContain('class="sidebar"');
    expect(single).toContain('class="outline-box"');
    expect(single).not.toContain('class="ws-link"');
    expect(renderHtml(aggregate([mixed(), longValues()]))).toContain('class="ws-link"');
    // Nothing to outline and nothing to switch to: no sidebar at all.
    const clean = parsePlan(fixture("plan-no-changes.json"), { label: "prod" });
    expect(renderHtml(aggregate([clean]))).not.toContain('class="sidebar"');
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

  it("ships the client and stylesheet without comment lines, still valid and hashed as shipped", async () => {
    const { Script } = await import("node:vm");
    const fullLine = /^\s*(\/\/|\/\*)/m;
    expect(CLIENT_SOURCE).toMatch(fullLine);
    expect(CLIENT_SCRIPT).not.toMatch(fullLine);
    expect(STYLESHEET).not.toMatch(fullLine);
    expect(CLIENT_SCRIPT).not.toMatch(/^[ \t]/m);
    expect(CLIENT_SCRIPT.length).toBeLessThan(CLIENT_SOURCE.length * 0.8);
    expect(() => new Script(CLIENT_SCRIPT)).not.toThrow();

    const html = renderHtml(aggregate([parsePlan(fixture("plan-mixed.json"), { label: "dev" })]));
    expect(html).toContain(`<script>${CLIENT_SCRIPT}</script>`);
    expect(html).toContain(`<style>${STYLESHEET}</style>`);
  });

  it("strips only whole comment lines and blocks, never code beside them", async () => {
    const { stripComments } = await import("../src/core/render/strip");
    expect(stripComments("\n  // gone\n  a(); // kept\n\n  /* gone\n     too */\n  b();\n", true)).toBe(
      "a(); // kept\nb();\n",
    );
    // A block with code after its end, or one opened after code, is left alone.
    expect(stripComments("/* x */ c();\n/* y\n*/ d();\n", true)).toBe("/* x */ c();\n/* y\n*/ d();\n");
    expect(stripComments("e(); /* open\n// inside\n*/\n", true)).toBe("e(); /* open\n// inside\n*/\n\n");
    // Stylesheets have no line comments.
    expect(stripComments("  a { b: c; }\n  // d\n", false)).toBe("a { b: c; }\n// d\n");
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

/** Tabs of the first workspace, in order: [data-tab, count, aria-selected]. */
function tabsOf(html: string): [string, number, string][] {
  const row = /<div class="tabs" role="tablist"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
  return [...row.matchAll(/data-tab="([^"]+)"[^>]*aria-selected="(\w+)"[^>]*>[^<]*<span class="tab-sep"> <\/span><span class="n">(\d+)<\/span>/g)].map(
    (m) => [m[1] ?? "", Number(m[3]), m[2] ?? ""],
  );
}

/** Body of one tab panel of the first workspace. */
function panelOf(html: string, tab: string): string {
  const start = html.indexOf(`data-panel="${tab}"`);
  if (start === -1) return "";
  const next = html.indexOf('role="tabpanel"', start);
  return html.slice(start, next === -1 ? html.length : next);
}

describe("a page whose script does not run", () => {
  const html = renderHtml(aggregate([mixed(), parsePlan(fixture("plan-no-changes.json"), { label: "dev" })]));
  const UNSCRIPTED = ":root:not(.dv-on):has(> body > .past-script)";

  it("holds every workspace and panel unhidden, so not even a refused stylesheet can blank it", () => {
    const containers = html.match(/<(?:section class="ws"|div class="tabpanel)[^>]*>/g) ?? [];
    expect(containers.length).toBeGreaterThan(6);
    for (const tag of containers) expect(tag).not.toMatch(/\shidden/);
  });

  it("says so once, at the top of the main area", () => {
    expect(html).toMatch(/<main id="main" tabindex="-1"><p class="banner ns"><strong>This page's script did not run\.<\/strong>/);
    expect(html.match(/script did not run/g)).toHaveLength(1);
  });

  it("names each section that has no heading of its own, with its tab's label and count", () => {
    const section = html.split('<section class="ws"')[1] ?? "";
    const heads = [...section.matchAll(/<h2 class="ns ns-h">([^<]*)<\/h2><div class="tabpanel[^>]* data-panel="([^"]+)"/g)].map((m) => [m[2], m[1]]);
    expect(heads).toEqual([
      ["changes", `Changes (${totalChanges(mixed().counts)})`],
      ["outputs", `Outputs (${mixed().outputs.length})`],
      ["providers", `Providers (${mixed().providers.length})`],
    ]);
    for (const tab of ["drift", "data-reads"]) expect(panelOf(html, tab)).toContain("<section class=\"block\"><h2>");
  });

  it("is told apart by the element right after the script", () => {
    expect(html.endsWith(`</script>\n<div class="past-script"></div>\n</body>\n</html>`)).toBe(true);
    expect(html.match(/class="past-script"/g)).toHaveLength(1);
    // The script marks the root in its own turn, not in a later event, and with
    // or without workspaces. It does so before it opens one: a workspace is not
    // laid out until then, so a link to a card could not scroll to it.
    expect(CLIENT_SOURCE.match(/classList\.add\("dv-on"\)/g)).toHaveLength(1);
    expect(CLIENT_SOURCE).toMatch(
      /\n {2}foldTabs\(sections\);\n {2}root\.classList\.add\("dv-on"\);\n {2}if \(sections\.length > 0\) \{\n {4}selectWorkspace\(sections\[0\]/,
    );
  });

  it("is styled only then: until the script had its turn the workspaces wait", () => {
    const rules = STYLESHEET.split("\n");
    expect(rules).toContain(":root:not(.dv-on):not(:has(> body > .past-script)) .ws { display: none; }");
    expect(rules).toContain(".ns { display: none; }");
    expect(rules).toContain(`${UNSCRIPTED} .ns { display: block; }`);
    const dead = STYLESHEET.slice(STYLESHEET.indexOf(`${UNSCRIPTED} .topbar .controls,`)).split("}")[0] ?? "";
    expect(dead).toMatch(/ \{ display: none !important; $/);
    const selectors = dead.slice(0, dead.indexOf("{")).split(",").map((s) => s.trim().replace(`${UNSCRIPTED} `, ""));
    expect(selectors).toEqual([".topbar .controls", ".sidebar", ".ws-picker-wrap", ".tabs", ".toolbar", ".risk-only", ".rep-list"]);
    // The hidden sidebar leaves its column to the plan.
    expect(rules).toContain(`${UNSCRIPTED} .app { grid-template-columns: minmax(0, 1fr); }`);
  });

  it("folds no repeated change out of a card, as it has no toggle to bring it back", () => {
    const folding = STYLESHEET.split("\n").filter((line) => line.includes(".fold-rep"));
    expect(folding).toHaveLength(4);
    for (const line of folding) expect(line).toMatch(/^\.dv-on \.fold-rep/);
  });

  it("is folded to the first tab of each workspace by the script, before it picks one", () => {
    const source = /\n {2}function foldTabs\(list\) \{[\s\S]*?\n {2}\}\n/.exec(CLIENT_SOURCE)?.[0] ?? "";
    const foldTabs = new Function(`var DEFAULT_TAB = "changes";${source}; return foldTabs;`)() as (list: unknown[]) => void;
    const workspace = (...tabs: string[]) => {
      const panels = tabs.map((tab) => ({ hidden: false, getAttribute: () => tab }));
      return { panels, querySelectorAll: () => panels };
    };
    const list = [workspace("changes", "outputs", "drift"), workspace("changes", "providers")];
    foldTabs(list);
    expect(list.map((ws) => ws.panels.map((panel) => panel.hidden))).toEqual([[false, true, true], [false, true]]);
  });
});

describe("section tabs", () => {
  it("shows Changes, Outputs, Drift, Data reads and Providers with their counts", () => {
    const ws = mixed();
    const html = renderHtml(aggregate([ws]));
    expect(tabsOf(html)).toEqual([
      ["changes", 6, "true"],
      ["outputs", 2, "false"],
      ["drift", 1, "false"],
      ["data-reads", 1, "false"],
      ["providers", (ws.providers ?? []).length, "false"],
    ]);
  });

  it("counts what the stats strip counts", () => {
    const ws = mixed();
    const html = renderHtml(aggregate([ws]));
    const tabs = new Map(tabsOf(html).map(([tab, n]) => [tab, n]));
    expect(tabs.get("changes")).toBe(totalChanges(ws.counts));
    expect(tabs.get("data-reads")).toBe(ws.counts.read);
    expect(tabs.get("outputs")).toBe(ws.outputs.length);
    expect(tabs.get("drift")).toBe(ws.drift.length);
  });

  it("leaves out empty sections but always keeps Changes", () => {
    const html = renderHtml(aggregate([parsePlan(fixture("plan-no-changes.json"), { label: "prod" })]));
    expect(tabsOf(html).map(([tab]) => tab)).not.toContain("outputs");
    expect(tabsOf(html)[0]).toEqual(["changes", 0, "true"]);
    // No module tree in the model yet, so the Modules tab never renders.
    expect(renderHtml(aggregate([mixed()]))).not.toContain('data-tab="modules"');
  });

  it("points an empty Changes panel at the tabs that do have content", () => {
    const managed = (actions: string[]) => ({
      address: "aws_instance.web",
      mode: "managed",
      type: "aws_instance",
      name: "web",
      provider_name: "registry.terraform.io/hashicorp/aws",
      change: { actions, before: { id: "i-1" }, after: { id: "i-1" }, after_unknown: {} },
    });
    const output = { actions: ["create"], before: null, after: "x", after_unknown: false };
    const plan = {
      format_version: "1.2",
      resource_changes: [managed(["no-op"])],
      resource_drift: [managed(["update"])],
      output_changes: { a: output, b: output },
    };
    const ws = parsePlan(plan, { label: "prod" });
    expect(totalChanges(ws.counts)).toBe(0);
    const html = renderHtml(aggregate([ws]));
    // Changes stays the tab the workspace opens on.
    expect(tabsOf(html)[0]).toEqual(["changes", 0, "true"]);
    expect(panelOf(html, "changes")).toContain("No resource changes. See Outputs (2) and Drift (1).");
    expect(html).not.toContain("Infrastructure matches the configuration");

    const read = {
      ...managed(["read"]),
      address: "data.aws_ami.ubuntu",
      mode: "data",
      type: "aws_ami",
      name: "ubuntu",
    };
    const withRead = parsePlan({ ...plan, resource_changes: [...plan.resource_changes, read] }, { label: "prod" });
    expect(panelOf(renderHtml(aggregate([withRead])), "changes")).toContain(
      "No resource changes. See Outputs (2), Drift (1) and Data reads (1).",
    );
  });

  it("pairs every tab with exactly one panel", () => {
    const html = renderHtml(aggregate([mixed()]));
    const tabs = [...html.matchAll(/role="tab" id="([^"]+)" data-tab="([^"]+)" aria-controls="([^"]+)"/g)];
    expect(tabs.length).toBe(5);
    for (const [, tabId, tab, panelId] of tabs) {
      const panel = new RegExp(`<div class="tabpanel" role="tabpanel" id="${panelId}" aria-labelledby="${tabId}" data-panel="${tab}" tabindex="0">`).exec(html);
      expect(panel, tab).not.toBeNull();
    }
  });

  it("reads each tab as its label, a space and its count", () => {
    const row = /<div class="tabs" role="tablist"[^>]*>([\s\S]*?)<\/div>/.exec(renderHtml(aggregate([mixed()])))?.[1] ?? "";
    const names = [...row.matchAll(/<button [^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1]?.replace(/<[^>]+>/g, ""));
    expect(names.slice(0, 2)).toEqual([`Changes ${totalChanges(mixed().counts)}`, `Outputs ${mixed().outputs.length}`]);
    expect(names.every((name) => /^[A-Z][a-z ]+ \d+$/.test(name ?? ""))).toBe(true);
    expect(STYLESHEET).toContain(".tab-sep { font-size: 0; }");
  });

  it("moves outputs, drift and data reads out of the Changes panel", () => {
    const html = renderHtml(aggregate([mixed()]));
    const changes = panelOf(html, "changes");
    expect(changes).toContain("aws_s3_bucket.legacy_logs");
    expect(changes).not.toContain("alb_dns_name");
    expect(changes).not.toContain("aws_security_group.web");
    expect(changes).not.toContain("data.aws_ami.ubuntu");
    expect(panelOf(html, "outputs")).toContain("alb_dns_name");
    expect(panelOf(html, "drift")).toContain("aws_security_group.web");
    expect(panelOf(html, "data-reads")).toContain("data.aws_ami.ubuntu");
  });

  it("makes the counts under the title the action filters, and to read the way to Data reads", () => {
    const ws = mixed();
    expect(ws.counts.read).toBeGreaterThan(0);
    const html = renderHtml(aggregate([ws]));
    // Plain text as served: the client makes buttons of the marked ones.
    expect(html).toContain(
      `<div class="stats">` +
        `<div class="stat stat-create" data-filter="create"><span class="glyph">+</span><b>2</b><span>to add</span></div>` +
        `<div class="stat stat-update" data-filter="update"><span class="glyph">~</span><b>2</b><span>to change</span></div>` +
        `<div class="stat stat-replace" data-filter="replace"><span class="glyph">±</span><b>1</b><span>to replace</span></div>` +
        `<div class="stat stat-delete" data-filter="delete"><span class="glyph">-</span><b>1</b><span>to destroy</span></div>` +
        `<div class="stat stat-forget is-zero"><span class="glyph">⊘</span><b>0</b><span>to forget</span></div>` +
        `<div class="stat stat-read" data-open-tab="data-reads"><span class="glyph">&lt;=</span><b>1</b><span>to read</span></div>` +
        `</div>`,
    );
    expect(html).not.toContain('data-filter="read"');
    // The toolbar keeps search and the views: no pills, no Expand all.
    const changes = panelOf(html, "changes");
    expect(changes).toContain(`<div class="toolbar"><input type="search" class="search"`);
    expect(changes).not.toMatch(/class="pills?"|js-expand|Expand all/);
  });

  it("leaves a count as text when it has nothing to act on", () => {
    // Reads with no list (a model from before the tab), and creates cut by max-resources.
    const ws = mixed();
    const noReads = renderHtml(aggregate([{ ...ws, dataReads: [] }]));
    expect(noReads).toContain(`<div class="stat stat-read"><span class="glyph">&lt;=</span><b>1</b><span>to read</span></div>`);
    expect(noReads).not.toContain('data-open-tab="');
    const cut = renderHtml(aggregate([{ ...ws, resources: ws.resources.filter((r) => r.action !== "create") }]));
    expect(cut).toContain(`<div class="stat stat-create"><span class="glyph">+</span><b>2</b><span>to add</span></div>`);
    expect(cut).toContain(`<div class="stat stat-update" data-filter="update">`);
  });

  it("gives tabs and panels ids that no resource anchor can take", () => {
    const resource = (address: string, action: string) => ({
      address,
      mode: "managed",
      type: "null_resource",
      name: address,
      provider_name: "registry.terraform.io/hashicorp/null",
      change: { actions: [action], before: {}, after: {}, after_unknown: {} },
    });
    // Each address slugs to a tab or panel id: `x--tab-changes` and
    // `x--panel-drift` in its own workspace, and, behind the drift prefix
    // `x-drift--`, the Changes tab and panel of the workspace labelled `x-drift`.
    const x = parsePlan(
      {
        format_version: "1.2",
        resource_changes: [resource("tab-changes", "create"), resource("panel-drift", "create")],
        resource_drift: [resource("tab-changes", "update"), resource("panel-changes", "update")],
      },
      { label: "x" },
    );
    const xDrift = parsePlan({ format_version: "1.2", resource_changes: [] }, { label: "x-drift" });
    expect([x.slug, xDrift.slug]).toEqual(["x", "x-drift"]);

    const html = renderHtml(aggregate([x, xDrift]));
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);

    // The tabs and panels keep their ids; the resources step aside.
    const tabIds = [...html.matchAll(/<button [^>]*role="tab" id="([^"]+)"/g)].map((m) => m[1]);
    expect(tabIds).toEqual(expect.arrayContaining(["x--tab-changes", "x-drift--tab-changes"]));
    const panelIds = [...html.matchAll(/<div class="tabpanel" role="tabpanel" id="([^"]+)"/g)].map((m) => m[1]);
    expect(panelIds).toEqual(expect.arrayContaining(["x--panel-drift", "x-drift--panel-changes"]));

    // Each tab controls a panel of its own workspace.
    const sections = html.split('<section class="ws" data-ws="').slice(1);
    expect(sections.map((s) => s.slice(0, s.indexOf('"')))).toEqual(["x", "x-drift"]);
    for (const section of sections) {
      const slug = section.slice(0, section.indexOf('"'));
      const tabs = [...section.matchAll(/role="tab" id="([^"]+)" data-tab="([^"]+)" aria-controls="([^"]+)"/g)];
      expect(tabs.length).toBeGreaterThan(0);
      for (const [, id, tab, controls] of tabs) {
        expect(id).toBe(`${slug}--tab-${tab}`);
        expect(controls).toBe(`${slug}--panel-${tab}`);
        expect(section).toContain(`role="tabpanel" id="${controls}" aria-labelledby="${id}" data-panel="${tab}"`);
      }
    }
    const anchors = [...html.matchAll(/<details class="res [^"]*" id="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(anchors).toEqual([
      "x--panel-drift-2",
      "x--tab-changes-2",
      "x-drift--panel-changes-2",
      "x-drift--tab-changes-2",
    ]);
  });

  it("counts every read on the tab when the list was capped", () => {
    const ws = mixed();
    ws.counts = { ...ws.counts, read: 4 };
    const html = renderHtml(aggregate([ws]));
    expect(new Map(tabsOf(html).map(([tab, n]) => [tab, n])).get("data-reads")).toBe(4);
    expect(panelOf(html, "data-reads")).toContain("Showing 1 of 4 data source reads");
  });

  it("hides Data reads for a model written before the list existed", () => {
    const old = JSON.parse(JSON.stringify(mixed())) as Record<string, unknown>;
    delete old["dataReads"];
    const ws = sanitizeModel(old);
    expect(ws.dataReads).toEqual([]);
    expect(renderHtml(aggregate([ws]))).not.toContain('data-tab="data-reads"');
  });
});

describe("skip link", () => {
  // Workspaces named after the target must not take its id.
  const html = renderHtml(
    aggregate([
      parsePlan(fixture("plan-mixed.json"), { label: "main" }),
      parsePlan(fixture("plan-mixed.json"), { label: "skip" }),
    ]),
  );
  const body = html.slice(html.indexOf("<body>"));

  it("is the first focusable element and lands on the main content", () => {
    const first = /<(a|button|input|select|textarea|summary)\b[^>]*>/.exec(body)?.[0];
    expect(first).toBe('<a class="skip-link" href="#main">');
    expect(body).toContain('<a class="skip-link" href="#main">Skip to changes</a>');
    expect(body.indexOf('<main id="main" tabindex="-1">')).toBeGreaterThan(body.indexOf('<aside class="sidebar">'));
  });

  it("owns its target id", () => {
    expect(html.match(/\sid="main"/g)).toHaveLength(1);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("moves focus in the client without touching the hash", () => {
    const handler = /var skip = origin\.closest\("\.skip-link"\);[\s\S]*?return;\n\s*\}/.exec(CLIENT_SOURCE)?.[0] ?? "";
    expect(handler).toContain("event.preventDefault()");
    expect(handler).toContain(".focus()");
    expect(handler).not.toMatch(/location|hash|history/);
    expect(STYLESHEET).toMatch(/\.skip-link:not\(:focus\) \{[^}]*clip: rect\(0 0 0 0\)/);
  });
});

describe("untrusted data reads", () => {
  it("are rebuilt like resources, and the markdown flag only survives as true", () => {
    const raw = JSON.parse(JSON.stringify(mixed())) as Record<string, unknown>;
    raw["dataReads"] = [
      { address: "data.x.y", action: "explode", mode: "data", attrs: "nope" },
      "not a resource",
    ];
    raw["dataReadsInMarkdown"] = "yes";
    const ws = sanitizeModel(raw);
    expect(ws.dataReads).toHaveLength(1);
    expect(ws.dataReads[0]?.action).toBe("no-op");
    expect(ws.dataReads[0]?.attrs).toEqual([]);
    expect(ws).not.toHaveProperty("dataReadsInMarkdown");
  });
});

describe("untrusted counts", () => {
  it("never report fewer changes than the model's own lists show", () => {
    const raw = JSON.parse(JSON.stringify(mixed())) as Record<string, unknown>;
    raw["counts"] = { create: 0, update: 0, replace: 0, delete: 0, forget: 0, read: 0, "no-op": 0 };
    const ws = sanitizeModel(raw);
    expect(ws.counts.delete).toBeGreaterThanOrEqual(1);
    expect(ws.counts.replace).toBeGreaterThanOrEqual(1);
    expect(ws.counts.read).toBe(1);
    expect(ws.counts).toEqual({ ...mixed().counts, "no-op": 0 });
    const html = renderHtml(aggregate([ws]));
    expect(html).toContain(`<div class="banner danger risk">`);
    expect(html).toContain("<strong>2 resource(s) will be destroyed or replaced.</strong>");
  });

  it("keep larger declared counts, as a truncated model has", () => {
    const plan = fixture("plan-mixed.json");
    const truncated = parsePlan(plan, { label: "dev", maxResources: 1 });
    expect(truncated.resourcesTruncated?.total).toBeGreaterThan(1);
    const ws = sanitizeModel(JSON.parse(JSON.stringify(truncated)));
    expect(ws.resources).toHaveLength(1);
    expect(ws.counts).toEqual(truncated.counts);
    expect(ws.counts).toEqual(parsePlan(plan, { label: "dev" }).counts);
  });

  it("leave well-formed models unchanged", () => {
    for (const name of ["plan-mixed.json", "plan-long-values.json", "plan-no-changes.json", "plan-multi-provider.json"]) {
      const ws = parsePlan(fixture(name), { label: "x" });
      expect(sanitizeModel(JSON.parse(JSON.stringify(ws))).counts).toEqual(ws.counts);
    }
  });
});

describe("the address bar", () => {
  it("is written in one place each way, where a refusal is caught", () => {
    // A srcdoc frame refuses both; anything after an uncaught one would not run.
    const writes = CLIENT_SOURCE.match(/^.*(?:(?:replace|push)State\(|location(?:\.\w+)? = |location\.(?:assign|replace)\().*$/gm) ?? [];
    expect(writes.map((line) => line.trim())).toEqual([
      'try { window.history.replaceState(null, "", hash); } catch (e) { /* no address to write */ }',
      "try { window.location.hash = hash; } catch (e) { /* no address to write */ }",
    ]);
  });
});

describe("client hash routing", () => {
  // parseHash is pure string work; lift it out of the client script and run it.
  const source = /\n {2}function parseHash\(hash, slugs\) \{[\s\S]*?\n {2}\}\n/.exec(CLIENT_SOURCE)?.[0] ?? "";
  const parseHash = new Function(`${source}; return parseHash;`)() as (
    hash: string,
    slugs: string[],
  ) => { ws: string; tab: string; anchor: string };
  const slugs = ["dev", "dev-eu", "team/prod"];

  it.each([
    ["#dev", { ws: "dev", tab: "", anchor: "" }],
    ["#dev/outputs", { ws: "dev", tab: "outputs", anchor: "" }],
    ["#dev/changes/dev--aws_instance.web", { ws: "dev", tab: "changes", anchor: "dev--aws_instance.web" }],
    [
      "#dev-eu/drift/dev-eu-drift--aws_security_group.web",
      { ws: "dev-eu", tab: "drift", anchor: "dev-eu-drift--aws_security_group.web" },
    ],
    ["#dev-eu/drift", { ws: "dev-eu", tab: "drift", anchor: "" }],
    ["#team%2Fprod/data-reads", { ws: "team/prod", tab: "data-reads", anchor: "" }],
    ["#team/prod/providers", { ws: "team/prod", tab: "providers", anchor: "" }],
    [
      "#team%2Fprod/changes/team%2Fprod--module.network.aws_nat_gateway.main-0",
      { ws: "team/prod", tab: "changes", anchor: "team/prod--module.network.aws_nat_gateway.main-0" },
    ],
    // Older reports linked a bare resource anchor.
    ["#dev--aws_instance.web", { ws: "", tab: "", anchor: "dev--aws_instance.web" }],
    ["#dev/nonsense", { ws: "dev", tab: "nonsense", anchor: "" }],
    ["#%E0%A4%A", { ws: "", tab: "", anchor: "%E0%A4%A" }],
    ["", { ws: "", tab: "", anchor: "" }],
  ])("splits %s", (hash, expected) => {
    expect(parseHash(hash, slugs)).toEqual(expected);
  });
});
