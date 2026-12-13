import {
  COUNTED_ACTIONS,
  totalChanges,
  type AggregateReport,
  type AttrChange,
  type Counts,
  type OutputChange,
  type ProviderInstance,
  type ProviderSetting,
  type ResourceChange,
  type WorkspaceReport,
} from "../types";
import { createHash } from "node:crypto";
import { DEFAULT_SKIN, SKINS, SKIN_LABELS, type Skin } from "./skins";
import { escapeHtml, safeHttpUrl } from "../util";
import {
  ACTION_GLYPH,
  ACTION_TITLE,
  ACTION_VERB,
  SENSITIVE_TEXT,
  UNKNOWN_TEXT,
  actionReasonText,
  attrGlyph,
  formatValue,
} from "./format";
import { changeSentence } from "./markdown";
import { CLIENT_SCRIPT } from "./client";
import { STYLESHEET } from "./theme";

export interface HtmlOptions {
  /** Document title; defaults to "Terraform plan". */
  title?: string;
  /** Colour theme the report opens with; the reader can switch in the page. */
  theme?: Skin;
  /** Tool version stamped into the footer. */
  version?: string;
}

/** Values longer than this render as a block instead of inline. */
const INLINE_VALUE_BUDGET = 110;

/**
 * Destroys and replaces are expanded on arrival so the dangerous part of a plan
 * is visible without clicking, but only while there are few enough of them that
 * the page stays scannable.
 */
const AUTO_EXPAND_LIMIT = 10;

/** URL-encoded inline SVG diamond, matching the wordmark in the top bar. */
const FAVICON = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
    '<path fill="#7b42bc" d="M8 1l6 7-6 7-6-7z"/></svg>',
);

const e = escapeHtml;

/* ------------------------------------------------------------------ *
 * attribute rows
 * ------------------------------------------------------------------ */

function valueSpan(text: string, cls: string, special: boolean): string {
  return `<span class="val ${special ? "val-special" : cls}">${e(text)}</span>`;
}

function renderAttrRow(attr: AttrChange): string {
  const kindClass = attr.kind === "add" ? "dl-add" : attr.kind === "remove" ? "dl-remove" : "dl-update";

  const beforeSpecial = attr.beforeSensitive;
  const afterSpecial = attr.unknown || attr.afterSensitive;

  const render = (expand: boolean): { before: string; after: string } => ({
    before: attr.beforeSensitive
      ? SENSITIVE_TEXT
      : formatValue(attr.before, { pretty: true, expand }),
    after: attr.unknown
      ? UNKNOWN_TEXT
      : attr.afterSensitive
        ? SENSITIVE_TEXT
        : formatValue(attr.after, { pretty: true, expand }),
  });

  const inline = render(false);
  const forces = attr.forcesReplacement
    ? `<span class="forces"># forces replacement</span>`
    : "";

  const glyph = `<span class="dl-g">${e(attrGlyph(attr))}</span>`;
  const path = `<span class="dl-p">${e(attr.path)}</span>`;

  const fitsOnOneLine =
    inline.before.length + inline.after.length <= INLINE_VALUE_BUDGET &&
    !inline.before.includes("\n") &&
    !inline.after.includes("\n");

  if (fitsOnOneLine) {
    let values: string;
    if (attr.kind === "add") {
      values = valueSpan(inline.after, "val-after", afterSpecial);
    } else if (attr.kind === "remove") {
      values = valueSpan(inline.before, "val-before", beforeSpecial);
    } else {
      values =
        valueSpan(inline.before, "val-before", beforeSpecial) +
        `<span class="arrow">→</span>` +
        valueSpan(inline.after, "val-after", afterSpecial);
    }
    return (
      `<div class="dl ${kindClass}">${glyph}` +
      `<div class="dl-body">${path}<span class="dl-eq">=</span>${values}${forces}</div>` +
      `</div>`
    );
  }

  // Block form: one line per side, with embedded JSON and shell scripts
  // unwrapped so an IAM policy reads as a policy and not a wall of escaped
  // quotes. The `=` is dropped because the values live below, not beside.
  const block = render(true);
  const lines: string[] = [];
  if (attr.kind !== "add") lines.push(valueSpan(`- ${block.before}`, "val-before", beforeSpecial));
  if (attr.kind !== "remove") lines.push(valueSpan(`+ ${block.after}`, "val-after", afterSpecial));

  return (
    `<div class="dl ${kindClass}">${glyph}<div class="dl-body">${path}${forces}</div>` +
    `<pre>${lines.join("\n")}</pre></div>`
  );
}

/* ------------------------------------------------------------------ *
 * resources
 * ------------------------------------------------------------------ */

/** Lowercase blob the client side search matches against. */
function searchIndex(res: ResourceChange): string {
  const parts: string[] = [res.address, res.type, res.name, res.module, res.provider, res.action];
  for (const attr of res.attrs.slice(0, 80)) {
    parts.push(attr.path);
    for (const value of [attr.before, attr.after]) {
      if (typeof value === "string" && value.length <= 60) parts.push(value);
      else if (typeof value === "number" || typeof value === "boolean") parts.push(String(value));
    }
  }
  return parts.join(" ").toLowerCase().slice(0, 4000);
}

function anchorFor(slug: string, address: string, taken: Set<string>): string {
  const base = `${slug}--${address.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "")}`;
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
}

function renderResource(res: ResourceChange, anchor: string, open: boolean): string {
  const flags: string[] = [];
  if (res.action === "replace") {
    flags.push(
      `<span class="flag flag-replace">${res.createBeforeDestroy ? "create before destroy" : "destroy then create"}</span>`,
    );
  }
  if (res.importId) {
    flags.push(`<span class="flag flag-import">import ${e(res.importId)}</span>`);
  }
  if (res.previousAddress) {
    flags.push(`<span class="flag flag-move">moved from ${e(res.previousAddress)}</span>`);
  }
  if (res.deposed) {
    flags.push(`<span class="flag flag-replace">deposed</span>`);
  }

  const reason = actionReasonText(res.actionReason);
  const reasonHtml = reason ? `<p class="reason">${e(reason)}</p>` : "";

  const rows = res.attrs.map(renderAttrRow).join("");

  const notes: string[] = [];
  if (res.unchangedCount > 0) {
    notes.push(
      `<div class="hidden-note"># (${res.unchangedCount} unchanged attribute${res.unchangedCount === 1 ? "" : "s"} hidden)</div>`,
    );
  }
  if (res.attrsTruncated) {
    notes.push(`<div class="hidden-note"># attribute list truncated — see the full plan output</div>`);
  }
  if (res.attrs.length === 0 && res.unchangedCount === 0) {
    notes.push(`<div class="hidden-note"># no attribute level diff available</div>`);
  }

  return [
    `<details class="res res-${res.action}" id="${e(anchor)}" data-action="${e(res.action)}" data-search="${e(searchIndex(res))}"${open ? " open" : ""}>`,
    `<summary>`,
    `<span class="chev">▶</span>`,
    `<span class="tag tag-${res.action}">${e(ACTION_GLYPH[res.action])} ${e(ACTION_TITLE[res.action])}</span>`,
    `<span class="addr">${e(res.address)}</span>`,
    flags.join(""),
    `<span class="kind">${e(res.provider)}${res.provider && res.type ? " · " : ""}${e(res.type)}</span>`,
    `</summary>`,
    `<div class="res-body">${reasonHtml}${rows}${notes.join("")}`,
    `<button type="button" class="icon-btn anchor-btn js-anchor" data-anchor="${e(anchor)}">link</button>`,
    `</div>`,
    `</details>`,
  ].join("");
}

/* ------------------------------------------------------------------ *
 * workspace scaffolding
 * ------------------------------------------------------------------ */

function renderProviderSetting(setting: ProviderSetting): string {
  let value: string;
  if (setting.redacted) {
    value = `<span class="val val-special">(withheld — the key name looks like a credential)</span>`;
  } else if (setting.references && setting.references.length > 0) {
    value = `<span class="val val-special">from ${e(setting.references.join(", "))}</span>`;
  } else if (setting.computed) {
    value = `<span class="val val-special">(set by an expression or a nested block)</span>`;
  } else {
    value = `<span class="val val-only">${e(formatValue(setting.value, { maxLength: 200 }))}</span>`;
  }
  return `<div class="ps"><span class="ps-k">${e(setting.name)}</span><span class="dl-eq">=</span>${value}</div>`;
}

function renderProvider(provider: ProviderInstance): string {
  const badges: string[] = [];
  if (provider.alias) badges.push(`<span class="prov-badge alias">alias ${e(provider.alias)}</span>`);
  if (provider.module) badges.push(`<span class="prov-badge">${e(provider.module)}</span>`);
  if (provider.versionConstraint) {
    badges.push(`<span class="prov-badge">${e(provider.versionConstraint)}</span>`);
  }
  if (provider.inferred) badges.push(`<span class="prov-badge">inferred</span>`);

  const counts =
    provider.resourceCount === 0
      ? "no resources"
      : `${provider.resourceCount} resource${provider.resourceCount === 1 ? "" : "s"}` +
        (provider.changeCount > 0 ? ` · ${provider.changeCount} changing` : " · unchanged");

  const settings =
    provider.settings.length > 0
      ? `<div class="prov-settings">${provider.settings.map(renderProviderSetting).join("")}</div>`
      : `<div class="prov-none">No configuration in the provider block.</div>`;

  return [
    `<div class="prov">`,
    `<div class="prov-head"><span class="prov-name">${e(provider.label)}</span>`,
    badges.join(""),
    `<span class="prov-count">${e(counts)}</span></div>`,
    provider.fullName ? `<div class="prov-source">${e(provider.fullName)}</div>` : "",
    settings,
    `</div>`,
  ].join("");
}

function renderProvidersPanel(ws: WorkspaceReport): string {
  const providers = ws.providers ?? [];
  if (providers.length === 0) {
    return `<div class="empty"><div class="big">∅</div><div>This plan declares no providers.</div></div>`;
  }

  const anyInferred = providers.some((p) => p.inferred);
  const note = anyInferred
    ? `<p class="prov-note">This plan carries no configuration block, so the list was reconstructed from the resources: aliases and provider settings are unavailable.</p>`
    : `<p class="prov-note">Read from the plan's provider blocks. A root can configure several providers, aliased or not, across different clouds — region and cloud are properties of these blocks, never of the directory.</p>`;

  return note + providers.map(renderProvider).join("");
}

function renderStats(counts: Counts): string {
  const items = COUNTED_ACTIONS.filter((action) => action !== "read" || counts.read > 0).map((action) => {
    const n = counts[action];
    return [
      `<div class="stat stat-${action}${n === 0 ? " is-zero" : ""}">`,
      `<span class="glyph">${e(ACTION_GLYPH[action])}</span>`,
      `<b>${n}</b>`,
      `<span>${e(ACTION_VERB[action])}</span>`,
      `</div>`,
    ].join("");
  });
  return `<div class="stats">${items.join("")}</div>`;
}

function renderToolbar(counts: Counts, resources: ResourceChange[]): string {
  // Only actions the list below actually holds: data source reads have their
  // own tab, so a "Read" pill here would filter down to nothing.
  const listed = new Set(resources.map((res) => res.action));
  const pills = COUNTED_ACTIONS.filter((action) => counts[action] > 0 && listed.has(action))
    .map(
      (action) =>
        `<button type="button" class="pill" data-filter="${action}" aria-pressed="false">${e(ACTION_TITLE[action])}<span class="n">${counts[action]}</span></button>`,
    )
    .join("");

  return [
    `<div class="toolbar">`,
    `<input type="search" class="search" placeholder="Filter by address, type or attribute…" aria-label="Filter resources">`,
    `<div class="pills">${pills}</div>`,
    `<button type="button" class="icon-btn js-expand" data-state="closed">Expand all</button>`,
    `</div>`,
  ].join("");
}

function groupByModule(resources: ResourceChange[]): Map<string, ResourceChange[]> {
  const groups = new Map<string, ResourceChange[]>();
  for (const res of resources) {
    const key = res.module || "";
    const bucket = groups.get(key);
    if (bucket) bucket.push(res);
    else groups.set(key, [res]);
  }
  return new Map([...groups.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function renderModuleGroups(
  resources: ResourceChange[],
  anchorOf: (res: ResourceChange) => string,
  isOpen: (res: ResourceChange) => boolean,
): string {
  return [...groupByModule(resources)]
    .map(([moduleName, members]) => {
      const title = moduleName === "" ? "root module" : moduleName;
      const cards = members.map((res) => renderResource(res, anchorOf(res), isOpen(res))).join("");
      return `<div class="module" data-module="${e(moduleName)}"><h3>${e(title)}</h3>${cards}</div>`;
    })
    .join("");
}

function renderOutputs(outputs: OutputChange[]): string {
  if (outputs.length === 0) return "";
  const rows = outputs
    .map((output) => {
      const attr: AttrChange = {
        path: output.name,
        segments: [output.name],
        kind: output.action === "create" ? "add" : output.action === "delete" ? "remove" : "update",
        before: output.before,
        after: output.after,
        beforeSensitive: output.sensitive,
        afterSensitive: output.sensitive,
        unknown: output.unknown,
        forcesReplacement: false,
      };
      return renderAttrRow(attr);
    })
    .join("");
  return `<section class="block"><h2>Output changes (${outputs.length})</h2>${rows}</section>`;
}

function renderDrift(drift: ResourceChange[], slug: string, taken: Set<string>): string {
  if (drift.length === 0) return "";
  const cards = drift
    .map((res) => renderResource(res, anchorFor(`${slug}-drift`, res.address, taken), false))
    .join("");
  return [
    `<section class="block">`,
    `<h2>Drift detected outside terraform (${drift.length})</h2>`,
    `<div class="module">${cards}</div>`,
    `</section>`,
  ].join("");
}

/** "A", "A and B", "A, B and C". */
function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function renderChangesPanel(ws: WorkspaceReport, taken: Set<string>): string {
  if (totalChanges(ws.counts) === 0 && ws.resources.length === 0) {
    // Changes is the tab a workspace opens on, so name what the other tabs
    // hold rather than suggest the plan does nothing at all.
    const elsewhere = (
      [
        ["outputs", ws.outputs.length],
        ["drift", ws.drift.length],
        ["data-reads", dataReadsTotal(ws)],
      ] as const
    )
      .filter(([, n]) => n > 0)
      .map(([tab, n]) => `${SECTION_LABELS[tab]} (${n})`);
    const message =
      elsewhere.length === 0
        ? "No changes. Infrastructure matches the configuration."
        : `No resource changes. See ${listText(elsewhere)}.`;
    return `<div class="empty"><div class="big">✓</div><div>${e(message)}</div></div>`;
  }
  const isDestructive = (res: ResourceChange) => res.action === "delete" || res.action === "replace";
  const destructive = ws.resources.filter(isDestructive).length;
  const expandDestructive = destructive > 0 && destructive <= AUTO_EXPAND_LIMIT;
  return (
    renderToolbar(ws.counts, ws.resources) +
    renderModuleGroups(
      ws.resources,
      (res) => anchorFor(ws.slug, res.address, taken),
      (res) => expandDestructive && isDestructive(res),
    ) +
    `<div class="no-results">No resources match the current filter.</div>`
  );
}

function dataReadsTotal(ws: WorkspaceReport): number {
  const listed = (ws.dataReads ?? []).length;
  return listed === 0 ? 0 : Math.max(listed, ws.counts.read);
}

function renderDataReads(ws: WorkspaceReport, taken: Set<string>): string {
  const reads = ws.dataReads ?? [];
  // Every `read` lands in this list, so a shortfall means it was capped.
  const capped =
    ws.counts.read > reads.length
      ? `<div class="banner">Showing ${reads.length} of ${ws.counts.read} data source reads. Raise <code>max-resources</code> to see the rest.</div>`
      : "";
  return [
    `<section class="block">`,
    `<h2>Data source reads (${reads.length})</h2>`,
    `<p class="panel-note">Data sources terraform will read when this plan is applied. Reading a data source changes no infrastructure.</p>`,
    capped,
    // Same anchors these cards had when they were listed among the changes.
    renderModuleGroups(reads, (res) => anchorFor(ws.slug, res.address, taken), () => false),
    `</section>`,
  ].join("");
}

/**
 * Sections of a workspace, in tab order. The id is also the second segment of
 * a `#<workspace>/<tab>[/<anchor>]` link, which the client script resolves.
 */
const SECTION_TABS = ["changes", "outputs", "drift", "modules", "data-reads", "providers"] as const;
type SectionTab = (typeof SECTION_TABS)[number];

const SECTION_LABELS: Record<SectionTab, string> = {
  changes: "Changes",
  outputs: "Outputs",
  drift: "Drift",
  modules: "Modules",
  "data-reads": "Data reads",
  providers: "Providers",
};

const tabId = (slug: string, tab: SectionTab) => `${slug}--tab-${tab}`;
const panelId = (slug: string, tab: SectionTab) => `${slug}--panel-${tab}`;

/** Ids of the page chrome, outside any workspace. */
const FIXED_IDS = ["ws-picker", "skin-select", "theme-toggle"];

/**
 * Every id in the document shares one namespace with the resource anchors, and
 * a drift anchor (`<slug>-drift--…`) can land in another workspace's. Reserve
 * the fixed ids and every workspace's tab and panel ids before any anchor is
 * handed out, so no resource address can take one.
 */
function reserveIds(workspaces: WorkspaceReport[]): Set<string> {
  const taken = new Set<string>(FIXED_IDS);
  for (const ws of workspaces) {
    for (const tab of SECTION_TABS) {
      taken.add(tabId(ws.slug, tab));
      taken.add(panelId(ws.slug, tab));
    }
  }
  return taken;
}

function renderWorkspace(ws: WorkspaceReport, taken: Set<string>): string {
  const sub: string[] = [];
  if (ws.directory) sub.push(`<span>dir <code>${e(ws.directory)}</code></span>`);
  if (ws.workspace) sub.push(`<span>workspace <code>${e(ws.workspace)}</code></span>`);
  sub.push(`<span>terraform <code>${e(ws.terraformVersion)}</code></span>`);
  sub.push(`<span>generated <code>${e(ws.generatedAt)}</code></span>`);

  const banners: string[] = [];
  if (ws.errored) {
    banners.push(
      `<div class="banner danger"><strong>This plan errored.</strong> Terraform could not complete planning, so the changes below may be incomplete.</div>`,
    );
  }
  if (ws.counts.delete + ws.counts.replace > 0) {
    banners.push(
      `<div class="banner danger"><strong>${ws.counts.delete + ws.counts.replace} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,
    );
  }
  if (ws.resourcesTruncated) {
    banners.push(
      `<div class="banner">Showing ${ws.resourcesTruncated.shown} of ${ws.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`,
    );
  }

  const sections: Record<SectionTab, { count: number; render: () => string }> = {
    changes: { count: totalChanges(ws.counts), render: () => renderChangesPanel(ws, taken) },
    outputs: { count: ws.outputs.length, render: () => renderOutputs(ws.outputs) },
    drift: { count: ws.drift.length, render: () => renderDrift(ws.drift, ws.slug, taken) },
    // Module calls are not in the model yet, so this tab stays hidden until
    // they are: give it a count and a renderer then.
    modules: { count: 0, render: () => "" },
    // Like Changes, the tab counts every read in the plan, so it matches the
    // "to read" stat even when the list was capped; an empty list hides it.
    "data-reads": { count: dataReadsTotal(ws), render: () => renderDataReads(ws, taken) },
    providers: { count: (ws.providers ?? []).length, render: () => renderProvidersPanel(ws) },
  };

  // An empty section gets neither a tab nor a panel. Changes always exists, so
  // a link to a tab this plan does not have still lands somewhere.
  const shown = SECTION_TABS.filter((tab) => tab === "changes" || sections[tab].count > 0);

  const tabs = shown
    .map((tab) => {
      const selected = tab === "changes";
      return (
        `<button type="button" class="tab" role="tab" id="${e(tabId(ws.slug, tab))}" data-tab="${tab}"` +
        ` aria-controls="${e(panelId(ws.slug, tab))}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}">` +
        // A real space, drawn at zero width, so the accessible name reads
        // "Outputs 2" rather than "Outputs2" while the pill keeps its place.
        `${e(SECTION_LABELS[tab])}<span class="tab-sep"> </span><span class="n">${sections[tab].count}</span></button>`
      );
    })
    .join("");

  // Rendered in tab order, so resource anchors are assigned in a stable order.
  const panels = shown
    .map(
      (tab) =>
        `<div class="tabpanel" role="tabpanel" id="${e(panelId(ws.slug, tab))}" aria-labelledby="${e(tabId(ws.slug, tab))}"` +
        ` data-panel="${tab}" tabindex="0"${tab === "changes" ? "" : " hidden"}>${sections[tab].render()}</div>`,
    )
    .join("");

  return [
    `<section class="ws" data-ws="${e(ws.slug)}" data-filter="all" hidden>`,
    `<div class="ws-head"><h1>${e(ws.label)}</h1><div class="sub">${sub.join("")}</div></div>`,
    renderStats(ws.counts),
    banners.join(""),
    `<div class="tabs" role="tablist" aria-label="Plan sections">${tabs}</div>`,
    panels,
    `</section>`,
  ].join("");
}

/* ------------------------------------------------------------------ *
 * document
 * ------------------------------------------------------------------ */

/**
 * Workspace switcher for viewports too narrow for the sidebar. Without it the
 * other workspaces would be unreachable, since the sidebar is the only way in.
 */
function renderWorkspacePicker(workspaces: WorkspaceReport[]): string {
  const options = workspaces
    .map(
      (ws) =>
        `<option value="${e(ws.slug)}">${e(ws.label)} — ${e(changeSentence(ws.counts))}</option>`,
    )
    .join("");
  return [
    `<div class="ws-picker-wrap">`,
    `<label for="ws-picker">Workspace</label>`,
    `<select class="ws-picker" id="ws-picker">${options}</select>`,
    `</div>`,
  ].join("");
}

function renderSidebar(workspaces: WorkspaceReport[]): string {
  const links = workspaces
    .map((ws) => {
      const mini = (["create", "update", "replace", "delete"] as const)
        .map((action) => {
          const n = ws.counts[action];
          return `<span class="${n === 0 ? "zero" : `c-${action}`}">${e(ACTION_GLYPH[action])}${n}</span>`;
        })
        .join("");
      return [
        `<button type="button" class="ws-link" data-ws="${e(ws.slug)}">`,
        `<span class="name">${e(ws.label)}</span>`,
        ws.directory ? `<span class="dir">${e(ws.directory)}</span>` : "",
        `<span class="mini">${mini}</span>`,
        `</button>`,
      ].join("");
    })
    .join("");
  return `<aside class="sidebar"><h2>Workspaces (${workspaces.length})</h2><nav>${links}</nav></aside>`;
}

function renderTopbarMeta(report: AggregateReport): string {
  const meta = report.meta;
  const bits: string[] = [];
  if (meta.repo) bits.push(`<span>${e(meta.repo)}</span>`);
  if (meta.prNumber) {
    const href = meta.repo
      ? safeHttpUrl(`https://github.com/${meta.repo}/pull/${meta.prNumber}`)
      : undefined;
    const text = `#${meta.prNumber}`;
    bits.push(href ? `<a href="${e(href)}" rel="noopener noreferrer">${e(text)}</a>` : `<span>${e(text)}</span>`);
  }
  if (meta.sha) bits.push(`<code>${e(meta.sha.slice(0, 7))}</code>`);
  const runUrl = safeHttpUrl(meta.runUrl);
  if (runUrl) bits.push(`<a href="${e(runUrl)}" rel="noopener noreferrer">workflow run</a>`);
  return `<div class="meta">${bits.join("")}</div>`;
}

function cspHash(content: string): string {
  return `'sha256-${createHash("sha256").update(content, "utf8").digest("base64")}'`;
}

/**
 * The report is one file with one stylesheet and one script, so the policy can
 * name both by hash and forbid everything else: no network access, no other
 * inline code, no forms, no framing of other documents. Even if some plan value
 * slipped past escaping, the browser would refuse to run it.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `script-src ${cspHash(CLIENT_SCRIPT)}`,
  `style-src ${cspHash(STYLESHEET)}`,
  "img-src data:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export function renderHtml(report: AggregateReport, options: HtmlOptions = {}): string {
  const title = options.title ?? "Terraform plan";
  const multi = report.workspaces.length > 1;
  const skin = options.theme ?? DEFAULT_SKIN;
  const taken = reserveIds(report.workspaces);
  const skinOptions = SKINS.map(
    (name) => `<option value="${e(name)}"${name === skin ? " selected" : ""}>${e(SKIN_LABELS[name])}</option>`,
  ).join("");

  return [
    `<!doctype html>`,
    `<html lang="en" data-theme="light" data-skin="${e(skin)}">`,
    `<head>`,
    `<meta charset="utf-8">`,
    `<meta http-equiv="Content-Security-Policy" content="${e(CONTENT_SECURITY_POLICY)}">`,
    `<meta name="referrer" content="no-referrer">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<meta name="robots" content="noindex, nofollow">`,
    `<title>${e(title)}</title>`,
    // Inline favicon: reports are often opened from disk or a bare bucket,
    // where a /favicon.ico request would just 404 in the console.
    `<link rel="icon" href="data:image/svg+xml,${FAVICON}">`,
    `<style>${STYLESHEET}</style>`,
    `</head>`,
    `<body>`,
    `<header class="topbar">`,
    `<div class="brand"><span class="mark">◈</span><span>${e(title)}</span></div>`,
    renderTopbarMeta(report),
    `<div class="spacer"></div>`,
    `<div class="controls">`,
    `<select class="icon-btn" id="skin-select" aria-label="Colour theme">${skinOptions}</select>`,
    `<button type="button" class="icon-btn" id="theme-toggle">☾ Dark</button>`,
    `</div>`,
    `</header>`,
    `<div class="app">`,
    multi ? renderSidebar(report.workspaces) : `<div></div>`,
    `<main>${multi ? renderWorkspacePicker(report.workspaces) : ""}${report.workspaces.map((ws) => renderWorkspace(ws, taken)).join("")}</main>`,
    `</div>`,
    `<footer>Generated by <strong>tf-diff-viz</strong>${options.version ? ` ${e(options.version)}` : ""} · ${e(report.generatedAt)} · sensitive values are redacted before this file is written.</footer>`,
    `<script>${CLIENT_SCRIPT}</script>`,
    `</body>`,
    `</html>`,
  ].join("\n");
}
