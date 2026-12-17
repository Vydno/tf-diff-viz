/**
 * The Modules tab: one row per module of the `modules.json` given at
 * generation time, per module call of the plan's configuration that it
 * lacks, and, with a base file, per key only the base has; what each file
 * says about it, and how many of this report's resources are changing in it.
 * Only there when a `modules.json` was given (modules.ts reads it).
 *
 * Every cell is a fact from those files or the report, or derived by a rule
 * that the tab's footnote states; the tab says nothing about what a module
 * is or what a version change means for it.
 */
import { KeyTree, MAX_CALL_DEPTH, MAX_CALLS, moduleAddress, moduleNames, registryUrl, shownSource, tallyTotal } from "../modules";
import { plural } from "../outputs";
import {
  MAX_STRING,
  MODULE_TALLY_ACTIONS,
  type ModuleRow,
  type ModuleStatus,
  type ModuleTally,
  type ModulesReport,
  type VersionBump,
  type WorkspaceReport,
} from "../types";
import { escapeHtml } from "../util";
import { ACTION_GLYPH, ACTION_VERB } from "./format";
import type { ModuleGroup } from "./groups";
import { number } from "./longvalue";
import { sr } from "./rows";

const e = escapeHtml;

/** Characters of rows every Modules panel of a page draws together, all workspaces, in document order. */
export const MODULES_PAGE_CHARS = 4_000_000;
/** Major version changes the banner names before it counts the rest. */
export const BANNER_ROWS = 5;
/** Tree levels drawn indented; deeper ones are drawn at this level, their address saying the rest. */
const INDENT_LEVELS = 8;

/* ------------------------------------------------------------------ *
 * words
 * ------------------------------------------------------------------ */

/** The filters besides All; each is a token on the rows it shows. */
export const MODULE_FILTERS = ["changed", "major", "unversioned"] as const;
export type ModuleFilter = (typeof MODULE_FILTERS)[number];

const FILTER_LABEL: Record<ModuleFilter, string> = {
  changed: "Changed vs base",
  major: "Major",
  unversioned: "No version",
};

const STATUS_LABEL: Record<ModuleStatus, string> = {
  same: "same",
  "version-changed": "version changed",
  "ref-changed": "ref changed",
  "source-changed": "source changed",
  added: "added",
  removed: "removed",
};

export const BUMP_LABEL: Record<VersionBump, string> = {
  major: "major",
  minor: "minor",
  patch: "patch",
  "major-down": "major down",
  "minor-down": "minor down",
  "patch-down": "patch down",
};

export const isMajor = (row: ModuleRow): boolean => row.bump === "major" || row.bump === "major-down";

/**
 * The filter tokens of a row: changed (a status other than same), major (a
 * major version class, up or down), unversioned (a modules.json entry with
 * no `Version`, labelled No version: a git source's `ref` is no `Version`).
 */
export function filtersOf(row: ModuleRow): ModuleFilter[] {
  const out: ModuleFilter[] = [];
  if (row.status !== undefined && row.status !== "same") out.push("changed");
  if (isMajor(row)) out.push("major");
  if (row.installed && row.installed.version === undefined) out.push("unversioned");
  return out;
}

/* ------------------------------------------------------------------ *
 * budget
 * ------------------------------------------------------------------ */

/**
 * What the Modules panels of one page may still draw, all workspaces
 * together, in document order. Apart from every other tab's budget.
 */
export interface ModulesBudget {
  /** Characters of row markup. */
  chars: number;
  /** Panels still to draw; each is sure of `share`, whatever the ones before it take. */
  waiting: number;
  share: number;
}

/**
 * One per page render, for `panels` Modules panels. Each panel is sure of
 * an even share; what one leaves goes on to the panels after it, and what
 * is left once every panel has drawn goes back to them in document order
 * (`renderModulesPanels`).
 */
export function modulesPageBudget(panels = 1): ModulesBudget {
  const n = Math.max(1, panels);
  return { chars: MODULES_PAGE_CHARS, waiting: n, share: Math.floor(MODULES_PAGE_CHARS / n) };
}

function reserve(budget: ModulesBudget, panels: number, sign: 1 | -1): void {
  budget.chars -= sign * panels * budget.share;
}

const WHY_PAGE = `this page reached its budget for module rows (${number(MODULES_PAGE_CHARS)} characters)`;

/* ------------------------------------------------------------------ *
 * cells
 * ------------------------------------------------------------------ */

/** Same format the client script writes: `#<workspace>/<tab>/<anchor>`. */
function hashFor(slug: string, tab: string, anchor: string): string {
  return `#${encodeURIComponent(slug)}/${tab}/${encodeURIComponent(anchor)}`;
}

const none = (what: string) => `<span class="mr-none" aria-hidden="true">—</span>${sr(what)}`;

/** `+12 ~71 ±2` with each count read out with its verb, or 0. */
function tallyHtml(tally: ModuleTally): string {
  const parts = MODULE_TALLY_ACTIONS.filter((action) => tally[action] > 0).map(
    (action) => `<span class="c-${action}">${e(ACTION_GLYPH[action])}${number(tally[action])}${sr(` ${ACTION_VERB[action]}`)}</span>`,
  );
  return parts.length === 0 ? `<span class="mr-none">0</span>` : `<span class="mr-tally">${parts.join(" ")}</span>`;
}

function badge(row: ModuleRow): string {
  if (!row.status) return "";
  const kind = row.bump ?? row.status;
  const label = row.bump ? BUMP_LABEL[row.bump] : STATUS_LABEL[row.status];
  return `<span class="mb mb-${kind}">${e(label)}</span>`;
}

const code = (text: string, cls = "") => `<code${cls ? ` class="${cls}"` : ""}>${e(text)}</code>`;

/**
 * The Changes tab's group each key opens: its own group (`module.a`), or,
 * when it has none, the first group in the Changes tab of an instance of it
 * or a module nested in it. Group ids are the server's; no model text.
 */
function changesTargets(keys: readonly string[], groups: readonly ModuleGroup[]): Map<string, string> {
  const tree = new KeyTree(keys, (key) => ({ key, own: undefined as string | undefined, first: undefined as string | undefined }));
  for (const group of groups) {
    if (group.module.length >= MAX_STRING) continue;
    const names = moduleNames(group.module);
    if (!names || names.length === 0) continue;
    const own = names.join(".");
    tree.walk(names, (slot) => {
      slot.first ??= group.id;
      if (slot.key === own && group.module === moduleAddress(own)) slot.own ??= group.id;
    });
  }
  const out = new Map<string, string>();
  for (const [key, slot] of tree.values) {
    const id = slot.own ?? slot.first;
    if (id !== undefined) out.set(key, id);
  }
  return out;
}

/** Index of each row's nearest ancestor row, from rows in module path order. */
function parentsOf(rows: readonly ModuleRow[]): (number | undefined)[] {
  const out: (number | undefined)[] = [];
  const stack: { names: string[]; index: number }[] = [];
  rows.forEach((row, index) => {
    const names = row.key.split(".");
    const under = (top: { names: string[] }) => top.names.length < names.length && top.names.every((name, i) => names[i] === name);
    while (stack.length > 0 && !under(stack[stack.length - 1]!)) stack.pop();
    out.push(stack.length > 0 ? stack[stack.length - 1]!.index : undefined);
    stack.push({ names, index });
  });
  return out;
}

interface PanelFacts {
  ws: WorkspaceReport;
  rows: readonly ModuleRow[];
  parents: readonly (number | undefined)[];
  depths: readonly number[];
  targets: ReadonlyMap<string, string>;
}

function moduleCell(f: PanelFacts, i: number): string {
  const row = f.rows[i]!;
  const parent = f.parents[i];
  const address = moduleAddress(row.key);
  const anc = parent === undefined ? "" : `${moduleAddress(f.rows[parent]!.key)}.`;
  const own = address.slice(anc.length);
  // In the tree the ancestor's address is read out, not drawn: the row above says it.
  const name = `<span class="mr-anc">${e(anc)}</span><span class="mr-own">${e(own)}</span>`;
  const target = f.targets.get(row.key);
  const link = target
    ? `<a class="mr-addr js-jump" href="${e(hashFor(f.ws.slug, "changes", target))}">${name}${sr(" (open in Changes)")}</a>`
    : `<span class="mr-addr">${name}</span>`;
  const modules = f.ws.modules!;
  const notes: string[] = [];
  if (!row.installed && !row.call) notes.push("only in the base modules.json");
  else if (!row.installed) notes.push("not in modules.json");
  else if (!row.call && modules.configuration) {
    notes.push(modules.configCut ? "not in the part of the plan's configuration read" : "not in the plan's configuration");
  }
  if (row.call?.long) notes.push(`its configuration source or constraint is over ${number(MAX_STRING)} characters, not shown`);
  return (
    `<th scope="row" class="mr-mod">${f.depths[i]! > 0 ? `<span class="mr-tree" aria-hidden="true">└</span>` : ""}${link}` +
    notes.map((note) => `<span class="mr-note">${e(note)}</span>`).join("") +
    `</th>`
  );
}

function sourceCell(row: ModuleRow): string {
  const shown = shownSource(row);
  if (!shown) return `<td class="mr-src">${none("no source")}</td>`;
  const meta: string[] = [];
  if (row.form) meta.push(`<span class="mr-form">${sr("form: ")}${e(row.form)}</span>`);
  if (row.ref !== undefined) meta.push(`<span class="mr-ref">ref ${code(row.ref)}</span>`);
  if (shown.from !== "configuration") meta.push(`<span class="mr-from">${shown.from === "base" ? "from the base modules.json" : "from modules.json"}</span>`);
  return `<td class="mr-src">${code(shown.text, "mr-code")}${meta.length > 0 ? `<span class="mr-meta">${meta.join("")}</span>` : ""}</td>`;
}

function baseCell(row: ModuleRow): string {
  const base = row.base;
  const version = base?.version !== undefined ? code(base.version) : `<span class="mr-none">no version</span>`;
  const parts: string[] = [];
  switch (row.status) {
    case undefined:
      parts.push(base ? `${version}<span class="mr-note">not compared: not in modules.json</span>` : none("not compared"));
      break;
    case "added":
      parts.push(`${badge(row)}<span class="mr-note">not in base</span>`);
      break;
    case "ref-changed":
      parts.push(row.baseRef !== undefined ? `<span class="mr-ref">ref ${code(row.baseRef)}</span>` : "", badge(row));
      break;
    case "source-changed":
      parts.push(`<span class="mr-bsrc">base source ${code(base!.source)}</span>`, version, badge(row));
      break;
    default:
      parts.push(version, badge(row));
  }
  return `<td class="mr-base">${parts.filter((part) => part !== "").join(" ")}</td>`;
}

function rowHtml(f: PanelFacts, i: number): string {
  const row = f.rows[i]!;
  const base = f.ws.modules!.base;
  const tokens = filtersOf(row);
  const depth = Math.min(f.depths[i]!, INDENT_LEVELS);
  const parent = f.parents[i];
  const version = row.installed
    ? row.installed.version !== undefined
      ? code(row.installed.version, "mr-ver")
      : `<span class="mr-none">no version in modules.json</span>`
    : none("not in modules.json");
  return [
    `<tr class="mr${depth > 0 ? ` mr-d${depth}` : ""}"${tokens.length > 0 ? ` data-mf="${tokens.join(" ")}"` : ""}${parent !== undefined ? ` data-mp="${parent}"` : ""}>`,
    moduleCell(f, i),
    sourceCell(row),
    `<td class="mr-con">${row.call?.constraint !== undefined ? code(row.call.constraint) : none("none")}</td>`,
    `<td class="mr-v">${version}</td>`,
    base ? baseCell(row) : "",
    `<td class="mr-res">${tallyHtml(row.changing)}</td>`,
    `</tr>`,
  ].join("");
}

/* ------------------------------------------------------------------ *
 * the panel
 * ------------------------------------------------------------------ */

function listedNote(ws: WorkspaceReport): string {
  const cut = ws.resourcesTruncated;
  return cut ? ` (of the ${number(cut.shown)} resources this report lists; the plan changes ${number(cut.total)})` : "";
}

/**
 * The modules of this plan: rows with a `modules.json` entry or a call in the
 * plan's configuration, listed or not. Rows only the base file has are
 * counted apart (`baseOnly`). The tab, the heading and the summary count this.
 */
export function moduleCount(m: ModulesReport): number {
  return m.total - (m.baseOnly ?? 0);
}

const isOwn = (row: ModuleRow) => row.installed !== undefined || row.call !== undefined;

/**
 * `N modules: <forms of the listed ones>`, then the rows only in base apart
 * (`, and K only in base`), so that N and the All filter's count, which
 * includes those rows, both read true.
 */
function summary(ws: WorkspaceReport): string {
  const m = ws.modules!;
  const n = moduleCount(m);
  const own = m.rows.filter(isOwn);
  const forms = new Map<string, number>();
  let noSource = 0;
  for (const row of own) {
    if (row.form) forms.set(row.form, (forms.get(row.form) ?? 0) + 1);
    else noSource += 1;
  }
  const parts = (["registry", "git", "local", "other"] as const).filter((f) => forms.has(f)).map((f) => `${number(forms.get(f)!)} ${f}`);
  if (noSource > 0) parts.push(`${number(noSource)} without a source`);
  const head = `<b>${number(n)}</b> ${n === 1 ? "module" : "modules"}${n > own.length ? `; of the ${number(own.length)} listed` : ""}`;
  let text = parts.length > 0 ? `${head}: ${parts.join(" · ")}` : head;
  if (m.baseOnly) text += `, and ${number(m.baseOnly)} only in base`;
  if (m.base) {
    const changed = m.rows.filter((row) => row.status !== undefined && row.status !== "same").length;
    const major = m.rows.filter(isMajor).length;
    text += ` · <b>${number(changed)}</b> changed vs base, ${plural(major, "major version change")}`;
  }
  return `<p class="mt-sum">${text}</p>`;
}

function majorBanner(f: PanelFacts): string {
  const majors = f.rows.filter(isMajor);
  if (majors.length === 0) return "";
  const items = majors.slice(0, BANNER_ROWS).map((row) => {
    const total = tallyTotal(row.changing);
    const target = f.targets.get(row.key);
    const address = moduleAddress(row.key);
    const url = registryUrl(row.installed);
    return [
      `<li>`,
      `<code class="mt-addr">${e(address)}</code>`,
      `<span class="mt-ver">${code(row.base!.version!)}<span aria-hidden="true"> → </span>${sr(" to ")}${code(row.installed!.version!)}</span>`,
      badge(row),
      `<span class="mt-n">${e(`${plural(total, "resource")} changing${listedNote(f.ws)}`)}</span>`,
      target ? `<a class="icon-btn js-jump" href="${e(hashFor(f.ws.slug, "changes", target))}">Open in Changes${sr(` for ${address}`)}</a>` : "",
      url ? `<a class="icon-btn" href="${e(url)}" rel="noopener noreferrer">Registry page${sr(` for ${address} ${row.installed!.version!}`)}</a>` : "",
      `</li>`,
    ].join("");
  });
  const more = majors.length - BANNER_ROWS;
  return [
    `<div class="banner danger mt-major">`,
    `<strong>${majors.length === 1 ? "Major version change" : `${number(majors.length)} major version changes`}</strong>`,
    `<ul class="mt-major-l">${items.join("")}</ul>`,
    more > 0 ? `<p class="mt-more">${e(`${number(more)} more in the table, marked major.`)}</p>` : "",
    `</div>`,
  ].join("");
}

function notes(ws: WorkspaceReport, drawn: number): string {
  const m = ws.modules!;
  const out: string[] = [];
  if (!m.configuration) {
    out.push("The plan has no configuration block, so no module call is read from it: sources come from modules.json, and no constraint is shown.");
  }
  if (m.configCut) {
    out.push(
      `The plan's configuration was read to ${MAX_CALL_DEPTH} levels of nested module calls and ${number(MAX_CALLS)} calls; a module past that is marked as not in the part read.`,
    );
  }
  if (m.oddCalls) {
    out.push(
      `${number(m.oddCalls)} ${m.oddCalls === 1 ? "entry" : "entries"} of the configuration's module_calls not listed: a name terraform does not allow, or not an object.`,
    );
  }
  if (m.testEntries) {
    const n = m.testEntries;
    out.push(`${number(n)} \`modules.json\` ${n === 1 ? "entry with a" : "entries with"} \`test.…\` ${n === 1 ? "key" : "keys"} left out (written for \`terraform test\` runs).`);
  }
  if (m.oddEntries) {
    const n = m.oddEntries;
    out.push(`${number(n)} \`modules.json\` ${n === 1 ? "entry" : "entries"} left out: ${n === 1 ? "its key is" : "their keys are"} not module call names joined by dots.`);
  }
  if (m.total > m.rows.length) out.push(`Showing ${number(m.rows.length)} of ${number(m.total)} rows, in module path order; the rest are only counted.`);
  if (drawn < m.rows.length) out.push(`${plural(m.rows.length - drawn, "more module row")} not drawn: ${WHY_PAGE}.`);
  return out.map((text) => `<div class="banner">${marked(text)}</div>`).join("");
}

/** Fixed text with `backticks` around code: every piece escaped, the marked ones set as code. */
function marked(text: string): string {
  return text
    .split("`")
    .map((piece, i) => (i % 2 === 1 ? `<code>${e(piece)}</code>` : e(piece)))
    .join("");
}

function footnote(ws: WorkspaceReport): string {
  const m = ws.modules!;
  const items: [string, string][] = [
    [
      "Module",
      "a key of `modules.json`, which `terraform init` writes in `.terraform/modules/`, as a module address. A module call of the plan's configuration (`configuration.root_module.module_calls`, and the calls nested in each module) that `modules.json` has no key for is listed too" +
        (m.base
          ? ", and so is a key only the base `modules.json` has, as removed. The count of modules leaves out those only in base; the All filter lists them. "
          : ". ") +
        (m.configuration
          ? "An entry whose key starts with `test.` is left out, unless the plan's configuration has a module call at that path (a module call may be named `test`): `terraform init` writes those for `terraform test` runs."
          : "Without the plan's configuration, entries whose key starts with `test.` are left out: `terraform init` writes those for `terraform test` runs, and a module call named `test` cannot be told from them.") +
        " An entry whose key is not module call names joined by dots is left out too. A note above the table counts both, when there are any" +
        (m.base ? "; in the base `modules.json`, such entries are left out the same way, without a count." : "."),
    ],
    [
      "Source",
      "as written in the plan's configuration; for a module not in it, `modules.json`'s `Source`, which terraform may have written in another form.",
    ],
    [
      "Form",
      "by the source's syntax alone: local starts with `./` or `../`; git starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`; registry is `<namespace>/<name>/<provider>`, optionally after a hostname and before `//<subdirectory>`; anything else is other.",
    ],
    ["ref", "the value of the one `ref=` argument in a git source's query string, as written. A git reference, never read as a version."],
    ["Constraint", "the call's `version_constraint` in the plan's configuration, as written."],
    [
      "Version",
      "`modules.json`'s `Version` for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source's `ref` is not a `Version`.",
    ],
  ];
  if (m.base) {
    items.push(
      [
        "On base",
        "the same key in the base `modules.json` given at generation time. Its `Source` and `Version` are compared with this `modules.json`'s, as text: same; version changed; source changed; ref changed, when the sources differ only in their `ref=` value; added, when the base has no such key; removed, when only the base has it and the plan's configuration has no such call.",
      ],
      [
        "major, minor, patch",
        "the first of MAJOR.MINOR.PATCH that differs, when both versions are strict semver (an optional v, then MAJOR.MINOR.PATCH, with an optional -pre-release and +build); down when the new number is lower. Any other version change has no class; a ref is never classed.",
      ],
    );
  }
  items.push(
    [
      "Resources changing",
      `resources in this report's Changes tab whose module address is this module's, one of its instances (\`module.a[0]\`, \`module.a["k"]\`), or a module nested in either, counted by action${listedNote(ws)}.`,
    ],
    ["Open in Changes", "opens the module's group in the Changes tab; for a module whose resources are all in instances or nested modules, the first of their groups."],
    [
      "Registry page",
      "the module's page on `registry.terraform.io`, built from `modules.json`'s `Source` and `Version` alone, only when that `Source` is exactly `registry.terraform.io/<namespace>/<name>/<provider>` (no other host, no subdirectory) and that `Version` strict semver: `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`, without a leading v.",
    ],
  );
  return `<ul class="mt-foot">${items.map(([term, text]) => `<li><b>${e(term)}:</b> ${marked(text)}</li>`).join("")}</ul>`;
}

interface PanelDraw {
  facts: PanelFacts;
  drawn: string[];
}

function startPanel(ws: WorkspaceReport, groups: readonly ModuleGroup[]): PanelDraw {
  const rows = ws.modules!.rows;
  const parents = parentsOf(rows);
  const depths: number[] = [];
  parents.forEach((parent) => depths.push(parent === undefined ? 0 : depths[parent]! + 1));
  const targets = changesTargets(
    rows.map((row) => row.key),
    groups,
  );
  return { facts: { ws, rows, parents, depths, targets }, drawn: [] };
}

/** Draw the rows not drawn yet, in order, while they fit. */
function drawRows(draw: PanelDraw, budget: ModulesBudget): void {
  while (draw.drawn.length < draw.facts.rows.length) {
    const html = rowHtml(draw.facts, draw.drawn.length);
    if (html.length > budget.chars) break;
    budget.chars -= html.length;
    draw.drawn.push(html);
  }
}

/** One pass for one panel, sure of its share: the panels after it keep theirs, whatever it draws. */
function firstPass(draw: PanelDraw, budget: ModulesBudget): void {
  budget.waiting = Math.max(0, budget.waiting - 1);
  const later = budget.waiting;
  reserve(budget, later, 1);
  drawRows(draw, budget);
  reserve(budget, later, -1);
}

function finishPanel(draw: PanelDraw): string {
  const { ws } = draw.facts;
  const m = ws.modules!;
  const shown = draw.facts.rows.slice(0, draw.drawn.length);
  const counts = new Map<ModuleFilter, number>();
  for (const row of shown) for (const token of filtersOf(row)) counts.set(token, (counts.get(token) ?? 0) + 1);
  const button = (value: "all" | ModuleFilter, label: string, n: number, pressed: boolean) =>
    `<button type="button" class="pill" data-mf-f="${value}" aria-pressed="${pressed}">${e(label)}<span class="n">${number(n)}</span></button>`;
  // Changed vs base and Major with a base file only, at 0 too; Not versioned when a row is.
  const filters = MODULE_FILTERS.filter((f) => (f === "unversioned" ? (counts.get(f) ?? 0) > 0 : m.base));
  const label = `Modules of ${ws.label}`;
  const tools =
    shown.length > 0
      ? `<div class="mt-tools dv-js"><div class="pills mt-bar" role="group" aria-label="Filter modules">` +
        button("all", "All", shown.length, true) +
        filters.map((f) => button(f, FILTER_LABEL[f], counts.get(f) ?? 0, false)).join("") +
        `</div><span class="seg" role="group" aria-label="Module layout">` +
        `<button type="button" data-mv="tree" aria-pressed="true">Tree</button>` +
        `<button type="button" data-mv="flat" aria-pressed="false">Flat</button></span></div>`
      : "";
  return [
    `<section class="block">`,
    `<h2>Modules (${number(moduleCount(m))})</h2>`,
    summary(ws),
    majorBanner(draw.facts),
    notes(ws, draw.drawn.length),
    tools,
    `<div class="mt-scroll" role="region" tabindex="0" aria-label="${e(label)}">`,
    `<table class="mt-table">`,
    `<caption class="sr">${e(label)}</caption>`,
    `<thead><tr>`,
    `<th scope="col">Module</th><th scope="col">Source</th><th scope="col">Constraint</th><th scope="col">Version</th>`,
    m.base ? `<th scope="col">On base</th>` : "",
    `<th scope="col">Resources changing</th>`,
    `</tr></thead>`,
    `<tbody>${draw.drawn.join("")}</tbody></table></div>`,
    `<p class="mt-none" hidden>No module listed here matches this filter.</p>`,
    `<div class="sr mt-live" role="status"></div>`,
    footnote(ws),
    `</section>`,
  ].join("");
}

/** A workspace with modules data and its Changes groups, which the rows link to. */
export interface ModulesPanelInput {
  ws: WorkspaceReport;
  groups: readonly ModuleGroup[];
}

/**
 * The Modules panels of a page, in document order, from one budget: first
 * each from its share and what the ones before it left, then each again from
 * what every panel left. Deterministic: the same page always draws the same.
 */
export function renderModulesPanels(panels: readonly ModulesPanelInput[], budget: ModulesBudget): string[] {
  const draws = panels.map((p) => startPanel(p.ws, p.groups));
  for (const draw of draws) firstPass(draw, budget);
  for (const draw of draws) drawRows(draw, budget);
  return draws.map(finishPanel);
}
