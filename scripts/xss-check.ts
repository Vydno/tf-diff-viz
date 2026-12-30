/**
 * Render a report from a plan in which every free-text field is hostile, and
 * fail if anything in the result could run script, load something, or restyle
 * the page.
 *
 * The plan goes through the real pipeline: `parsePlan` for the report action
 * and CLI, and `sanitizeWorkspaceReport` for a model read back from an
 * artifact by the aggregate action. The browser bundle then draws the same
 * plan, and its page has to pass the same checks and be the CLI's. Run with
 * `npm run xss-check`, after `npm run build`: the CLI is the one in bin/.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type * as Browser from "../src/browser/main";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { CLIENT_SCRIPT, CLIENT_SCRIPT_MODULES } from "../src/core/render/client";
import { MODULES_STYLESHEET, STYLESHEET, UNMASKED_STYLESHEET } from "../src/core/render/theme";
import { sanitizeWorkspaceReport } from "../src/core/validate";
import { parseManifest } from "../src/core/modules";
import { addCounts, emptyCounts, type AggregateReport, type ReportMeta, type WorkspaceReport } from "../src/core/types";

/** Each one breaks out of a different context: text, attribute, raw text element, URL, template. */
const BREAKERS = [
  `<script>alert(1)</script>`,
  `"><img src=x onerror=alert(2)>`,
  `'><svg onload=alert(3)>`,
  `" style="color:red" onmouseover="alert(4)`,
  `</style><script>alert(5)</script>`,
  `</script><script>alert(6)</script>`,
  `</title></textarea><iframe src="javascript:alert(7)"></iframe>`,
  `<a href="javascript:alert(8)">x</a>`,
  `<!-- ]]> -->`,
  "`${alert(9)}`",
];

const surfaces = new Set<string>();

/** Every breaker at once, tagged with the surface it was planted in. */
function hostile(surface: string): string {
  surfaces.add(surface);
  return `XSS[${surface}]${BREAKERS.join("")}`;
}

/**
 * A payload short enough to reach places with a length budget: provider
 * settings over 200 characters are summarised, and only values up to 60 go
 * into the search index.
 */
function short(surface: string): string {
  surfaces.add(surface);
  return `XSS[${surface}]"><svg/onload=alert(1)>`;
}

/**
 * What a model claims as a drifted resource's outcome. The rebuild decides the
 * outcome again from the model's own lists, so this must never reach the page.
 */
const CLAIMED_OUTCOME = `XSS-OUTCOME${BREAKERS.join("")}`;

/**
 * Surfaces that are not expected to show up verbatim: a slug read back from a
 * model is reduced to an id-safe alphabet (one passed straight to `parsePlan`
 * is used as given, so it must reach the page escaped), the sha is cut to 7
 * characters, a deposed key is shown as a flag only, and the rest are kept in
 * the model but never rendered in HTML.
 */
const NOT_RENDERED_VERBATIM = new Set([
  "model.slug",
  "format_version",
  "timestamp",
  "resource.name",
  "resource.index",
  "resource.deposed",
  "provider.key",
  "meta.sha",
  "meta.ref",
  "meta.actor",
  "meta.runUrl",
  "model.reportUrl",
]);

/**
 * What must never leave the Modules reader: terraform's directory on the
 * runner (`Dir`), and what a model claims about a row that the rebuild works
 * out again (status, bump, source form) or refuses (a key that is not a
 * module call name). Checked below never to reach a page or a written model.
 */
const NEVER_SHOWN = `XSS-NEVER${BREAKERS.join("")}`;

const unchanged = { after_unknown: {}, before_sensitive: {}, after_sensitive: {}, replace_paths: [] };

function plan(): unknown {
  return {
    format_version: hostile("format_version"),
    terraform_version: hostile("terraform_version"),
    timestamp: hostile("timestamp"),
    resource_changes: [
      {
        address: hostile("resource.address"),
        module_address: hostile("resource.module"),
        previous_address: hostile("resource.previous_address"),
        mode: "managed",
        type: hostile("resource.type"),
        name: hostile("resource.name"),
        provider_name: `registry.terraform.io/acme/${hostile("resource.provider")}`,
        action_reason: hostile("resource.action-reason"),
        change: {
          actions: ["update"],
          before: {
            [hostile("attr.path")]: "old",
            plain: short("attr.before-short"),
            nested: { [hostile("attr.nested-path")]: [hostile("attr.list-value")] },
            policy: JSON.stringify({ [hostile("attr.json-key")]: hostile("attr.json-value") }),
            script: `#!/bin/sh\necho ${hostile("attr.multiline-value")}\n`,
            // Long values drawn as a line diff: lines on both sides, the path
            // in the buttons' labels and the diff's name, a block heading
            // and the sub-heading of a key under it.
            [hostile("attr.long-path")]: `one\n${hostile("attr.diff-removed")}\nthree\n`,
            [hostile("attr.block-name")]: { a: "1", [hostile("attr.block-key")]: { b: "1", c: "1" } },
            // A line inside a folded run, which ships as one text.
            folded: ["zero", ...Array.from({ length: 30 }, (_, i) => (i === 15 ? hostile("attr.fold-line") : `line ${i}`))].join("\n"),
            [hostile("attr.unchanged-name")]: "same",
          },
          after: {
            [hostile("attr.path")]: hostile("attr.after-value"),
            plain: short("attr.after-short"),
            nested: { [hostile("attr.nested-path")]: [] },
            policy: JSON.stringify({ [hostile("attr.json-key")]: "changed" }),
            script: "#!/bin/sh\n",
            [hostile("attr.long-path")]: `one\n${hostile("attr.diff-added")}\nthree\n`,
            [hostile("attr.block-name")]: { a: "2", [hostile("attr.block-key")]: { b: "2", c: "2" } },
            folded: ["one", ...Array.from({ length: 30 }, (_, i) => (i === 15 ? hostile("attr.fold-line") : `line ${i}`))].join("\n"),
            [hostile("attr.unchanged-name")]: "same",
          },
          ...unchanged,
        },
      },
      {
        address: "aws_instance.replaced",
        mode: "managed",
        type: "aws_instance",
        name: "replaced",
        index: hostile("resource.index"),
        deposed: hostile("resource.deposed"),
        provider_name: "registry.terraform.io/hashicorp/aws",
        // A reason code terraform does not document: shown as sent.
        action_reason: hostile("resource.replace-reason"),
        change: {
          actions: ["delete", "create"],
          before: { [hostile("attr.replace-path")]: "a" },
          after: { [hostile("attr.replace-path")]: "b" },
          after_unknown: {},
          before_sensitive: {},
          after_sensitive: {},
          replace_paths: [[hostile("attr.replace-path")]],
          importing: { id: hostile("resource.import_id") },
        },
      },
      // One change made the same way on enough resources to be listed under
      // Repeated changes: its path and values reach that card, the fold note
      // and the List button's label, not only the resource cards.
      ...Array.from({ length: 5 }, (_, i) => ({
        address: `aws_s3_bucket.repeated_${i}`,
        mode: "managed",
        type: "aws_s3_bucket",
        name: `repeated_${i}`,
        provider_name: "registry.terraform.io/hashicorp/aws",
        change: {
          actions: ["update"],
          before: { [hostile("repeated.path")]: hostile("repeated.before") },
          after: { [hostile("repeated.path")]: hostile("repeated.after") },
          ...unchanged,
        },
      })),
      {
        // A destroy is linked from the risk banner and marked in the outline.
        address: hostile("destroy.address"),
        module_address: hostile("destroy.module"),
        mode: "managed",
        type: hostile("destroy.type"),
        name: "doomed",
        provider_name: "registry.terraform.io/hashicorp/aws",
        change: { actions: ["delete"], before: { id: "x" }, after: null, ...unchanged },
      },
      {
        address: hostile("data-read.address"),
        module_address: hostile("data-read.module"),
        mode: "data",
        type: hostile("data-read.type"),
        name: "lookup",
        provider_name: "registry.terraform.io/hashicorp/aws",
        action_reason: hostile("data-read.action-reason"),
        change: {
          actions: ["read"],
          before: null,
          after: { [hostile("data-read.attr-path")]: hostile("data-read.attr-value") },
          ...unchanged,
        },
      },
      {
        // The planned change at the drifted address: the drift row names the
        // attribute it touches and links here, with the address in the link text.
        address: hostile("drift.address"),
        mode: "managed",
        type: hostile("drift.type"),
        name: "drifted",
        provider_name: "registry.terraform.io/hashicorp/aws",
        change: {
          actions: ["update"],
          before: { [hostile("drift.attr-path")]: hostile("drift.after-value") },
          after: { [hostile("drift.attr-path")]: hostile("drift.planned-value") },
          ...unchanged,
        },
      },
    ],
    resource_drift: [
      {
        address: hostile("drift.address"),
        mode: "managed",
        type: hostile("drift.type"),
        name: "drifted",
        provider_name: "registry.terraform.io/hashicorp/aws",
        change: {
          actions: ["update"],
          before: { [hostile("drift.attr-path")]: hostile("drift.before-value") },
          after: { [hostile("drift.attr-path")]: hostile("drift.after-value") },
          ...unchanged,
        },
      },
    ],
    output_changes: {
      [hostile("output.name")]: {
        actions: ["create"],
        before: null,
        after: { [hostile("output.key")]: "x" },
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
      // Values are cut at 400 characters, so this one gets short payloads.
      settings: {
        actions: ["create"],
        before: null,
        after: { list: [short("output.list-item")], nested: { key: short("output.value") } },
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
      endpoint: {
        actions: ["update"],
        before: hostile("output.before"),
        after: short("output.after"),
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
      // The Outputs tab's Structure view: one key changed, one added, one
      // removed and one left alone, each name and value hostile.
      map_keys: {
        actions: ["update"],
        before: {
          [short("output.map-changed-key")]: short("output.map-before"),
          [short("output.map-removed-key")]: "gone",
          [short("output.map-same-key")]: "same",
        },
        after: {
          [short("output.map-changed-key")]: short("output.map-after"),
          [short("output.map-added-key")]: short("output.map-added"),
          [short("output.map-same-key")]: "same",
        },
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
      // Short enough on both sides for the table's summary to quote them.
      summary: {
        actions: ["update"],
        before: short("o.sum-b"),
        after: short("o.sum-a"),
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
      // Listed with All, by name, type and size only.
      [hostile("output.unchanged-name")]: {
        actions: ["no-op"],
        before: "x",
        after: "x",
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: false,
      },
    },
    planned_values: {
      outputs: {
        // A terraform type whose attribute name has to be quoted.
        map_keys: { sensitive: false, value: {}, type: ["object", { [short("output.type-attr")]: "string" }] },
      },
    },
    configuration: {
      root_module: {
        module_calls: {
          hostile: {
            source: hostile("module.call-source"),
            version_constraint: hostile("module.call-constraint"),
            module: {},
          },
          consul: { source: "hashicorp/consul/aws", version_constraint: short("module.call-registry-constraint"), module: {} },
        },
      },
      provider_config: {
        [hostile("provider.key")]: {
          name: hostile("provider.name"),
          alias: hostile("provider.alias"),
          full_name: hostile("provider.full_name"),
          version_constraint: hostile("provider.version_constraint"),
          module_address: hostile("provider.module"),
          expressions: {
            [hostile("provider.setting-name")]: { constant_value: short("provider.setting-value") },
            region: { references: [hostile("provider.reference")] },
          },
        },
      },
    },
  };
}

/**
 * A `modules.json` and a base one whose free text is hostile. A key that is
 * not module call names, or a `test.` key no configuration call matches, is
 * left out and only counted, so its payload must never be shown; a version is
 * at most 256 characters, so it gets the short one. The registry module has a
 * major version change, so the banner and its registry link are drawn too.
 */
function modulesFiles(): { modules: string; baseModules: string } {
  const file = (entries: object[]) => JSON.stringify({ Modules: entries });
  return {
    modules: file([
      { Key: "", Source: "", Dir: "." },
      // The call's source is the one shown, so this Source is only compared with the base's.
      { Key: "hostile", Source: "./hostile", Version: short("module.version"), Dir: NEVER_SHOWN },
      { Key: "consul", Source: "registry.terraform.io/hashicorp/consul/aws", Version: "2.0.0", Dir: NEVER_SHOWN },
      { Key: "git", Source: `git::https://example.com/x.git?ref=${short("module.ref")}`, Dir: ".terraform/modules/git" },
      { Key: "unlisted", Source: hostile("module.unlisted-source"), Dir: ".terraform/modules/unlisted" },
      // Left out, only counted: a `terraform test` run's entry, and a key that is no call names.
      { Key: `test.${NEVER_SHOWN}`, Source: NEVER_SHOWN, Version: "1.0.0", Dir: NEVER_SHOWN },
      { Key: NEVER_SHOWN, Source: NEVER_SHOWN, Dir: NEVER_SHOWN },
    ]),
    baseModules: file([
      { Key: "hostile", Source: hostile("module.base-source"), Version: short("module.base-version") },
      { Key: "consul", Source: "registry.terraform.io/hashicorp/consul/aws", Version: "1.0.0" },
      { Key: "git", Source: `git::https://example.com/x.git?ref=${short("module.base-ref")}` },
      { Key: "gone", Source: hostile("module.removed-source"), Version: short("module.removed-version") },
      // Left out without a count.
      { Key: `test.${NEVER_SHOWN}`, Source: NEVER_SHOWN },
      { Key: `${NEVER_SHOWN}.x`, Source: NEVER_SHOWN },
    ]),
  };
}

function meta(prefix: string): ReportMeta {
  return {
    repo: hostile(`${prefix}.repo`),
    sha: hostile(`${prefix}.sha`),
    ref: hostile(`${prefix}.ref`),
    prNumber: 482,
    runId: "1",
    runUrl: "javascript:alert(document.domain)",
    actor: hostile(`${prefix}.actor`),
  };
}

function buildReport(): { report: AggregateReport; title: string; version: string } {
  // The report action and the CLI: the parsed plan is rendered as is.
  const files = modulesFiles();
  const direct = parsePlan(plan(), {
    label: hostile("label"),
    slug: hostile("slug"),
    directory: hostile("directory"),
    workspace: hostile("workspace"),
    meta: meta("meta"),
    includeDataSources: true,
    modules: { manifest: parseManifest(files.modules, "modules.json"), base: parseManifest(files.baseModules, "modules.json") },
  });

  // The aggregate action: a model read back from an artifact the pull request
  // wrote, with fields the report action would never have produced.
  const model = JSON.parse(JSON.stringify(direct)) as Record<string, unknown>;
  model["label"] = hostile("model.label");
  model["slug"] = hostile("model.slug");
  model["reportUrl"] = `javascript:alert(${JSON.stringify(hostile("model.reportUrl"))})`;
  // A model carries the output type as free text, never parsed again.
  const outputs = model["outputs"] as Record<string, unknown>[];
  outputs[0]!["type"] = short("model.output.type");
  outputs[0]!["priorType"] = short("model.output.prior-type");
  model["unchangedOutputs"] = {
    total: 1,
    outputs: [{ name: hostile("model.unchanged-name"), sensitive: false, kind: "string", size: 3, type: short("model.unchanged-type") }],
  };
  (model["drift"] as Record<string, unknown>[])[0]!["outcome"] = CLAIMED_OUTCOME;
  // A model's Modules rows: every string is free text, and derived values
  // (status, bump, form, counts) are worked out again, never taken as given.
  const modules = model["modules"] as { rows: Record<string, unknown>[]; oddEntries?: unknown };
  // A count of entries left out that is not a count: read as none.
  modules.oddEntries = NEVER_SHOWN;
  modules.rows.push(
    { key: NEVER_SHOWN, installed: { source: NEVER_SHOWN } },
    {
      key: "fromModel",
      installed: { source: "./from-model", version: short("model.module-version") },
      call: { source: hostile("model.module-call-source"), constraint: hostile("model.module-constraint") },
      base: { source: hostile("model.module-base-source"), version: short("model.module-base-version") },
      status: NEVER_SHOWN,
      bump: NEVER_SHOWN,
      form: NEVER_SHOWN,
      changing: { create: NEVER_SHOWN, update: 1e9 },
      Dir: NEVER_SHOWN,
    },
    { key: "fromModelOnly", installed: { source: hostile("model.module-source"), version: short("model.module-only-version") } },
  );
  const aggregated = sanitizeWorkspaceReport(model);

  const workspaces = [direct, aggregated];
  return {
    report: {
      schema: direct.schema,
      generatedAt: hostile("generatedAt"),
      workspaces,
      counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
      meta: meta("meta"),
    },
    title: hostile("title"),
    version: hostile("version"),
  };
}

/* ------------------------------------------------------------------ *
 * checks
 * ------------------------------------------------------------------ */

/** Every element the renderer emits. Anything else came out of a plan value. */
const ALLOWED_TAGS = new Set([
  "html", "head", "meta", "title", "link", "style", "body", "header", "div", "span", "a", "select",
  "option", "button", "main", "aside", "nav", "h1", "h2", "h3", "section", "details", "summary",
  "p", "code", "strong", "b", "pre", "input", "label", "footer", "script", "ul", "li", "progress",
  // The Outputs table.
  "table", "caption", "thead", "tbody", "tr", "th", "td",
]);

/** The only `<input>` types the template writes. */
const INPUT_TYPES = new Set(["checkbox", "search"]);

/** Elements whose content is raw text: a second one means a plan value opened it. */
const SINGLE_TAGS = ["title", "style", "script"];

const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/y;
const ATTR = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function sha256(text: string): string {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}

function between(html: string, open: string, close: string): { body: string; start: number; end: number } | undefined {
  const start = html.indexOf(open);
  if (start === -1) return undefined;
  const end = html.indexOf(close, start + open.length);
  if (end === -1) return undefined;
  return { body: html.slice(start + open.length, end), start: start + open.length, end };
}

function check(html: string): { failures: string[]; tags: number; attributes: number } {
  const failures: string[] = [];

  // 1. The policy names exactly the stylesheet and script that are shipped.
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1]?.replace(/&#39;/g, "'");
  const style = between(html, "<style>", "</style>");
  const script = between(html, "<script>", "</script>");
  if (!csp) failures.push("no Content-Security-Policy meta tag");
  // A report with a Modules tab adds that tab's rules and script, and only then;
  // one drawn with sensitive values shown adds the rules for its marks, and only then.
  const modules = html.includes('data-tab="modules"');
  const unmasked = /^<!doctype html>\n?<html [^>]*\bdata-sensitive="unmasked"/.test(html);
  const stylesheet = (modules ? STYLESHEET + MODULES_STYLESHEET : STYLESHEET) + (unmasked ? UNMASKED_STYLESHEET : "");
  const sheetName = (modules ? "STYLESHEET + MODULES_STYLESHEET" : "STYLESHEET") + (unmasked ? " + UNMASKED_STYLESHEET" : "");
  const clientScript = modules ? CLIENT_SCRIPT_MODULES : CLIENT_SCRIPT;
  if (!style || style.body !== stylesheet) failures.push(`the <style> element does not hold exactly ${sheetName}`);
  if (!script || script.body !== clientScript) failures.push(`the <script> element does not hold exactly ${modules ? "CLIENT_SCRIPT_MODULES" : "CLIENT_SCRIPT"}`);
  if (csp && style && !csp.includes(`style-src ${sha256(style.body)}`)) failures.push("style-src hash does not match the <style> element");
  if (csp && script && !csp.includes(`script-src ${sha256(script.body)}`)) failures.push("script-src hash does not match the <script> element");
  if (csp && /unsafe-|\*/.test(csp)) failures.push(`the policy allows too much: ${csp}`);
  if (!style || !script) return { failures, tags: 0, attributes: 0 };

  // The trusted bodies legitimately contain "<" and ">"; blank them out so that
  // every "<" left in the document has to start an element we emit.
  const markup =
    style.start < script.start
      ? html.slice(0, style.start) + html.slice(style.end, script.start) + html.slice(script.end)
      : html.slice(0, script.start) + html.slice(script.end, style.start) + html.slice(style.end);

  if (!markup.startsWith("<!doctype html>")) failures.push("document does not start with <!doctype html>");
  const counts = new Map<string, number>();
  let tags = 0;
  let attributes = 0;

  for (let at = markup.indexOf("<", 1); at !== -1; at = markup.indexOf("<", at + 1)) {
    TAG.lastIndex = at;
    const match = TAG.exec(markup);
    if (!match) {
      failures.push(`stray "<" that does not open an element: ${JSON.stringify(markup.slice(at, at + 60))}`);
      continue;
    }
    tags++;
    const [, closing, rawName, rawAttrs] = match;
    const name = rawName!.toLowerCase();
    if (!ALLOWED_TAGS.has(name)) failures.push(`unexpected <${closing}${name}> element: ${JSON.stringify(match[0].slice(0, 80))}`);
    if (!closing) counts.set(name, (counts.get(name) ?? 0) + 1);
    if (name === "input" && !closing) {
      const type = /\stype="([^"]*)"/.exec(rawAttrs ?? "")?.[1];
      if (type === undefined || !INPUT_TYPES.has(type)) failures.push(`<input> of type ${JSON.stringify(type ?? "text")}: ${JSON.stringify(match[0].slice(0, 80))}`);
    }

    for (const attr of (rawAttrs ?? "").matchAll(ATTR)) {
      attributes++;
      const attrName = attr[1]!.toLowerCase();
      const value = attr[2] ?? attr[3] ?? attr[4];
      const where = `<${name} ${attrName}>`;
      if (attr[2] === undefined && value !== undefined) failures.push(`${where} value is not double quoted`);
      if (attrName === "style") failures.push(`inline style attribute on ${where}: blocked by the CSP and a sign of injection`);
      if (attrName.startsWith("on")) failures.push(`inline event handler ${where}`);
      if (["src", "srcdoc", "srcset", "formaction", "action", "background", "poster", "xlink:href"].includes(attrName)) {
        failures.push(`loading attribute ${where}`);
      }
      if (value !== undefined && /[<>]/.test(value)) failures.push(`${where} value holds a raw < or >`);
      if (attrName === "href" && value !== undefined) {
        // A same-page fragment cannot navigate away or run script; still, it
        // must be fully percent-encoded, as `encodeURIComponent` leaves it
        // (its one quote then escaped by `escapeHtml`).
        const ok =
          /^https?:\/\//.test(value) ||
          (name === "link" && value.startsWith("data:image/svg+xml,")) ||
          (name === "a" && /^#(?:[A-Za-z0-9\-_.!~*()%/]|&#39;)*$/.test(value));
        if (!ok) failures.push(`${where} points somewhere unsafe: ${JSON.stringify(value.slice(0, 80))}`);
      }
    }
  }

  for (const name of SINGLE_TAGS) {
    if (counts.get(name) !== 1) failures.push(`expected exactly one <${name}>, found ${counts.get(name) ?? 0}`);
  }

  return { failures, tags, attributes };
}

/**
 * A second page, whose outputs run past the page's budget for them: the
 * smallest, drawn last, keeps its row and says it has no detail.
 */
function budgetReport(): AggregateReport {
  const side = (c: string) =>
    Object.fromEntries(
      Array.from({ length: 100 }, (_, k) => [`k${k}`, Object.fromEntries(Array.from({ length: 5 }, (_, f) => [`f${f}`, `${c.repeat(80)}${k}${f}`]))]),
    );
  const change = (before: unknown, after: unknown) => ({ actions: ["update"], before, after, after_unknown: false, before_sensitive: false, after_sensitive: false });
  const outputs: Record<string, unknown> = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`big${i}`, change(side("a"), side("b"))]));
  outputs[hostile("output.no-detail-name")] = change(short("o.nd-b"), short("o.nd-a"));
  const ws = parsePlan({ format_version: "1.2", terraform_version: "1.9.8", resource_changes: [], output_changes: outputs }, { label: "budget" });
  return { schema: ws.schema, generatedAt: "2026-01-01T00:00:00Z", workspaces: [ws], counts: ws.counts, meta: {} };
}

/**
 * A third page, drawn with `showSensitive`: hostile values sit where terraform
 * marked them sensitive, in a resource, a nested map and list, a replaced
 * attribute, drift, and outputs of every shape, short and too long for a row,
 * so they are rendered as values rather than as the placeholder. Alongside it, the two models that may leave the runner: the
 * same plan parsed masked, which is what the report action writes, and the
 * unmasked one read back as a file, which the rebuild must strip.
 */
function sensitiveReport(): { report: AggregateReport; masked: WorkspaceReport; rebuilt: unknown } {
  const resource = (name: string, actions: string[], change: Record<string, unknown>) => ({
    address: `aws_db_instance.${name}`,
    mode: "managed",
    type: "aws_db_instance",
    name,
    provider_name: "registry.terraform.io/hashicorp/aws",
    change: { actions, after_unknown: {}, replace_paths: [], ...change },
  });
  const plan = {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: [
      resource("update", ["update"], {
        before: { password: short("sens.before"), tags: { k: "old" }, list: ["old"] },
        after: { password: short("sens.after"), tags: { k: hostile("sens.map") }, list: [hostile("sens.list")] },
        before_sensitive: { password: true, tags: { k: true }, list: [true] },
        after_sensitive: { password: true, tags: { k: true }, list: [true] },
      }),
      resource("create", ["create"], {
        before: null,
        after: { password: hostile("sens.create") },
        before_sensitive: false,
        after_sensitive: { password: true },
      }),
      resource("replace", ["delete", "create"], {
        before: { key: hostile("sens.replace-old") },
        after: { key: short("sens.replace-new") },
        before_sensitive: { key: true },
        after_sensitive: { key: true },
        replace_paths: [["key"]],
      }),
      // A whole object marked at once, holding a value long enough to be a block.
      resource("block", ["update"], {
        before: { config: { script: "echo old" } },
        after: { config: { script: `${hostile("sens.block")}\n${"line\n".repeat(4)}` } },
        before_sensitive: { config: true },
        after_sensitive: { config: true },
      }),
      // Drawn as long values: a line diff of text and one of JSON, and a value
      // of one line, too long for a row, whose sides differ at the end.
      resource("long", ["update"], {
        before: {
          pem: `begin\n${hostile("sens.line-removed")}\nend`,
          json: JSON.stringify({ [short("sens.json-key")]: hostile("sens.json-before"), pad: "x".repeat(200) }),
          line: `${"x".repeat(900)}${hostile("sens.long-before")}`,
        },
        after: {
          pem: `begin\n${hostile("sens.line-added")}\nend\n${Array.from({ length: 30 }, (_, i) => (i === 29 ? hostile("sens.line-last") : "same")).join("\n")}`,
          json: JSON.stringify({ [short("sens.json-key")]: hostile("sens.json-after"), pad: "x".repeat(200) }),
          line: `${"x".repeat(900)}${hostile("sens.long-after")}`,
        },
        before_sensitive: { pem: true, json: true, line: true },
        after_sensitive: { pem: true, json: true, line: true },
      }),
    ],
    resource_drift: [
      resource("update", ["update"], {
        before: { password: hostile("sens.drift-before"), tags: { k: short("sens.drift-map-before") }, key: `a\n${hostile("sens.drift-line-before")}` },
        after: { password: hostile("sens.drift-after"), tags: { k: short("sens.drift-map-after") }, key: `a\n${hostile("sens.drift-line-after")}` },
        before_sensitive: { password: true, tags: { k: true }, key: true },
        after_sensitive: { password: true, tags: { k: true }, key: true },
      }),
    ],
    output_changes: {
      object: {
        actions: ["update"],
        before: { [short("sens.output-key")]: hostile("sens.output-key-before"), text: `a\n${hostile("sens.output-line-before")}` },
        after: { [short("sens.output-key")]: hostile("sens.output-key-after"), text: `a\n${hostile("sens.output-line-after")}` },
        after_unknown: false,
        before_sensitive: { text: true },
        after_sensitive: { text: true },
      },
      list: {
        actions: ["create"],
        before: null,
        after: [hostile("sens.output-item"), `${"x".repeat(900)}${hostile("sens.output-long")}`],
        after_unknown: false,
        before_sensitive: false,
        after_sensitive: true,
      },
      // Quoted in the table's summary.
      quoted: { actions: ["update"], before: short("s.sum-b"), after: short("s.sum-a"), after_unknown: false, before_sensitive: true, after_sensitive: true },
      secret: {
        actions: ["update"],
        before: short("sens.output-before"),
        after: hostile("sens.output-after"),
        after_unknown: false,
        before_sensitive: true,
        after_sensitive: true,
      },
    },
  };
  const ws = parsePlan(plan, { label: "unmasked", showSensitive: true });
  return {
    report: { schema: ws.schema, generatedAt: "2026-01-01T00:00:00Z", workspaces: [ws], counts: ws.counts, meta: {} },
    masked: parsePlan(plan, { label: "unmasked" }),
    rebuilt: sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws))),
  };
}

/* ------------------------------------------------------------------ *
 * main
 * ------------------------------------------------------------------ */

const { report, title, version } = buildReport();
const html = renderHtml(report, { title, version });
const { failures, tags, attributes } = check(html);
const budgetHtml = renderHtml(budgetReport(), { title, version });
const budgetChecked = check(budgetHtml);
failures.push(...budgetChecked.failures.map((f) => `budget page: ${f}`));
const sensitive = sensitiveReport();
const sensitiveHtml = renderHtml(sensitive.report, { title, version });
const sensitiveChecked = check(sensitiveHtml);
failures.push(...sensitiveChecked.failures.map((f) => `unmasked page: ${f}`));
if (!sensitiveHtml.includes('data-sensitive="unmasked"')) failures.push("the unmasked page does not say it is unmasked");
if (html.includes("data-sensitive") || budgetHtml.includes("data-sensitive")) failures.push("a masked page says it is unmasked");
// Each surface where it is drawn, not just on the page.
const inSensitive = (s: string, needle: string, times = 1) => {
  if (sensitiveHtml.split(needle).length - 1 < times) failures.push(`surface "${s}" never reached ${JSON.stringify(needle.slice(0, 60))} on the unmasked page`);
};
inSensitive("sens.line-removed", `<li class="ld" data-o="2">XSS[sens.line-removed]`);
inSensitive("sens.line-added", `<li class="la" data-n="2">XSS[sens.line-added]`);
inSensitive("sens.json-key", `<pre class="lv-orig">\n{&quot;XSS[sens.json-key]`);
inSensitive("sens.long-before", `${"x".repeat(900)}XSS[sens.long-before]`);
inSensitive("sens.long-after", `${"x".repeat(900)}XSS[sens.long-after]`);
inSensitive("sens.output-key", `<span class="dl-p">[&quot;XSS[sens.output-key]`);
inSensitive("s.sum-b", `<td class="or-sum">&quot;XSS[s.sum-b]`);
const sensitiveDrift = /<div class="tabpanel" role="tabpanel" id="[^"]*--panel-drift"[\s\S]*?(?=<div class="tabpanel"|<\/section><section class="ws"|<details class="keys)/.exec(sensitiveHtml)?.[0] ?? "";
for (const s of [...surfaces].filter((x) => x.startsWith("sens.drift-"))) {
  if (!sensitiveDrift.includes(`XSS[${s}]`)) failures.push(`surface "${s}" never reached the Drift tab of the unmasked page`);
}
// Every value on this page is sensitive: none may be offered to the clipboard,
// every row is marked, and the review ids are those of the masked page.
if (sensitiveHtml.replace(CLIENT_SCRIPT, "").replace(STYLESHEET, "").includes("js-lv-copy")) failures.push("the unmasked page has a Copy button on a sensitive value");
const reviewIds = (page: string) => [...page.matchAll(/ data-rv(?:-key)?="[^"]*"/g)].map((m) => m[0]).join();
const maskedPage = renderHtml({ ...sensitive.report, workspaces: [sensitive.masked] }, { title, version });
if (reviewIds(sensitiveHtml) !== reviewIds(maskedPage)) failures.push("the review ids of the unmasked page are not those of the masked one");
// A model is what travels by artifact: neither may carry the values the page shows.
const maskedModel = JSON.stringify(sensitive.masked);
const rebuiltModel = JSON.stringify(sensitive.rebuilt);
if (rebuiltModel.includes('"unmasked":')) failures.push("a model rebuilt from an unmasked one still says it is unmasked");
for (const s of [...surfaces].filter((s) => s.startsWith("sens.") || s.startsWith("s.sum-"))) {
  if (maskedModel.includes(`XSS[${s}]`)) failures.push(`surface "${s}" is in the masked model of the unmasked page`);
  if (rebuiltModel.includes(`XSS[${s}]`)) failures.push(`surface "${s}" survives the rebuild of an unmasked model`);
}
const pages = [html, budgetHtml, sensitiveHtml];

// A check that never saw the payload proves nothing: every surface that is
// rendered at all must have reached the page, escaped.
const missing = [...surfaces].filter((s) => !NOT_RENDERED_VERBATIM.has(s) && !pages.some((page) => page.includes(`XSS[${s}]`)));
for (const s of missing) failures.push(`surface "${s}" never reached the page, so it was not tested`);
const reached = [...surfaces].filter((s) => pages.some((page) => page.includes(`XSS[${s}]`))).length;

// The repeated change also shows in the resource cards, so reaching the page
// does not prove the Repeated changes card drew it: look inside each card,
// one per workspace (the parsed plan and the model rebuilt from it).
const repCards = html.split(`<details class="rep-card"`).slice(1).map((rest) => rest.split(`<div class="tree">`)[0] ?? "");
if (repCards.length !== report.workspaces.length) {
  failures.push(`expected a Repeated changes card per workspace, found ${repCards.length}`);
}
for (const card of repCards) {
  for (const s of ["repeated.path", "repeated.before", "repeated.after"]) {
    if (!card.includes(`XSS[${s}]`)) failures.push(`surface "${s}" never reached the Repeated changes card`);
  }
}

// Review state: the Reviewed boxes name hostile addresses, escaped, and the
// storage key and card fingerprints written as data attributes keep to their
// alphabets whatever the metadata, slug and plan hold.
for (const s of ["resource.address", "destroy.address"]) {
  if (!html.includes(`aria-label="Reviewed: XSS[${s}]`)) failures.push(`surface "${s}" never reached a Reviewed box`);
}
const rvKeys = [...html.matchAll(/ data-rv-key="([^"]*)"/g)].map((m) => m[1]!);
if (rvKeys.length !== report.workspaces.length) failures.push(`expected a review key per workspace, found ${rvKeys.length}`);
for (const key of rvKeys) {
  if (!/^tf-diff-viz:review:[A-Za-z0-9_./~-]+:[~0-9a-f]+:[A-Za-z0-9._~-]+$/.test(key)) failures.push(`review key out of its alphabet: ${JSON.stringify(key)}`);
}
const rvMarks = [...html.matchAll(/ data-rv="([^"]*)"/g)].map((m) => m[1]!);
if (rvMarks.length === 0) failures.push("no card fingerprint was written, so none was tested");
for (const mark of rvMarks) {
  if (!/^[0-9a-f]{16}$/.test(mark)) failures.push(`card fingerprint is not 16 hex digits: ${JSON.stringify(mark)}`);
}

// Inside a card: the surfaces drawn by the card body itself must reach the
// places they are drawn in, not just the page.
const inCard = (s: string, needle: string) => {
  if (!html.includes(needle)) failures.push(`surface "${s}" never reached ${JSON.stringify(needle.slice(0, 40))}`);
};
inCard("attr.diff-removed", `<li class="ld" data-o="2">XSS[attr.diff-removed]`);
inCard("attr.diff-added", `<li class="la" data-n="2">XSS[attr.diff-added]`);
inCard("attr.long-path", `<span class="sr"> of [&quot;XSS[attr.long-path]`);
inCard("attr.long-path", `aria-label="Line diff of [&quot;XSS[attr.long-path]`);
inCard("attr.block-name", `<span class="nb-name">[&quot;XSS[attr.block-name]`);
inCard("attr.block-key", `<div class="nb-sh">[&quot;XSS[attr.block-key]`);
inCard("attr.fold-line", `\nline 14\nXSS[attr.fold-line]`);
inCard("attr.unchanged-name", `<div class="un-list">[&quot;XSS[attr.unchanged-name]`);
inCard("resource.replace-reason", `<span class="rsum-v"><code class="rcode">XSS[resource.replace-reason]`);
inCard("attr.json-key", `<pre class="lv-orig">\n{&quot;XSS[attr.json-key]`);

// The Drift tab: the row's fact names the attribute the planned change also
// changes and the link to it names the address, once per workspace; the
// outcome is the plan's, whatever the model claimed.
const inDrift = (s: string, needle: string) => {
  const count = html.split(needle).length - 1;
  if (count !== report.workspaces.length) {
    failures.push(`surface "${s}" reached ${JSON.stringify(needle.slice(0, 40))} ${count} times, not once per workspace`);
  }
};
inDrift("drift.attr-path", `<p class="dr-fact">The planned update also changes <code>[&quot;XSS[drift.attr-path]`);
inDrift("drift.address", `See planned change in Changes<span class="sr"> for XSS[drift.address]`);
inDrift("drift.address", `data-dr="touched"><summary><span class="chev">`);
const outcomes = report.workspaces.map((ws) => ws.drift[0]?.outcome);
if (outcomes.some((o) => o !== "touched")) failures.push(`drift outcomes ${JSON.stringify(outcomes)}, expected the plan's "touched" in each workspace`);
if (pages.some((page) => page.includes("XSS-OUTCOME"))) failures.push("an outcome a model claimed reached the page");
if (pages.some((page) => page.includes("XSS-NEVER"))) failures.push("a Modules Dir, or a row's claimed status, bump or form, reached the page");
for (const ws of report.workspaces) {
  if (JSON.stringify(ws).includes("XSS-NEVER")) failures.push(`workspace ${ws.slug}: the model kept a Dir or a claimed Modules value`);
  if (!ws.modules) failures.push(`workspace ${ws.slug}: no Modules block, so the Modules tab was not tested`);
}
// The Modules tab: the banner names the major change and links its registry
// page, and every planted Modules surface was drawn inside the panel itself.
{
  const panels = [...html.matchAll(/<div class="tabpanel" role="tabpanel" id="[^"]*--panel-modules"[\s\S]*?(?=<div class="tabpanel"|<\/section>)/g)].map((m) => m[0]);
  if (panels.length !== report.workspaces.length) failures.push(`expected a Modules panel per workspace, found ${panels.length}`);
  for (const panel of panels) {
    if (!panel.includes('href="https://registry.terraform.io/modules/hashicorp/consul/aws/2.0.0"')) failures.push("a Modules panel has no registry link for the major change");
    if (!panel.includes("banner danger mt-major")) failures.push("a Modules panel has no major-version banner");
    const test = '<div class="banner">1 <code>modules.json</code> entry with a <code>test.…</code> key left out (written for <code>terraform test</code> runs).</div>';
    if (!panel.includes(test)) failures.push("a Modules panel does not count the test entry it left out");
  }
  const odd = '<div class="banner">1 <code>modules.json</code> entry left out: its key is not module call names joined by dots.</div>';
  if (!panels[0]?.includes(odd)) failures.push("the fresh Modules panel does not count the entry whose key is no call names");
  if (panels[1]?.includes(odd)) failures.push("a model's count that is not a count reached the page");
  for (const s of [...surfaces].filter((x) => x.startsWith("module.") || x.startsWith("model.module-"))) {
    if (!panels.some((panel) => panel.includes(`XSS[${s}]`))) failures.push(`surface "${s}" never reached a Modules panel`);
  }
}

// The Outputs tab: each surface in the place it is drawn.
const inOutputs = (s: string, needle: RegExp, page = html) => {
  if (!needle.test(page)) failures.push(`surface "${s}" never reached ${needle.source.slice(0, 60)}`);
};
inOutputs("output.name", /<a class="or-link" href="[^"]*">XSS\[output\.name\]/);
inOutputs("output.name", /<h3 class="od-name" id="[^"]*" tabindex="-1"><span class="sr">Output <\/span>XSS\[output\.name\]/);
inOutputs("output.unchanged-name", /<span class="or-nm">XSS\[output\.unchanged-name\]/);
inOutputs("model.unchanged-name", /<span class="or-nm">XSS\[model\.unchanged-name\]/);
inOutputs("output.type-attr", /<span class="od-ty"><code class="ty">object\(\{ &quot;XSS\[output\.type-attr\]/);
inOutputs("model.output.type", /<span class="or-ty">(?:<code class="ty">[^<]*<\/code> → )?<code class="ty">XSS\[model\.output\.type\]/);
inOutputs("model.output.prior-type", /<span class="od-ty"><code class="ty">XSS\[model\.output\.prior-type\]/);
inOutputs("model.unchanged-type", /<span class="or-ty"><code class="ty">XSS\[model\.unchanged-type\]/);
inOutputs("output.key", /<span class="dl-p">\[&quot;XSS\[output\.key\]/);
inOutputs("output.map-same-key", /<p class="os-un">1 unchanged: \[&quot;XSS\[output\.map-same-key\]/);
inOutputs("o.sum-b", /<td class="or-sum">&quot;XSS\[o\.sum-b\]/);
inOutputs("output.no-detail-name", /<span class="or-nm">XSS\[output\.no-detail-name\][^<]*<\/span>(?:<span class="or-ty">[^<]*<\/span>)?<\/th>(?:(?!<\/tr>).)*<span class="or-nd">No detail: /, budgetHtml);
// Names, and keys on a Structure row, are cut: never drawn whole past their caps.
const unescape = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const linked = /<a class="or-link" href="[^"]*">(XSS\[output\.name\][^<]*)<\/a>/.exec(html)?.[1];
if (linked === undefined || unescape(linked).length !== 256 || !linked.endsWith("…")) failures.push(`output.name is not cut to 256 characters: ${linked?.length}`);
const keyed = /<span class="dl-p">(\[&quot;XSS\[output\.key\][^<]*)<\/span>/.exec(html)?.[1];
if (keyed === undefined || unescape(keyed).length !== 200 || !keyed.endsWith("…")) failures.push(`output.key is not cut to 200 characters: ${keyed?.length}`);

// The browser bundle: the page a visitor's pasted plan becomes.
const browserChecked = await (async () => {
  const { renderPlan } = (await import(pathToFileURL(resolve(".preview/tf-diff-viz-browser.mjs")).href)) as typeof Browser;
  const dir = mkdtempSync(join(tmpdir(), "tf-diff-viz-xss-"));
  try {
    const text = JSON.stringify(plan());
    const { modules, baseModules } = modulesFiles();
    const file = (name: string, content: string) => (writeFileSync(join(dir, name), content), join(dir, name));
    const out = join(dir, "cli.html");
    const flags = ["--modules", file("modules.json", modules), "--base-modules", file("base.json", baseModules), "--title", title, "-q", "-o", out];
    execFileSync(process.execPath, ["bin/tf-diff-viz.mjs", `prod=${file("plan.json", text)}`, ...flags], { stdio: "pipe" });
    const page = renderPlan(text, { label: "prod", title, directory: dir, modules, baseModules });
    const untimed = (html: string) => html.replace(/(generated <code>| · )\d{4}-\d\d-\d\dT[\d:.]+Z/g, "$1<time>");
    if (untimed(page) !== untimed(readFileSync(out, "utf8"))) failures.push("browser bundle: not the page the CLI writes");
    if (!page.includes("XSS[resource.address]") || !page.includes("XSS[module.version]")) failures.push("browser bundle: the payloads never reached the page");
    if (page.includes("XSS-NEVER")) failures.push("browser bundle: a Modules Dir reached the page");
    return check(page);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})();
failures.push(...browserChecked.failures.map((f) => `browser bundle: ${f}`));

if (failures.length > 0) {
  console.error(`xss-check: FAIL (${failures.length} problem${failures.length === 1 ? "" : "s"})`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `xss-check: PASS — ${surfaces.size} hostile surfaces planted, ${reached} rendered verbatim and escaped, ` +
      `${tags + budgetChecked.tags + sensitiveChecked.tags + browserChecked.tags} tags / ` +
      `${attributes + budgetChecked.attributes + sensitiveChecked.attributes + browserChecked.attributes} attributes inspected on four pages, ` +
      `CSP hashes match, and the browser bundle draws the CLI's page.`,
  );
}
