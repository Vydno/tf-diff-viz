import {
  COUNTED_ACTIONS,
  emptyCounts,
  totalChanges,
  type AggregateReport,
  type AttrChange,
  type CountedAction,
  type ProviderInstance,
  type ProviderSetting,
  type RepeatedChange,
  type ReportMeta,
  type ResourceChange,
  type WorkspaceReport,
} from "../types";
import { sha256Base64 } from "../hash";
import { ReviewIds, cardFingerprint, reviewKey } from "./review";
import { DEFAULT_SKIN, SKINS, SKIN_LABELS, type Skin } from "./skins";
import { escapeHtml, safeHttpUrl, truncate } from "../util";
import { maskReport } from "../mask";
import { matchRepeated, type RepeatMatch } from "../repeated";
import { ACTION_GLYPH, ACTION_TITLE, ACTION_VERB, formatValue } from "./format";
import { renderCardBody } from "./card";
import { driftPageBudget, renderDriftPanels } from "./drift";
import { moduleCount, modulesPageBudget, renderModulesPanels } from "./modules";
import { type Budget, pageBudget } from "./longvalue";
import { type OutputEntry, type OutputsBudget, layoutOutputs, outputsPageBudget, renderOutputsPanel } from "./outputs";
import { INLINE_VALUE_BUDGET, SENSITIVE_MARK, attrLine, renderAddress, renderAttrRow, renderChips, sr } from "./rows";
import { ERRORED_WITHOUT_CHANGES, otherParts, workspaceChanges, workspaceSentence } from "./markdown";
import { CLIENT_SCRIPT, CLIENT_SCRIPT_MODULES } from "./client";
import {
  TALLY_ACTIONS,
  attrCounts,
  forcesReplacement,
  groupByModule,
  isDestructive,
  layoutChanges,
  moduleTitle,
  type ModuleGroup,
  type Placed,
  type Tally,
  type TypeGroup,
} from "./groups";
import { MODULES_STYLESHEET, STYLESHEET, UNMASKED_STYLESHEET } from "./theme";

export interface HtmlOptions {
  /** Document title; defaults to "Terraform plan". */
  title?: string;
  /** Colour theme the report opens with; the reader can switch in the page. */
  theme?: Skin;
  /** Tool version stamped into the footer. */
  version?: string;
}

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

/**
 * What a report drawn with sensitive values shown says before anything else:
 * a row of the top bar, which stays in view while the page scrolls, saying
 * what it holds, how each such value is marked and who may read it.
 */
const UNMASKED_BANNER =
  `<div class="unmasked" role="note"><strong>This report shows sensitive values unmasked.</strong> ` +
  `Values terraform marked sensitive are shown as they are, each marked ${SENSITIVE_MARK}. ` +
  `Keep it where only the people allowed to see those secrets can open it: never in a workflow artifact, a pull request or public hosting.</div>`;

/* ------------------------------------------------------------------ *
 * resources
 * ------------------------------------------------------------------ */

/** Lowercase blob the client side search matches against. */
function searchIndex(res: ResourceChange): string {
  const parts: string[] = [res.address, res.type, res.name, res.module, res.provider, res.action];
  for (const attr of res.attrs.slice(0, 80)) {
    parts.push(attr.path);
    // A sensitive value an unmasked report shows is drawn in its row only,
    // never copied into an attribute.
    for (const value of [attr.beforeSensitive ? undefined : attr.before, attr.afterSensitive ? undefined : attr.after]) {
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

/** Paths a folded-repeats line names before it trails off. */
const FOLD_NOTE_PATHS = 3;

/** "+2 repeated changes folded (tags.CostCenter, tags_all.CostCenter)", shown while folding is on. */
function renderFoldNote(folded: readonly AttrChange[]): string {
  const n = folded.length;
  const paths = folded.slice(0, FOLD_NOTE_PATHS).map((attr) => attr.path);
  if (n > FOLD_NOTE_PATHS) paths.push("…");
  return `<div class="hidden-note rep-note">+${n} repeated change${n === 1 ? "" : "s"} folded (${e(paths.join(", "))})</div>`;
}

/** `~n +n -n` changed, added and removed attributes; zeroes are left out. */
function renderAttrCounts(res: ResourceChange): string {
  const counts = attrCounts(res);
  const parts = (
    [
      ["update", "~", counts.update],
      ["create", "+", counts.add],
      ["delete", "-", counts.remove],
    ] as const
  )
    .filter(([, , n]) => n > 0)
    .map(([cls, glyph, n]) => `<span class="c-${cls}">${glyph}${n}</span>`);
  return parts.length === 0 ? "" : `<span class="acnt">${parts.join("")}</span>`;
}

/**
 * An update whose every row belongs to a repeated change, with none cut off:
 * the "only repeated changes" chip, and the cards a repeated change's Mark
 * reviewed may mark. A replacement never qualifies.
 */
function onlyRepeatedChanges(res: ResourceChange, repeats: readonly number[] | undefined): boolean {
  if (res.action !== "update" || res.attrsTruncated || res.attrs.length === 0 || !repeats) return false;
  return res.attrs.every((_, i) => (repeats[i] ?? -1) >= 0);
}

/**
 * The Reviewed checkbox at the end of a Changes row. Its name carries the
 * address, so a list of form controls tells the rows apart; the word itself
 * is only a tooltip, as it would push long rows onto a second line. Hidden
 * until the client script has wired it (see `.rv-on` in the stylesheet).
 */
function renderReviewBox(res: ResourceChange): string {
  return `<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ${e(res.address)}"></label>`;
}

/**
 * One resource card. `kind` adds the provider and type to the summary, for
 * the list that is not grouped by type (data reads); in Changes the type
 * group already names the type. Drift draws rows of its own (drift.ts).
 *
 * `repeats` (Changes only) holds, per attribute row, the index of the
 * repeated change it belongs to or -1. The card lists those indexes in
 * `data-rep` for the List filter. On an update the rows are marked for
 * folding and one line stands in for them while folding is on; the markup is
 * the same either way. A replace never folds a row.
 *
 * `review` (Changes only) adds the Reviewed checkbox, and hands out the
 * card's mark.
 *
 * `page` is the page's budget for long values, which the cards draw from in
 * document order.
 */
function renderResource(
  res: ResourceChange,
  anchor: string,
  open: boolean,
  kind = false,
  repeats?: readonly number[],
  review?: ReviewIds,
  page?: Budget,
): string {
  const flags: string[] = [];
  if (forcesReplacement(res)) flags.push(`<span class="flag flag-forces">forces replacement</span>`);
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

  const repeatOf = (i: number) => repeats?.[i] ?? -1;
  // Only an update folds. A replacement is never only a repeated change, and
  // the row that forces it, or the reason it has none, must stay in view: its
  // rows still count toward the patterns, and List finds the card.
  const folds = (i: number) => res.action === "update" && repeatOf(i) >= 0;
  const folded = res.attrs.filter((_, i) => folds(i));
  const patterns = [...new Set(res.attrs.map((_, i) => repeatOf(i)).filter((p) => p >= 0))].sort((a, b) => a - b);
  // A truncated list may hide rows that are not repeated.
  const onlyRepeated = onlyRepeatedChanges(res, repeats);

  // What a review mark is taken on is the card as drawn with no row folded:
  // which rows fold depends on the other resources. View state (layout,
  // wrapping, open folds) lives in the browser and never reaches it.
  const card = renderCardBody(
    res,
    res.attrs.map((_, i) => folds(i)),
    folded.length > 0 ? renderFoldNote(folded) : "",
    page,
  );
  const body = `<div class="res-body cb">${card.html}</div>`;
  const rv = review
    ? ` data-rv="${e(review.mark(anchor, () => cardFingerprint([res.address, res.action, flags.join(""), ...card.fingerprint])))}"`
    : "";

  return [
    `<details class="res res-${res.action}" id="${e(anchor)}" data-action="${e(res.action)}" data-search="${e(searchIndex(res))}"` +
      `${patterns.length > 0 ? ` data-rep="${patterns.join(" ")}"` : ""}${rv}${open ? " open" : ""}>`,
    `<summary>`,
    `<span class="chev">▶</span>`,
    `<span class="tag tag-${res.action}">${e(ACTION_GLYPH[res.action])} ${e(ACTION_TITLE[res.action])}</span>`,
    renderAddress(res),
    renderChips(res, onlyRepeated),
    flags.join(""),
    renderAttrCounts(res),
    kind ? `<span class="kind">${e(res.provider)}${res.provider && res.type ? " · " : ""}${e(res.type)}</span>` : "",
    review ? renderReviewBox(res) : "",
    `</summary>`,
    body,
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

/**
 * The counts under the workspace title, which double as the Changes tab's
 * action filters. A count the Changes list holds cards for carries the filter
 * it toggles; "to read" carries the tab that lists reads, when there is one.
 * The client turns those into buttons, so a page without the script shows
 * plain text and no dead control. A zero, reads with no tab and an action
 * whose cards were all cut by `max-resources` stay text either way.
 */
function renderStats(ws: WorkspaceReport, readsTab: boolean): string {
  const counts = ws.counts;
  // Data source reads never sit among the changes: their count opens their tab.
  const listed = new Set(ws.resources.map((res) => res.action));
  const control = (action: CountedAction): string => {
    if (counts[action] === 0) return "";
    if (action === "read") return readsTab ? ` data-open-tab="data-reads"` : "";
    return listed.has(action) ? ` data-filter="${action}"` : "";
  };
  const items = COUNTED_ACTIONS.filter((action) => action !== "read" || counts.read > 0).map((action) => {
    const n = counts[action];
    return [
      `<div class="stat stat-${action}${n === 0 ? " is-zero" : ""}"${control(action)}>`,
      `<span class="glyph">${e(ACTION_GLYPH[action])}</span>`,
      `<b>${n}</b>`,
      `<span>${e(ACTION_VERB[action])}</span>`,
      `</div>`,
    ].join("");
  });
  // A row of zeros would read as no changes. Reads have their own count above.
  const others = totalChanges(counts) === 0 ? otherParts([{ ...ws, counts: emptyCounts() }]) : [];
  const rest = others.map(({ count, text }) => `<div class="stat"><b>${count}</b><span>${e(text)}</span></div>`);
  return `<div class="stats">${[...items, ...rest].join("")}</div>`;
}

/** Group by modes, in toolbar order; the page is rendered grouped by the first. */
const GROUP_MODES = [
  ["module", "Module › type"],
  ["type", "Type"],
  ["action", "Action"],
  ["flat", "Flat"],
] as const;

/** Expand to levels, in toolbar order. */
const EXPAND_LEVELS = [
  ["modules", "Modules"],
  ["types", "Types"],
  ["resources", "Resources"],
  ["attributes", "Attributes"],
] as const;

/** A labelled row of toggle buttons; `pressed` is the value shown as current, if any. */
function renderSegmented(label: string, attr: string, options: readonly (readonly [string, string])[], pressed: string): string {
  const buttons = options
    .map(
      ([value, text]) =>
        `<button type="button" ${attr}="${value}" aria-pressed="${value === pressed}">${e(text)}</button>`,
    )
    .join("");
  // The visible label is for the eye; the group carries the same name for a
  // screen reader, which would otherwise read it twice.
  return (
    `<span class="seg-wrap"><span class="seg-label" aria-hidden="true">${e(label)}</span>` +
    `<span class="seg" role="group" aria-label="${e(label)}">${buttons}</span></span>`
  );
}

/**
 * Repeated rows start folded, as the design draws the toggle. Nothing goes
 * missing: the Repeated changes card shows each of them once, and every card
 * that folds one says so.
 */
const FOLD_REPEATED_BY_DEFAULT = true;

function renderToolbar(repeated: boolean): string {
  // The action filters are the counts under the workspace title (renderStats),
  // and Expand to's Attributes and Modules open and close every fold.
  return [
    `<div class="toolbar">`,
    `<input type="search" class="search" placeholder="Filter by address, type or attribute…" aria-label="Filter resources">`,
    `<div class="views">`,
    renderSegmented("Group by", "data-group", GROUP_MODES, "module"),
    // The page opens in the default fold, which is none of these levels.
    renderSegmented("Expand to", "data-level", EXPAND_LEVELS, ""),
    // Hide reviewed shares a group with Fold repeated changes, which keeps
    // the toolbar to two rows. Screen only: paper prints every card.
    `<span class="seg${repeated ? "" : " rv-ui"}">`,
    repeated
      ? `<button type="button" class="fold-btn js-fold" aria-pressed="${FOLD_REPEATED_BY_DEFAULT}">Fold repeated changes</button>`
      : "",
    `<button type="button" class="fold-btn js-hide-rv rv-ui" aria-pressed="false">Hide reviewed</button></span>`,
    `</div>`,
    // Names the repeated change a List button filtered down to; the client
    // fills it in from that change's row.
    repeated
      ? `<div class="rep-active" role="status" hidden><span class="rep-active-label">Only resources with</span>` +
        `<code class="rep-active-what"></code><button type="button" class="icon-btn js-rep-clear">Clear</button></div>`
      : "",
    `</div>`,
  ].join("");
}

/** `+12 ~73 ±2` for a group summary, zeroes left out, each read out with its verb. */
function renderTally(t: Tally): string {
  const parts = TALLY_ACTIONS.filter((action) => t[action] > 0).map(
    (action) => `<span class="c-${action}">${e(ACTION_GLYPH[action])}${t[action]}${sr(` ${ACTION_VERB[action]}`)}</span>`,
  );
  return parts.length === 0 ? "" : `<span class="mini">${parts.join("")}</span>`;
}

/**
 * The one-line summary of a module or type group: name, size, counts per
 * action and an optional hint. Its text is also the group's accessible name,
 * e.g. "module.eks 87 resources +12 to add ~73 to change".
 */
function renderGroupSummary(name: string, size: number, t: Tally, hint: string, toggle = false): string {
  return [
    `<summary class="grp-sum">`,
    `<span class="chev">▶</span>`,
    `<span class="grp-name">${e(name)}</span>`,
    `<span class="badge">${size}${sr(size === 1 ? " resource" : " resources")}</span>`,
    renderTally(t),
    hint ? `<span class="hint">${e(hint)}</span>` : "",
    // Review progress, which the client keeps current; nothing is reviewed
    // until it has read the reader's marks.
    `<span class="rv-n rv-ui">0 of ${size} reviewed</span>`,
    toggle ? renderModuleToggle(name) : "",
    `</summary>`,
  ].join("");
}

/**
 * Marks every resource of a module reviewed; once all are, it reads
 * "Reviewed", pressed, and clears the whole module. The client swaps the label.
 */
function renderModuleToggle(name: string): string {
  return (
    `<button type="button" class="icon-btn rv-tog rv-mod rv-ui" aria-pressed="false">` +
    `<span class="rv-bl">Mark module reviewed</span>${sr(` ${name}`)}</button>`
  );
}

function renderTypeGroup(group: TypeGroup, repeat: RepeatMatch, page: Budget, review: ReviewIds): string {
  const cards = group.members
    .map((p) => renderResource(p.res, p.anchor, p.open, false, repeat.rows[p.index], review, page))
    .join("");
  const typeHint = group.typeHint === undefined ? "" : ` data-type-hint="${e(group.typeHint)}"`;
  return [
    `<details class="grp grp-type" id="${e(group.id)}" data-type="${e(group.type)}"${typeHint}${group.open ? " open" : ""}>`,
    renderGroupSummary(group.type, group.members.length, group.tally, group.hint),
    `<div class="grp-body">${cards}</div>`,
    `</details>`,
  ].join("");
}

function renderModuleGroup(group: ModuleGroup, repeat: RepeatMatch, page: Budget, review: ReviewIds): string {
  return [
    `<details class="grp grp-mod" id="${e(group.id)}"${group.open ? " open" : ""}>`,
    renderGroupSummary(moduleTitle(group.module), group.size, group.tally, "", true),
    `<div class="grp-body">${group.types.map((type) => renderTypeGroup(type, repeat, page, review)).join("")}</div>`,
    `</details>`,
  ].join("");
}

/** Data source reads: a heading per module and the cards under it, nothing folded. */
function renderModuleGroups(placed: readonly Placed[], page: Budget): string {
  return groupByModule(placed.map((p) => ({ module: p.res.module, p })))
    .map(([moduleName, members]) => {
      const cards = members.map(({ p }) => renderResource(p.res, p.anchor, p.open, true, undefined, undefined, page)).join("");
      return `<div class="module" data-module="${e(moduleName)}"><h3>${e(moduleTitle(moduleName))}</h3>${cards}</div>`;
    })
    .join("");
}

/** "A", "A and B", "A, B and C". */
function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function renderChangesPanel(ws: WorkspaceReport, layout: WorkspaceLayout, page: Budget, review: ReviewIds): string {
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
    const see = elsewhere.length > 0 ? ` See ${listText(elsewhere)}.` : "";
    const changes = workspaceChanges(ws);
    const message =
      ws.errored && changes === undefined
        ? `${ERRORED_WITHOUT_CHANGES}${see}`
        : elsewhere.length > 0 || ws.other
          ? `No resource changes${ws.other ? `: ${changes}` : ""}.${see}`
          : ws.hasChanges
            ? "No resource changes, but applying this plan changes something that this report does not list."
            : "No changes. Infrastructure matches the configuration.";
    // A plan that errored is not done, whatever it lists.
    const tick = ws.errored ? "" : `<div class="big">✓</div>`;
    return `<div class="empty">${tick}<div>${e(message)}</div></div>`;
  }
  return (
    renderToolbar(layout.repeat.patterns.length > 0) +
    renderRepeatedCard(ws, layout.repeat) +
    `<div class="tree">${layout.groups.map((group) => renderModuleGroup(group, layout.repeat, page, review)).join("")}</div>` +
    `<div class="no-results">No resources match the current filter.</div>` +
    // Shown instead when cards do match, but Hide reviewed hides every one.
    `<div class="rv-empty rv-ui" hidden>Every resource that matches is reviewed and hidden. ` +
    `<button type="button" class="icon-btn js-show-rv">Show reviewed</button></div>`
  );
}

/* ------------------------------------------------------------------ *
 * repeated changes
 * ------------------------------------------------------------------ */

/** Rows of the Repeated changes card shown before the rest fold into "+N more". */
const REPEAT_VISIBLE = 5;

/** Fit `before → after` into a character budget, eliding the longer side first. */
function fitInline(before: string, after: string, budget: number): [string, string] {
  if (before.length + after.length <= budget) return [before, after];
  const half = Math.floor(budget / 2);
  if (before.length <= half) return [before, truncate(after, budget - before.length)];
  if (after.length <= half) return [truncate(before, budget - after.length), after];
  return [truncate(before, half), truncate(after, budget - half)];
}

/**
 * Characters of each value the card draws behind a line it had to cut. The
 * long form exists once per repeated change, not once per resource.
 */
const WHOLE_VALUE_LIMIT = 20000;

/** A repeated change as an attribute row, and its one-line form in the card. */
function repeatLine(change: RepeatedChange): { attr: AttrChange; line: string; cut: boolean } {
  // A pattern never holds a sensitive or unknown value (see repeated.ts).
  const attr: AttrChange = {
    path: change.path,
    segments: [],
    kind: change.kind,
    before: change.before,
    after: change.after,
    beforeSensitive: false,
    afterSensitive: false,
    unknown: false,
    forcesReplacement: false,
  };
  // Always one line, in the inline budget of an attribute row; a value it had
  // to cut is drawn in full, as the cards draw it, behind a disclosure.
  const before = change.kind === "add" ? "" : formatValue(change.before);
  const after = change.kind === "remove" ? "" : formatValue(change.after);
  const [shortBefore, shortAfter] = fitInline(before, after, INLINE_VALUE_BUDGET);
  return {
    attr,
    line: attrLine(attr, shortBefore, shortAfter, " rep-line"),
    cut: shortBefore !== before || shortAfter !== after,
  };
}

/**
 * Mark reviewed on a repeated change. It marks only the resources whose
 * changes are all repeated ones (the "only repeated changes" cards): marking
 * a card that also changes something else would let Hide reviewed hide that
 * other change before anyone read it. So the label says how many it covers
 * when that is not all of them, and with none there is nothing to press.
 */
function renderRepeatMark(change: RepeatedChange, index: number, resources: number, eligible: number): string {
  const others = resources - eligible;
  if (eligible === 0) {
    return `<span class="rep-skip rv-ui">${resources === 1 ? "It has" : `All ${resources} have`} other changes</span>`;
  }
  const label = others === 0 ? "Mark reviewed" : `Mark ${eligible} of ${resources} reviewed`;
  return [
    `<button type="button" class="icon-btn rv-tog rv-pat rv-ui" data-rep-mark="${index}" aria-pressed="false">`,
    `<span class="rv-bl">${label}</span>`,
    sr(` the ${eligible === 1 ? "resource" : `${eligible} resources`} that only change ${change.path} and other repeated changes`),
    `</button>`,
    others > 0 ? `<span class="rep-skip rv-ui">${others} ha${others === 1 ? "s" : "ve"} other changes</span>` : "",
  ].join("");
}

/**
 * One repeated change: its diff line once, how many resources and modules
 * share it, a List button that filters the Changes tab down to them, and
 * Mark reviewed. `alike` says another change in the card draws the same line;
 * `eligible` counts the resources Mark reviewed may mark.
 */
function renderRepeatRow(
  change: RepeatedChange,
  { attr, line, cut }: ReturnType<typeof repeatLine>,
  index: number,
  resources: number,
  modules: number,
  alike: boolean,
  eligible: number,
): string {
  let whole = "";
  if (cut) {
    const shown = [change.kind === "add" ? undefined : change.before, change.kind === "remove" ? undefined : change.after];
    const longer = shown.some(
      (value) =>
        value !== undefined &&
        formatValue(value, { pretty: true, expand: true, maxLength: Infinity }).length > WHOLE_VALUE_LIMIT,
    );
    const label = longer ? `First ${WHOLE_VALUE_LIMIT} characters` : "Whole value";
    // As the plan has it: two changes that differ never draw the same.
    whole = `<details class="rep-full"><summary>${label}</summary>${renderAttrRow(attr, false, WHOLE_VALUE_LIMIT)}</details>`;
  }
  const same = alike ? `<span class="rep-same">differs from a change shown alike</span>` : "";

  const plural = (n: number, word: string) => `<b>${n}</b> ${word}${n === 1 ? "" : "s"}`;
  return [
    `<div class="rep-row">`,
    `<div class="rep-diff">${line}${same}${whole}</div>`,
    `<span class="rep-n">${plural(resources, "resource")} · ${plural(modules, "module")}</span>`,
    `<span class="rep-acts">`,
    `<button type="button" class="icon-btn rep-list js-rep-list" data-rep-list="${index}" aria-pressed="false">`,
    `List${sr(` the ${resources} resources changing ${change.path}`)}</button>`,
    renderRepeatMark(change, index, resources, eligible),
    `</span>`,
    `</div>`,
  ].join("");
}

/**
 * What the Repeated changes card is, in the terms repeated.ts matches on: an
 * attribute change on at least `threshold` updates or replaces (creates and
 * destroys never join), each listed once. The resources keep their cards in
 * the plan below; only updates fold the rows out (a replace never does). The
 * toggle is named only where the script, which works it, has run.
 */
function repeatedCardSentence(threshold: number): string {
  return (
    `Attribute changes made the same way to ${e(String(threshold))} or more updated or replaced resources, shown once. ` +
    `The resources stay in the plan below<span class="dv-js">; while Fold repeated changes is on, the cards of updates leave these rows out</span>.`
  );
}

/** The card at the top of Changes listing each repeated change once; nothing when there are none. */
function renderRepeatedCard(ws: WorkspaceReport, repeat: RepeatMatch): string {
  const n = repeat.patterns.length;
  if (n === 0) return "";
  const lines = repeat.patterns.map(({ change }) => repeatLine(change));
  // Changes that differ only past the cut draw the same line; each says so.
  const drawn = new Map<string, number>();
  for (const { line } of lines) drawn.set(line, (drawn.get(line) ?? 0) + 1);
  const rows = repeat.patterns.map(({ change, members }, i) => {
    const shape = lines[i] ?? repeatLine(change);
    const modules = new Set(members.map((r) => ws.resources[r]?.module ?? "")).size;
    const eligible = members.filter((r) => {
      const res = ws.resources[r];
      return res !== undefined && onlyRepeatedChanges(res, repeat.rows[r]);
    }).length;
    return renderRepeatRow(change, shape, i, members.length, modules, (drawn.get(shape.line) ?? 0) > 1, eligible);
  });
  // "+1 more" would take as much room as the row it hides.
  const shown = rows.length > REPEAT_VISIBLE + 1 ? REPEAT_VISIBLE : rows.length;
  const capped = ws.resourcesTruncated
    ? `<p class="rep-cap">Counted over the ${ws.resources.length} resources listed here, of ${ws.resourcesTruncated.total} in the plan.</p>`
    : "";
  // A view of the plan rather than a part of it: the label says so in words,
  // and the stylesheet draws the card apart from the groups below.
  return [
    `<details class="rep-card" open>`,
    `<summary class="rep-sum">`,
    `<span class="chev">▶</span>`,
    `<span class="rep-kicker">Summary</span>`,
    `<span class="rep-title">Repeated changes</span>`,
    `<span class="badge">${n}${sr(n === 1 ? " change" : " changes")}</span>`,
    `<span class="hint rep-hint">${repeatedCardSentence(ws.repeatThreshold)}</span>`,
    `</summary>`,
    `<div class="rep-body">${capped}${rows.slice(0, shown).join("")}`,
    shown < rows.length
      ? `<details class="rep-more"><summary>+${rows.length - shown} more</summary>${rows.slice(shown).join("")}</details>`
      : "",
    `</div>`,
    `</details>`,
  ].join("");
}

function dataReadsTotal(ws: WorkspaceReport): number {
  const listed = (ws.dataReads ?? []).length;
  return listed === 0 ? 0 : Math.max(listed, ws.counts.read);
}

function renderDataReads(ws: WorkspaceReport, reads: readonly Placed[], page: Budget): string {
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
    renderModuleGroups(reads, page),
    `</section>`,
  ].join("");
}

/* ------------------------------------------------------------------ *
 * anchors and group ids
 * ------------------------------------------------------------------ */

/** Every card of a workspace with its anchor, per tab. */
interface Placement {
  /** Module order: the order the Changes tab assigns anchors in. */
  changes: Placed[];
  drift: Placed[];
  /** Module order, like changes. */
  reads: Placed[];
}

/** Placement plus the module › type groups and the repeated rows of the Changes tab. */
interface WorkspaceLayout extends Placement {
  groups: ModuleGroup[];
  repeat: RepeatMatch;
}

/**
 * Give every card its anchor, in exactly the order the flat module list of
 * earlier versions did (Changes in module order, then drift, then data reads),
 * so a link copied from an older report still lands on the same card. The
 * module › type fold reorders cards inside a module, so anchors are handed out
 * here, before anything is rendered, and never while rendering.
 */
function placeResources(ws: WorkspaceReport, taken: Set<string>): Placement {
  // Destroys and replaces are opened on arrival, but only while there are few
  // enough of them for the page to stay scannable.
  const destructive = ws.resources.filter((res) => isDestructive(res.action)).length;
  const expandDestructive = destructive > 0 && destructive <= AUTO_EXPAND_LIMIT;

  const indexed = ws.resources.map((res, index) => ({ module: res.module, res, index }));
  const changes = groupByModule(indexed).flatMap(([, members]) =>
    members.map(({ res, index }) => ({
      res,
      index,
      anchor: anchorFor(ws.slug, res.address, taken),
      open: expandDestructive && isDestructive(res.action),
    })),
  );
  const drift = ws.drift.map((res, index) => ({
    res,
    index,
    anchor: anchorFor(`${ws.slug}-drift`, res.address, taken),
    open: false,
  }));
  // Same anchors these cards had when they were listed among the changes.
  const reads = (ws.dataReads ?? []).map((res, index) => ({ module: res.module, res, index }));
  const readsPlaced =
    dataReadsTotal(ws) === 0
      ? []
      : groupByModule(reads).flatMap(([, members]) =>
          members.map(({ res, index }) => ({ res, index, anchor: anchorFor(ws.slug, res.address, taken), open: false })),
        );
  return { changes, drift, reads: readsPlaced };
}

/**
 * Lay out every workspace. Group ids are claimed only after every card in the
 * document has its anchor, so adding the groups cannot move an anchor.
 */
function layoutWorkspaces(workspaces: readonly WorkspaceReport[], taken: Set<string>): WorkspaceLayout[] {
  const placements = workspaces.map((ws) => placeResources(ws, taken));
  return placements.map((placement, i) => {
    const ws = workspaces[i]!;
    return {
      ...placement,
      groups: layoutChanges(placement.changes, (base) => anchorFor(ws.slug, base, taken)),
      repeat: matchRepeated(ws.resources, ws.repeated ?? []),
    };
  });
}

/* ------------------------------------------------------------------ *
 * risk banner and outline
 * ------------------------------------------------------------------ */

/** Destroys and replaces linked from the banner before the rest fold into "+N more". */
const RISK_LINKS = 3;

/** Same format the client script writes: `#<workspace>/<tab>[/<anchor>]`. */
function hashFor(slug: string, tab: SectionTab, anchor: string): string {
  return `#${encodeURIComponent(slug)}/${tab}/${encodeURIComponent(anchor)}`;
}

function renderRiskBanner(ws: WorkspaceReport, changes: readonly Placed[]): string {
  const total = ws.counts.delete + ws.counts.replace;
  if (total === 0) return "";
  // Plan order, which puts destroys first.
  const listed = changes.filter((p) => isDestructive(p.res.action)).sort((a, b) => a.index - b.index);
  const links = listed
    .slice(0, RISK_LINKS)
    .map((p) => `<a class="risk-link js-jump" href="${e(hashFor(ws.slug, "changes", p.anchor))}">${e(p.res.address)}</a>`);
  if (listed.length > RISK_LINKS) links.push(`<span class="risk-more">+${listed.length - RISK_LINKS} more</span>`);
  return [
    `<div class="banner danger risk">`,
    `<div class="risk-text"><strong>${total} resource(s) will be destroyed or replaced.</strong> Review the highlighted entries before approving.</div>`,
    links.length > 0 ? `<div class="risk-list">${links.join(`<span class="risk-sep" aria-hidden="true">·</span>`)}</div>` : "",
    listed.length > 0
      ? `<button type="button" class="icon-btn risk-only js-only-risky">Show only these ${listed.length}</button>`
      : "",
    `</div>`,
  ].join("");
}

/** Red and purple counts on an outline node that holds destroys or replaces. */
function renderMarkers(t: Tally): string {
  return (["replace", "delete"] as const)
    .filter((action) => t[action] > 0)
    .map(
      (action) =>
        `<span class="ol-mark c-${action}">${e(ACTION_GLYPH[action])}${t[action]}${sr(` ${ACTION_VERB[action]}`)}</span>`,
    )
    .join("");
}

/**
 * One outline node. With the script running it reads "6/24", spoken as
 * "6 of 24 resources reviewed"; the client keeps the first number current.
 */
function renderOutlineLink(target: string, name: string, size: number, t: Tally): string {
  return (
    `<button type="button" class="ol-link" data-target="${e(target)}">` +
    `<span class="ol-name">${e(name)}</span>${renderMarkers(t)}` +
    `<span class="ol-rv rv-ui">0<span aria-hidden="true">/</span><span class="sr"> of</span></span>` +
    `<span class="ol-n">${size}${sr(size === 1 ? " resource" : " resources")}</span>` +
    `<span class="sr rv-ui"> reviewed</span></button>`
  );
}

/**
 * Module › type tree of one workspace's Changes tab. Each node jumps to its
 * group; a module's types fold like the module group does on arrival.
 */
function renderOutline(ws: WorkspaceReport, groups: readonly ModuleGroup[], shown: boolean): string {
  if (groups.length === 0) return "";
  const modules = groups
    .map((group) => {
      const name = moduleTitle(group.module);
      const types = group.types
        .map((type) => `<li>${renderOutlineLink(type.id, type.type, type.members.length, type.tally)}</li>`)
        .join("");
      return [
        `<li class="ol-mod">`,
        `<div class="ol-row">`,
        `<button type="button" class="ol-toggle" aria-expanded="${group.open}" aria-label="Types in ${e(name)}"><span class="chev">▶</span></button>`,
        renderOutlineLink(group.id, name, group.size, group.tally),
        `</div>`,
        `<ul class="ol-types"${group.open ? "" : " hidden"}>${types}</ul>`,
        `</li>`,
      ].join("");
    })
    .join("");
  return `<nav class="outline" data-ws="${e(ws.slug)}" aria-label="Outline"${shown ? "" : " hidden"}><ul>${modules}</ul></nav>`;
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

/** Panels that do not open with a heading of their own, and get one where there are no tabs to name them. */
const UNHEADED_TABS: ReadonlySet<SectionTab> = new Set(["changes", "outputs", "providers"]);

/** Shown by the stylesheet when the script was off or refused; see `UNSCRIPTED` in theme.ts. */
const NO_SCRIPT_NOTE =
  `<p class="banner ns"><strong>This page's script did not run.</strong> The whole plan is below, one section after another. ` +
  `Tabs, filters, review marks and links within the page need scripts to be allowed.</p>`;

const tabId = (slug: string, tab: SectionTab) => `${slug}--tab-${tab}`;
const panelId = (slug: string, tab: SectionTab) => `${slug}--panel-${tab}`;

/** The `<main>` element, which the skip link moves focus to. */
const MAIN_ID = "main";

/** Ids of the page chrome, outside any workspace. */
const FIXED_IDS = ["ws-picker", "skin-select", "theme-toggle", MAIN_ID];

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

/**
 * Review progress next to the workspace title: the count, Mark plan
 * reviewed, and below the sidebar's breakpoint, where the Review box goes,
 * Next unreviewed, Destructive first and Clear all marks. The client fills
 * in the count and labels.
 */
function renderReviewHead(total: number, risky: number): string {
  return [
    `<div class="rv-head rv-ui">`,
    `<span class="rv-count"><b class="rv-d">0</b> of ${total} reviewed</span>`,
    `<button type="button" class="icon-btn js-rv-next rv-narrow">Next unreviewed</button>`,
    risky > 0 ? `<button type="button" class="icon-btn js-rv-risky rv-narrow">Destructive first</button>` : "",
    `<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark plan reviewed</span></button>`,
    `<button type="button" class="link-btn js-rv-reset rv-narrow" disabled>Clear all marks</button>`,
    `</div>`,
  ].join("");
}

function renderWorkspace(
  ws: WorkspaceReport,
  layout: WorkspaceLayout,
  outputs: readonly OutputEntry[],
  meta: ReportMeta,
  page: Budget,
  outputsBudget: OutputsBudget,
  driftPanel: string,
  modulesPanel: string,
  review: ReviewIds,
): string {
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
  banners.push(renderRiskBanner(ws, layout.changes));
  if (ws.resourcesTruncated) {
    banners.push(
      `<div class="banner">Showing ${ws.resourcesTruncated.shown} of ${ws.resourcesTruncated.total} changed resources. Raise <code>max-resources</code> to see the rest.</div>`,
    );
  }

  const sections: Record<SectionTab, { count: number; render: () => string }> = {
    changes: { count: totalChanges(ws.counts), render: () => renderChangesPanel(ws, layout, page, review) },
    // Counts changed outputs only, as every other count of outputs does; the
    // tab shows unchanged ones too, but only beside a change.
    outputs: { count: ws.outputs.length, render: () => renderOutputsPanel(ws, outputs, outputsBudget) },
    drift: { count: ws.drift.length, render: () => driftPanel },
    // Only with a modules.json given at generation time: the plan's
    // configuration alone never adds the tab. Counts the plan's modules,
    // listed or not; rows only in the base file are counted apart, in the tab.
    modules: { count: modulesPanel === "" ? 0 : moduleCount(ws.modules!), render: () => modulesPanel },
    // Like Changes, the tab counts every read in the plan, so it matches the
    // "to read" stat even when the list was capped; an empty list hides it.
    "data-reads": { count: dataReadsTotal(ws), render: () => renderDataReads(ws, layout.reads, page) },
    providers: { count: (ws.providers ?? []).length, render: () => renderProvidersPanel(ws) },
  };

  const foldRepeated = FOLD_REPEATED_BY_DEFAULT && layout.repeat.patterns.length > 0;

  // An empty section gets neither a tab nor a panel. Changes always exists, so
  // a link to a tab this plan does not have still lands somewhere. Modules
  // exists whenever it has a row: one only in the base file is a row, but no
  // module of this plan, so the tab may count 0.
  const shown = SECTION_TABS.filter((tab) => tab === "changes" || (tab === "modules" ? modulesPanel !== "" : sections[tab].count > 0));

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

  const changes = sections.changes.render();
  const panels = shown
    .map(
      (tab) =>
        (UNHEADED_TABS.has(tab) ? `<h2 class="ns ns-h">${e(SECTION_LABELS[tab])} (${sections[tab].count})</h2>` : "") +
        // Repeated rows fold with one class on the Changes panel, which the
        // toolbar's toggle switches; the cards render the same either way.
        `<div class="tabpanel${tab === "changes" && foldRepeated ? " fold-rep" : ""}" role="tabpanel" id="${e(panelId(ws.slug, tab))}" aria-labelledby="${e(tabId(ws.slug, tab))}"` +
        ` data-panel="${tab}" tabindex="0">${tab === "changes" ? changes : sections[tab].render()}</div>`,
    )
    .join("");

  // Only Changes cards are reviewed. The key's digest fallback reads the
  // panel as rendered, masked, so it changes whenever what a reader sees does,
  // but for a secret.
  const reviewable = layout.changes.length > 0;
  const key = reviewable ? ` data-rv-key="${e(review.key(() => reviewKey(meta, ws.slug, () => changes)))}"` : "";
  const risky = layout.changes.filter((p) => isDestructive(p.res.action)).length;

  return [
    `<section class="ws" data-ws="${e(ws.slug)}" data-filter="all"${key}>`,
    `<div class="ws-head"><h1>${e(ws.label)}</h1>${reviewable ? renderReviewHead(layout.changes.length, risky) : ""}<div class="sub">${sub.join("")}</div></div>`,
    renderStats(ws, shown.includes("data-reads")),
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
        `<option value="${e(ws.slug)}">${e(ws.label)} — ${e(workspaceSentence(ws))}</option>`,
    )
    .join("");
  return [
    `<div class="ws-picker-wrap">`,
    `<label for="ws-picker">Workspace</label>`,
    `<select class="ws-picker" id="ws-picker">${options}</select>`,
    `</div>`,
  ].join("");
}

/**
 * Outline of the selected workspace, one tree per workspace; the client shows
 * the one that matches the workspace on screen.
 */
function renderOutlineBox(workspaces: readonly WorkspaceReport[], layouts: readonly WorkspaceLayout[]): string {
  const trees = workspaces.map((ws, i) => renderOutline(ws, layouts[i]?.groups ?? [], i === 0)).join("");
  if (trees === "") return "";
  const first = layouts[0]?.groups.length ?? 0;
  return [
    `<div class="outline-box"${first === 0 ? " hidden" : ""}>`,
    `<div class="ol-head"><h2>Outline</h2><span class="ol-sub">module › type</span></div>`,
    `<input type="search" class="ol-filter" placeholder="Filter outline…" aria-label="Filter outline">`,
    trees,
    `<p class="ol-note">Red and purple counts mark groups that destroy or replace.</p>`,
    `</div>`,
  ].join("");
}

/**
 * Review progress of one workspace's Changes tab: count, bar, modules done,
 * the ways to the next thing to review, and marking or clearing the whole
 * plan. One box per workspace with changes; the client shows the one of the
 * workspace on screen and keeps every number current.
 */
function renderReviewPanel(ws: WorkspaceReport, layout: WorkspaceLayout, shown: boolean): string {
  const total = layout.changes.length;
  if (total === 0) return "";
  const risky = layout.changes.filter((p) => isDestructive(p.res.action)).length;
  const modules = layout.groups.length;
  return [
    `<div class="rv-box rv-ui" data-ws="${e(ws.slug)}"${shown ? "" : " hidden"}>`,
    `<div class="rv-top"><h2>Review</h2><span class="rv-count"><b class="rv-d">0</b> of ${total} reviewed</span></div>`,
    `<progress class="rv-bar" max="${total}" value="0" aria-label="Review progress"></progress>`,
    `<p class="rv-mods">0 of ${modules} module${modules === 1 ? "" : "s"} fully reviewed</p>`,
    `<div class="rv-acts">`,
    `<button type="button" class="icon-btn js-rv-next">Next unreviewed<span class="kbd kb-hint" aria-hidden="true">n</span></button>`,
    risky > 0 ? `<button type="button" class="icon-btn js-rv-risky">Destructive first</button>` : "",
    `</div>`,
    `<button type="button" class="icon-btn rv-tog js-rv-plan" aria-pressed="false"><span class="rv-bl">Mark entire plan reviewed</span></button>`,
    `<p class="rv-note">`,
    risky > 0 ? `Asks to confirm while a destroy or replace is unreviewed (<span class="rv-dn">${risky}</span> now). ` : "",
    `<button type="button" class="link-btn js-rv-reset" disabled>Clear all marks</button>`,
    `</p>`,
    `</div>`,
  ].join("");
}

/**
 * The workspace list, when there is more than one, the review progress and
 * the outline. None of them fits below 900px, where a select replaces the
 * list, the progress moves next to the workspace title and the outline goes.
 */
function renderSidebar(workspaces: WorkspaceReport[], layouts: readonly WorkspaceLayout[]): string {
  const review = workspaces.map((ws, i) => renderReviewPanel(ws, layouts[i]!, i === 0)).join("");
  const below = review + renderOutlineBox(workspaces, layouts);
  if (workspaces.length < 2) return below === "" ? `<div></div>` : `<aside class="sidebar">${below}</aside>`;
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
  return `<aside class="sidebar"><h2>Workspaces (${workspaces.length})</h2><nav aria-label="Workspaces">${links}</nav>${below}</aside>`;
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

type Shortcut = readonly [readonly string[], string];

/** Single-key shortcuts of the Changes tab, as the legend lists them. */
const SHORTCUTS: readonly Shortcut[] = [
  [["j", "k"], "next / previous resource"],
  [["[", "]"], "previous / next module"],
  [["o"], "open or close"],
  [["v"], "mark reviewed"],
  [["Shift", "v"], "mark module reviewed"],
  [["n"], "next unreviewed"],
  [["/"], "filter"],
];

/** The Outputs tab's: there, j and k move between outputs and nothing else acts. */
const OUTPUT_SHORTCUTS: readonly Shortcut[] = [[["j", "k"], "next / previous output, in the Outputs tab"]];

/** The Drift tab's: there, j and k move between drifted resources and o opens one. */
const DRIFT_SHORTCUTS: readonly Shortcut[] = [
  [["j", "k"], "next / previous drifted resource, in the Drift tab"],
  [["o"], "open or close the current drifted resource"],
];

/**
 * The shortcut legend with its on/off switch (WCAG 2.1.4: single-key
 * shortcuts must be possible to turn off; `/` also shadows Firefox's quick
 * find), and the live region that reads out review progress. Once per page,
 * listing the shortcuts of the tabs the page has. Shown by the script, with
 * review (Changes), an Outputs table or drift rows.
 */
function renderKeys(changes: boolean, outputs: boolean, drift: boolean): string {
  const list = [...(changes ? SHORTCUTS : []), ...(outputs ? OUTPUT_SHORTCUTS : []), ...(drift ? DRIFT_SHORTCUTS : [])];
  const items = list
    .map(([keys, what]) => {
      const glyphs = keys.map((key) => `<span class="kbd">${e(key)}</span>`).join(keys[0] === "Shift" ? " + " : " / ");
      return `<li>${glyphs} ${e(what)}</li>`;
    })
    .join("");
  const tabs = [...(changes ? ["Changes"] : []), ...(outputs ? ["Outputs"] : []), ...(drift ? ["Drift"] : [])];
  const where = tabs.length === 1 ? `the ${tabs[0]} tab` : `the ${tabs.slice(0, -1).join(", ")} and ${tabs[tabs.length - 1]} tabs`;
  return [
    `<details class="keys kb-ui" open>`,
    `<summary>Keyboard shortcuts</summary>`,
    `<label class="keys-on"><input type="checkbox" class="js-keys" checked>Single-key shortcuts in ${where}</label>`,
    `<ul class="keys-list">${items}</ul>`,
    `</details>`,
    changes ? `<div class="sr rv-live rv-ui" role="status"></div>` : "",
  ].join("");
}

/** The CSP sources that name one page's stylesheet and script. */
interface PageSources {
  script: string;
  style: string;
}

function pageSources(script: string, style: string): PageSources {
  const source = (content: string) => `'sha256-${sha256Base64(content)}'`;
  return { script: source(script), style: source(style) };
}

/**
 * The report is one file with one stylesheet and one script, so the policy can
 * name both by hash and forbid everything else: no network access, no other
 * inline code, no forms, no framing of other documents. Even if some plan value
 * slipped past escaping, the browser would refuse to run it.
 */
function contentSecurityPolicy({ script, style }: PageSources): string {
  return [
    "default-src 'none'",
    `script-src ${script}`,
    `style-src ${style}`,
    "img-src data:",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

const PLAIN_SOURCES = pageSources(CLIENT_SCRIPT, STYLESHEET);
const CONTENT_SECURITY_POLICY = contentSecurityPolicy(PLAIN_SOURCES);

/**
 * A report with a Modules tab carries that tab's rules and script as well;
 * one without carries neither. Still one stylesheet and one script.
 */
const MODULES_STYLE = STYLESHEET + MODULES_STYLESHEET;
const MODULES_SOURCES = pageSources(CLIENT_SCRIPT_MODULES, MODULES_STYLE);
const MODULES_CSP = contentSecurityPolicy(MODULES_SOURCES);

/**
 * What a page that shows a report in a frame has to allow in its own policy,
 * which such a frame inherits: the stylesheets and scripts of every report
 * this build draws, without and with a Modules tab.
 */
export function cspSources(): { style: string[]; script: string[] } {
  const pages = [PLAIN_SOURCES, MODULES_SOURCES];
  return { style: pages.map((page) => page.style), script: pages.map((page) => page.script) };
}

/**
 * A report drawn with sensitive values shown carries the rules of its banner
 * and marks as well, with or without a Modules tab; any other report's
 * stylesheet, and so its policy, stays as it was.
 */
const UNMASKED_STYLE = STYLESHEET + UNMASKED_STYLESHEET;
const UNMASKED_CSP = contentSecurityPolicy(pageSources(CLIENT_SCRIPT, UNMASKED_STYLE));
const MODULES_UNMASKED_STYLE = MODULES_STYLE + UNMASKED_STYLESHEET;
const MODULES_UNMASKED_CSP = contentSecurityPolicy(pageSources(CLIENT_SCRIPT_MODULES, MODULES_UNMASKED_STYLE));

/** The workspaces of a page as drawn, and what the page around them needs to know. */
interface DrawnWorkspaces {
  html: string;
  layouts: WorkspaceLayout[];
  /** Per workspace, for the unmasked page of the same plan to take over. */
  review: ReviewIds[];
  anyModules: boolean;
  anyOutputs: boolean;
}

/** `masked` is the same report drawn masked, for one that shows sensitive values. */
function drawWorkspaces(report: AggregateReport, masked?: DrawnWorkspaces): DrawnWorkspaces {
  const taken = reserveIds(report.workspaces);
  const layouts = layoutWorkspaces(report.workspaces, taken);
  // After every card and group of every workspace: no output can take their ids.
  const outputs = report.workspaces.map((ws) => layoutOutputs(ws, taken));
  // Every workspace's long values draw from one budget, in document order.
  // The Outputs panels draw from one of their own, so no output can take a
  // line diff from a resource in a later workspace; each panel is sure of its
  // share of it, and what one leaves goes on to the next.
  const page = pageBudget();
  // The tab, and its table, exist only beside a changed output.
  const outputPanels = report.workspaces.filter((ws) => ws.outputs.length > 0).length;
  const outputsBudget = outputsPageBudget(outputPanels);
  // Drift too has budgets of its own, shared the same way; what every panel
  // leaves then goes back to them, so the panels are drawn first.
  const driftOf = report.workspaces.flatMap((ws, i) => (ws.drift.length > 0 ? [{ i, ws, placed: layouts[i]!.drift, changes: layouts[i]!.changes }] : []));
  const driftHtml = renderDriftPanels(driftOf, driftPageBudget(driftOf.length));
  const driftPanels = report.workspaces.map(() => "");
  driftOf.forEach((d, k) => (driftPanels[d.i] = driftHtml[k]!));
  // Modules too, from a budget of their own; only a workspace with modules data has the tab.
  const modulesOf = report.workspaces.flatMap((ws, i) => ((ws.modules?.total ?? 0) > 0 ? [{ i, ws, groups: layouts[i]!.groups }] : []));
  const modulesHtml = renderModulesPanels(modulesOf, modulesPageBudget(modulesOf.length));
  const modulesPanels = report.workspaces.map(() => "");
  modulesOf.forEach((m, k) => (modulesPanels[m.i] = modulesHtml[k]!));
  const review = report.workspaces.map((_, i) => new ReviewIds(masked?.review[i]));
  const html = report.workspaces
    .map((ws, i) => renderWorkspace(ws, layouts[i]!, outputs[i]!, report.meta ?? {}, page, outputsBudget, driftPanels[i]!, modulesPanels[i]!, review[i]!))
    .join("");
  return { html, layouts, review, anyModules: modulesPanels.some((panel) => panel !== ""), anyOutputs: outputPanels > 0 };
}

export function renderHtml(report: AggregateReport, options: HtmlOptions = {}): string {
  const title = options.title ?? "Terraform plan";
  const multi = report.workspaces.length > 1;
  const skin = options.theme ?? DEFAULT_SKIN;
  const skinOptions = SKINS.map(
    (name) => `<option value="${e(name)}"${name === skin ? " selected" : ""}>${e(SKIN_LABELS[name])}</option>`,
  ).join("");
  // Parsed with sensitive values kept (`show-sensitive`): the page says so
  // in its top bar and its footer, and marks its root for anything that reads it.
  const unmasked = report.workspaces.some((ws) => ws.unmasked === true);
  // Such a page is drawn twice. The first drawing is the masked page's, by the
  // same code, and every digest is taken there; only its marks and keys are
  // kept. The second one supplies the values and takes no digest at all.
  const drawn = drawWorkspaces(report, unmasked ? drawWorkspaces(maskReport(report)) : undefined);
  const { layouts, anyModules, anyOutputs } = drawn;
  const anyChanges = layouts.some((layout) => layout.changes.length > 0);
  const anyDrift = layouts.some((layout) => layout.drift.length > 0);
  const style = anyModules ? (unmasked ? MODULES_UNMASKED_STYLE : MODULES_STYLE) : unmasked ? UNMASKED_STYLE : STYLESHEET;
  const policy = anyModules ? (unmasked ? MODULES_UNMASKED_CSP : MODULES_CSP) : unmasked ? UNMASKED_CSP : CONTENT_SECURITY_POLICY;

  return [
    `<!doctype html>`,
    `<html lang="en" data-theme="light" data-skin="${e(skin)}"${unmasked ? ` data-sensitive="unmasked"` : ""}>`,
    `<head>`,
    `<meta charset="utf-8">`,
    `<meta http-equiv="Content-Security-Policy" content="${e(policy)}">`,
    `<meta name="referrer" content="no-referrer">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<meta name="robots" content="noindex, nofollow">`,
    `<title>${e(title)}</title>`,
    // Inline favicon: reports are often opened from disk or a bare bucket,
    // where a /favicon.ico request would just 404 in the console.
    `<link rel="icon" href="data:image/svg+xml,${FAVICON}">`,
    `<style>${style}</style>`,
    `</head>`,
    `<body>`,
    // Before the sidebar, which can hold thousands of tab stops.
    `<a class="skip-link" href="#${MAIN_ID}">Skip to changes</a>`,
    `<header class="topbar">`,
    `<div class="brand"><span class="mark">◈</span><span>${e(title)}</span></div>`,
    renderTopbarMeta(report),
    `<div class="spacer"></div>`,
    `<div class="controls">`,
    `<select class="icon-btn" id="skin-select" aria-label="Colour theme">${skinOptions}</select>`,
    `<button type="button" class="icon-btn" id="theme-toggle">☾ Dark</button>`,
    // Joined onto the line before, so a masked report stays byte for byte what it was.
    `</div>${unmasked ? `\n${UNMASKED_BANNER}` : ""}`,
    `</header>`,
    `<div class="app">`,
    renderSidebar(report.workspaces, layouts),
    `<main id="${MAIN_ID}" tabindex="-1">${NO_SCRIPT_NOTE}${multi ? renderWorkspacePicker(report.workspaces) : ""}` +
      drawn.html +
      `${anyChanges || anyOutputs || anyDrift ? renderKeys(anyChanges, anyOutputs, anyDrift) : ""}</main>`,
    `</div>`,
    `<footer>Generated by <strong>tf-diff-viz</strong>${options.version ? ` ${e(options.version)}` : ""} · ${e(report.generatedAt)} · ${unmasked ? "sensitive values are shown unmasked in this file." : "sensitive values are redacted before this file is written."}</footer>`,
    `<script>${anyModules ? CLIENT_SCRIPT_MODULES : CLIENT_SCRIPT}</script>`,
    // Right after the script: see `UNSCRIPTED` in theme.ts.
    `<div class="past-script"></div>`,
    `</body>`,
    `</html>`,
  ].join("\n");
}
