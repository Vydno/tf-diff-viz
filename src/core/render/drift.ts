/**
 * The Drift tab: one row per resource terraform's refresh found changed
 * outside terraform, with what this plan's own changes do at its address
 * (drift.ts decides that; this file only says it), the drifted attributes as
 * a resource card body, and a link to the planned change's card when this
 * page has one.
 *
 * Every word on a row is a fact from the plan or the model: an outcome never
 * says why a change is or is not planned, and the tab says so.
 */
import { driftTouch, incompleteOf, plannedAt, plannedChanges, type DriftTouch, type Incomplete, type TreeCache } from "../drift";
import { plural } from "../outputs";
import { DRIFT_OUTCOMES, MAX_STRING, type AttrChange, type ChangeAction, type DriftOutcome, type ResourceChange, type WorkspaceReport } from "../types";
import { escapeHtml, truncate } from "../util";
import { renderCardBody } from "./card";
import { ACTION_GLYPH, ACTION_TITLE } from "./format";
import type { Placed } from "./groups";
import { type Budget, number } from "./longvalue";
import { renderAddress, renderChips, sr } from "./rows";

const e = escapeHtml;

/**
 * Characters of markup every Drift panel of a page writes together, all
 * workspaces, in document order: the rows first, then their bodies.
 */
export const DRIFT_PAGE_CHARS = 10_000_000;
/** Lines, and characters on them, the long values of every drift body of a page draw together. */
export const DRIFT_LONG_ROWS = 50_000;
export const DRIFT_LONG_CHARS = 3_000_000;
/** A body is started only with this many characters of the page's budget left. */
const BODY_ROOM = 4_000;
/** Drifted paths a row's outcome names before it counts the rest. */
export const FACT_PATHS = 10;
/** Characters of a path named there; a longer one is cut and ends in "…". */
const FACT_PATH_CHARS = 200;

/* ------------------------------------------------------------------ *
 * outcomes, as words
 * ------------------------------------------------------------------ */

/** The filters: outcomes that say the same thing about the plan, under one button. */
export const DRIFT_FILTERS = ["touched", "not-touched", "deleted", "other"] as const;
export type DriftFilter = (typeof DRIFT_FILTERS)[number];

const FILTER_OF: Record<DriftOutcome, DriftFilter> = {
  touched: "touched",
  untouched: "not-touched",
  unplanned: "not-touched",
  "deleted-create": "deleted",
  "deleted-unplanned": "deleted",
  "planned-other": "other",
  incomplete: "other",
  cut: "other",
  other: "other",
};

const FILTER_LABEL: Record<DriftFilter, string> = {
  touched: "Planned change touches this",
  "not-touched": "No planned change to the drifted attributes",
  deleted: "Deleted outside terraform",
  other: "Other outcomes",
};

/** Decorative: every badge says its outcome in words. */
const OUTCOME_GLYPH: Record<DriftOutcome, string> = {
  touched: "●",
  untouched: "○",
  unplanned: "○",
  "deleted-create": "+",
  "deleted-unplanned": "−",
  "planned-other": "◆",
  incomplete: "?",
  cut: "?",
  other: "·",
};

/**
 * Which fact an `incomplete` row is labelled by: the drifted list cut, the
 * planned one, both, or neither but a row's path text that does not match
 * its segments. The row's sentence names every reason that holds.
 */
export type IncompleteKind = "drift" | "planned" | "both" | "paths";

function incompleteKind(why: Incomplete): IncompleteKind {
  if (why.driftCut && why.plannedCut) return "both";
  if (why.driftCut) return "drift";
  if (why.plannedCut) return "planned";
  return "paths";
}

const INCOMPLETE_LABEL: Record<IncompleteKind, string> = {
  drift: "Drifted attributes not all in this report",
  planned: "Planned change not fully in this report (attributes cut)",
  both: "Drifted and planned attributes not all in this report",
  paths: "Overlap not known",
};

/**
 * What the row's badge says. `planned` is the planned action, `listed` the
 * resources the report kept, `why` which fact an `incomplete` row has.
 */
export function outcomeLabel(outcome: DriftOutcome, planned: ChangeAction | undefined, listed: number, why: IncompleteKind = "planned"): string {
  switch (outcome) {
    case "touched":
      return "Planned change touches this";
    case "untouched":
      return "Planned change does not touch these attributes";
    case "unplanned":
      return "No change planned for this resource";
    case "deleted-create":
      return "Deleted outside terraform; create planned";
    case "deleted-unplanned":
      return "Deleted outside terraform; no change planned";
    case "planned-other":
      return planned ? `Planned change: ${ACTION_TITLE[planned]}` : "Other planned change";
    case "incomplete":
      return INCOMPLETE_LABEL[why];
    case "cut":
      return `Planned change not in this report (list cut at ${number(listed)})`;
    case "other":
      return "Drift detected";
  }
}

const INCOMPLETE_DEFINITION: Record<IncompleteKind, string> = {
  drift:
    "An update or replace is planned and no drifted path this report lists overlaps a path it changes, but the list of drifted attributes was cut, so the rest cannot be ruled out.",
  planned:
    "An update or replace is planned and no drifted path overlaps a path this report lists for it, but the planned change's attribute list was cut, so the rest cannot be ruled out.",
  both: "An update or replace is planned and no drifted path this report lists overlaps a path it lists for that change, but both attribute lists were cut, so the rest cannot be ruled out.",
  paths:
    "An update or replace is planned and no drifted path compared overlaps a path it changes, but an attribute row's path text does not match its path segments, so that row is not compared and an overlap cannot be ruled out.",
};

/** How each outcome is decided, for the note at the top of the tab. Mirrors drift.ts. */
function definition(outcome: DriftOutcome, listed: number, why: IncompleteKind): string {
  switch (outcome) {
    case "touched":
      return "The plan has an update or replace for this address in its resource changes, and at least one drifted attribute path equals, contains or lies inside a path that change changes. Where a planned path equals or lies inside the drifted one, the row says the planned change also changes that attribute; where only a planned path above it holds it, the row names that path, and this report does not say which part of it changes. The planned value may be a third one; a row says where it is the value from before the drift.";
    case "untouched":
      return "The plan has an update or replace for this address, and no drifted attribute path overlaps a path it changes.";
    case "unplanned":
      return "The address is not in the plan's resource changes, or is a no-op there.";
    case "deleted-create":
      return "Refresh found the resource deleted, and the plan creates the same address.";
    case "deleted-unplanned":
      return "Refresh found the resource deleted, and the plan has no change for the address.";
    case "planned-other":
      return "The plan has a change of another kind for this address; the label names it.";
    case "incomplete":
      // A row with a cut list and a path that does not match too is labelled by the cut, and its sentence names both.
      return INCOMPLETE_DEFINITION[why] + (why === "paths" ? "" : " The row's sentence names every reason that holds.");
    case "cut":
      return `The resource list in this report was cut at ${number(listed)} and this address is not in what is left.`;
    case "other":
      return `Terraform reports drift here, and this report does not relate it to a planned change: drift other than a change or a deletion, a data source, drift of a deposed object, a planned change at this address that is for a deposed object, an address two planned changes claim, an address of ${number(MAX_STRING)} characters or more (one that long may be cut in a model, so it is never matched), a drifted change with no attribute rows, or a model written before outcomes were kept.`;
  }
}

/** The tag of a drift row: terraform's own words for drift, "changed" and "deleted". */
function driftTag(action: ChangeAction): string {
  const title = action === "update" ? "changed" : action === "delete" ? "deleted" : ACTION_TITLE[action];
  return `<span class="tag tag-${action}">${e(ACTION_GLYPH[action])} ${e(title)}</span>`;
}

/** A path in a row's sentence, cut to FACT_PATH_CHARS. */
const pathCode = (path: string) => `<code>${e(truncate(path, FACT_PATH_CHARS))}</code>`;

/** "a, b and c". */
function andList(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** "`a`, `b` and 3 more attributes", the first FACT_PATHS named. */
function pathList(attrs: readonly AttrChange[]): string {
  const named = attrs.slice(0, FACT_PATHS).map((attr) => pathCode(attr.path));
  const more = attrs.length - named.length;
  if (more > 0) named.push(e(`${plural(more, "more attribute")}`));
  return andList(named);
}

/**
 * The planned paths that hold drifted ones, one sentence each, the first
 * FACT_PATHS named: "The planned update changes `rule`, which holds the
 * drifted `rule[0].x`."
 */
function heldText(change: string, held: DriftTouch["held"]): string {
  const parts = held
    .slice(0, FACT_PATHS)
    .map((h) => ` The planned ${change} changes ${pathCode(h.path)}, which holds ${h.attrs.length === 1 ? "the drifted" : "drifted"} ${pathList(h.attrs)}.`);
  const more = held.length - FACT_PATHS;
  if (more > 0) parts.push(e(` It changes ${plural(more, "more attribute")} that ${more === 1 ? "holds" : "hold"} drifted ones.`));
  return parts.join("");
}

/** Every reason an `incomplete` row cannot rule an overlap out, as a list for a sentence. */
function incompleteReasons(why: Incomplete, change: string): string {
  const reasons: string[] = [];
  if (why.driftCut) reasons.push("the list of drifted attributes was cut");
  if (why.plannedCut) reasons.push(`the planned ${change}'s attribute list was cut`);
  const unread = (n: number, side: string) =>
    n === 1 ? `1 ${side} row is not compared, as its path text does not match its segments` : `${number(n)} ${side} rows are not compared, as their path text does not match their segments`;
  if (why.driftUnread > 0) reasons.push(unread(why.driftUnread, "drifted"));
  if (why.plannedUnread > 0) reasons.push(unread(why.plannedUnread, "planned"));
  return andList(reasons);
}

/** What the plan does here, in a sentence or two. */
function factText(
  res: ResourceChange,
  outcome: DriftOutcome,
  planned: ResourceChange | undefined,
  touch: DriftTouch | undefined,
  why: Incomplete | undefined,
  listed: number,
): string {
  const change = planned?.action === "replace" ? "replacement" : "update";
  switch (outcome) {
    case "touched": {
      if (!touch || (touch.changed.length === 0 && touch.held.length === 0)) return `The planned ${change} also changes drifted attributes.`;
      const parts: string[] = [];
      // Only where a planned path is the drifted one or lies inside it.
      if (touch.changed.length > 0) parts.push(`The planned ${change} also changes ${pathList(touch.changed)}.`);
      // Where only a planned path above holds it: that path, never what of its value changes.
      parts.push(heldText(change, touch.held));
      const back = touch.restored;
      if (back.length > 0 && back.length === touch.changed.length && touch.held.length === 0) {
        parts.push(back.length === 1 ? " Its planned value is the value from before the drift." : " Each one's planned value is its value from before the drift.");
      } else if (back.length > 0) {
        parts.push(` The planned value of ${pathList(back)} is the value from before the drift.`);
      }
      return parts.join("").trimStart();
    }
    case "untouched":
      return `The planned ${change} changes none of the drifted attributes.`;
    case "unplanned":
      return "The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.";
    case "deleted-create":
      return "Deleted outside terraform. The plan creates this address.";
    case "deleted-unplanned":
      return "Deleted outside terraform. The plan has no change for this address.";
    case "planned-other":
      return planned ? e(`The plan's change for this resource: ${ACTION_TITLE[planned.action]}.`) : "The plan has another kind of change for this resource.";
    case "incomplete": {
      const reasons = why ? incompleteReasons(why, change) : "";
      // Not a model's own claim: drift.ts says `incomplete` only where a reason holds.
      if (reasons === "") return `No drifted path compared here overlaps a path the planned ${change} changes, but this report cannot rule an overlap out.`;
      return e(`No drifted path compared here overlaps a path the planned ${change} changes, but ${reasons}, so this report cannot rule an overlap out.`);
    }
    case "cut":
      return e(`The resource list in this report was cut at ${number(listed)} and this resource is not in what is left: any planned change for it is not in this report.`);
    case "other":
      return res.outcome === undefined
        ? "The model this report was built from does not say what the plan does about this drift."
        : "This report does not relate this drift to a planned change.";
  }
}

/**
 * The outcome a row is drawn with. `validate.ts` and `parse.ts` only ever set
 * one of `DRIFT_OUTCOMES`; anything else reaching here (a report built by
 * hand) is drawn as "other" rather than looked up in the tables above.
 */
function outcomeOf(res: ResourceChange): DriftOutcome {
  const outcome = res.outcome;
  return outcome !== undefined && (DRIFT_OUTCOMES as readonly string[]).includes(outcome) ? outcome : "other";
}

/* ------------------------------------------------------------------ *
 * budget
 * ------------------------------------------------------------------ */

/**
 * What the Drift panels of one page may still draw, all workspaces together,
 * in document order. Apart from the budgets of Changes and Outputs, so drift
 * never takes anything from them, nor they from it.
 */
export interface DriftBudget {
  /** Long values in the bodies: lines, and characters on them. */
  long: Budget;
  /** Characters of markup: rows, bodies, notes. */
  chars: number;
  /** Panels still to draw; each is sure of `share`, whatever the ones before it take. */
  waiting: number;
  share: { long: Budget; chars: number };
}

/**
 * One per page render, for `panels` Drift panels. Each panel is sure of an
 * even share of every budget; what one leaves of its share goes on to the
 * panels after it, and what is left once every panel has drawn goes back to
 * them in document order, for the rows and bodies they could not draw
 * (`renderDriftPanels`).
 */
export function driftPageBudget(panels = 1): DriftBudget {
  const n = Math.max(1, panels);
  const share = (total: number) => Math.floor(total / n);
  return {
    long: { rows: DRIFT_LONG_ROWS, chars: DRIFT_LONG_CHARS },
    chars: DRIFT_PAGE_CHARS,
    waiting: n,
    share: { long: { rows: share(DRIFT_LONG_ROWS), chars: share(DRIFT_LONG_CHARS) }, chars: share(DRIFT_PAGE_CHARS) },
  };
}

/** Set aside, or give back (`sign` -1), the shares of the panels still to draw after this one. */
function reserve(budget: DriftBudget, panels: number, sign: 1 | -1): void {
  const k = sign * panels;
  budget.long.rows -= k * budget.share.long.rows;
  budget.long.chars -= k * budget.share.long.chars;
  budget.chars -= k * budget.share.chars;
}

const WHY_PAGE = `this page reached its budget for drift (${number(DRIFT_PAGE_CHARS)} characters)`;
const WHY_FIT = `what is left of this page's budget for drift (${number(DRIFT_PAGE_CHARS)} characters)`;
/** Stands in for a row's body when the page's budget cannot draw it. */
const NO_BODY = `<p class="lv-note">${e(`No detail drawn: it does not fit in ${WHY_FIT}.`)}</p>`;
/** Markup a row adds around its summary, fact and body. */
const ROW_WRAP = 64;

/* ------------------------------------------------------------------ *
 * the panel
 * ------------------------------------------------------------------ */

/** Same format the client script writes: `#<workspace>/<tab>/<anchor>`. */
function hashFor(slug: string, tab: string, anchor: string): string {
  return `#${encodeURIComponent(slug)}/${tab}/${encodeURIComponent(anchor)}`;
}

interface Row {
  placed: Placed;
  outcome: DriftOutcome;
  /** The summary, up to `</summary>`, and what the row says first when open. */
  head: string;
  fact: string;
}

/** One workspace's Drift panel, drawn in passes from the page's budget. */
interface PanelDraw {
  ws: WorkspaceReport;
  placed: readonly Placed[];
  rowOf: (p: Placed) => Row;
  /** Which fact labels each `incomplete` entry, all of them, listed or not. */
  kinds: Map<Placed, IncompleteKind>;
  rows: Row[];
  /** Each listed row's body; `undefined` while not drawn. */
  bodies: (string | undefined)[];
  /** Length of a body drawn that did not fit, so a later pass tries it only with that much room. */
  tried: number[];
}

function startPanel(ws: WorkspaceReport, placed: readonly Placed[], changes: readonly Placed[]): PanelDraw {
  const planned = plannedChanges(ws.resources);
  const cards = new Map<ResourceChange, string>();
  for (const p of changes) cards.set(p.res, p.anchor);
  const cache: TreeCache = new Map();
  const listed = ws.resources.length;
  const targetOf = (res: ResourceChange) => plannedAt(planned, res.address) ?? undefined;
  const whyOf = (res: ResourceChange, outcome: DriftOutcome, target: ResourceChange | undefined) =>
    outcome === "incomplete" && target ? incompleteOf(res, target, cache) : undefined;

  const kinds = new Map<Placed, IncompleteKind>();
  for (const p of placed) {
    const outcome = outcomeOf(p.res);
    const why = whyOf(p.res, outcome, targetOf(p.res));
    if (outcome === "incomplete") kinds.set(p, why ? incompleteKind(why) : "planned");
  }

  const rowOf = (p: Placed): Row => {
    const res = p.res;
    const outcome = outcomeOf(res);
    const target = targetOf(res);
    const touch = outcome === "touched" && target ? driftTouch(res, target, cache) : undefined;
    const why = whyOf(res, outcome, target);
    // "Back to the value before the drift" on the row only when every drifted row is.
    const restored =
      touch !== undefined && !res.attrsTruncated && res.attrs.length > 0 && touch.restored.length === res.attrs.length
        ? `<span class="flag dr-back">${res.attrs.length === 1 ? "back to the value before the drift" : "back to the values before the drift"}</span>`
        : "";
    const label = outcomeLabel(outcome, target?.action, listed, kinds.get(p));
    const head = [
      `<details class="res res-${e(res.action)} dr-row" id="${e(p.anchor)}" data-dr="${FILTER_OF[outcome]}">`,
      `<summary>`,
      `<span class="chev">▶</span>`,
      driftTag(res.action),
      renderAddress(res),
      renderChips(res, false),
      restored,
      // Provider and type, as the pre-redesign card had them: the list is not grouped by type.
      `<span class="kind">${e(res.provider)}${res.provider && res.type ? " · " : ""}${e(res.type)}</span>`,
      `<span class="dr-badge dr-${outcome}"><span class="dr-g" aria-hidden="true">${e(OUTCOME_GLYPH[outcome])}</span>${e(label)}</span>`,
      `</summary>`,
    ].join("");
    const anchor = target ? cards.get(target) : undefined;
    const link = anchor
      ? ` <a class="dr-link js-jump" href="${e(hashFor(ws.slug, "changes", anchor))}">See planned change in Changes${sr(` for ${res.address}`)}</a>`
      : "";
    const fact = `<p class="dr-fact">${factText(res, outcome, target, touch, why, listed)}${link}</p>`;
    return { placed: p, outcome, head, fact };
  };

  return { ws, placed, rowOf, kinds, rows: [], bodies: [], tried: [] };
}

/**
 * Draw what fits of `budget`: the rows not listed yet, so every drifted
 * resource the budget reaches is at least listed, then the bodies not drawn
 * yet, in row order. A row holds room for the note that stands in for its
 * body, so the notes count too; a body drawn instead gives that room back. A
 * body that did not fit is tried again only with room for it, so no pass
 * draws one twice for nothing.
 */
function drawPanel(draw: PanelDraw, budget: DriftBudget): void {
  while (draw.rows.length < draw.placed.length) {
    const row = draw.rowOf(draw.placed[draw.rows.length]!);
    const cost = row.head.length + row.fact.length + ROW_WRAP + NO_BODY.length;
    if (cost > budget.chars) break;
    budget.chars -= cost;
    draw.rows.push(row);
    draw.bodies.push(undefined);
    draw.tried.push(0);
  }
  draw.rows.forEach((row, i) => {
    if (draw.bodies[i] !== undefined) return;
    const room = budget.chars + NO_BODY.length;
    if (room < BODY_ROOM || room < draw.tried[i]!) return;
    const res = row.placed.res;
    const card = renderCardBody(res, res.attrs.map(() => false), "", budget.long);
    if (card.html.length <= room) {
      draw.bodies[i] = card.html;
      budget.chars = room - card.html.length;
    } else {
      draw.tried[i] = card.html.length;
    }
  });
}

/** One pass for one panel, sure of its share: the panels after it keep theirs, whatever it holds. */
function firstPass(draw: PanelDraw, budget: DriftBudget): void {
  budget.waiting = Math.max(0, budget.waiting - 1);
  const later = budget.waiting;
  reserve(budget, later, 1);
  drawPanel(draw, budget);
  reserve(budget, later, -1);
}

function finishPanel(draw: PanelDraw): string {
  const { ws, placed, rows } = draw;
  const listed = ws.resources.length;
  const noBody = draw.bodies.filter((body) => body === undefined).length;
  const notListed = placed.length - rows.length;
  const counts = new Map<DriftFilter, number>();
  for (const row of rows) counts.set(FILTER_OF[row.outcome], (counts.get(FILTER_OF[row.outcome]) ?? 0) + 1);

  const button = (value: "all" | DriftFilter, label: string, count: number, pressed: boolean) =>
    `<button type="button" class="pill" data-dr-f="${value}" aria-pressed="${pressed}">${e(label)}<span class="n">${count}</span></button>`;
  // The three outcomes the tab is about always have a button, at 0 too;
  // the rest only when some row has one.
  const filters = DRIFT_FILTERS.filter((f) => f !== "other" || (counts.get("other") ?? 0) > 0);
  const bar =
    rows.length > 0
      ? `<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">` +
        button("all", "All", rows.length, true) +
        filters.map((f) => button(f, FILTER_LABEL[f], counts.get(f) ?? 0, false)).join("") +
        `</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>`
      : "";

  // One definition per label the panel's entries have, listed or not, in outcome order.
  const defs: string[] = [];
  for (const o of DRIFT_OUTCOMES) {
    const entries = placed.filter((p) => outcomeOf(p.res) === o);
    if (entries.length === 0) continue;
    const kinds = o === "incomplete" ? INCOMPLETE_KINDS.filter((k) => entries.some((p) => draw.kinds.get(p) === k)) : (["planned"] as const);
    for (const k of kinds) defs.push(`<li><b>${e(outcomeLabel(o, undefined, listed, k))}</b><span>${e(definition(o, listed, k))}</span></li>`);
  }

  const total = placed.length;
  return [
    `<section class="block">`,
    `<h2>Drift detected outside terraform (${total})</h2>`,
    `<p class="panel-note">${e(`${plural(total, "resource")} changed outside terraform, as terraform's refresh found ${total === 1 ? "it" : "them"}. Each row says what this plan's own changes do at the same address, as the plan states it. The plan does not say why a change is or is not planned, and neither does this tab.`)}</p>`,
    `<details class="dr-defs"><summary>How each outcome is decided</summary><ul class="dr-defs-l">${defs.join("")}</ul></details>`,
    bar,
    notListed > 0 ? `<div class="banner">${e(`${plural(notListed, "more drifted resource")} not drawn: ${WHY_PAGE}.`)}</div>` : "",
    noBody > 0
      ? `<div class="banner">${e(
          noBody === 1
            ? `No detail drawn for 1 drifted resource: it does not fit in ${WHY_FIT}. Its row still says what the plan does about it.`
            : `No detail drawn for ${plural(noBody, "drifted resource")}: they do not fit in ${WHY_FIT}. Their rows still say what the plan does about them.`,
        )}</div>`
      : "",
    `<div class="dr-list">${rows.map((row, i) => `${row.head}<div class="res-body cb">${row.fact}${draw.bodies[i] ?? NO_BODY}</div></details>`).join("")}</div>`,
    `<p class="dr-none" hidden>No drifted resource listed here has this outcome.</p>`,
    `<div class="sr dr-live" role="status"></div>`,
    `</section>`,
  ].join("");
}

const INCOMPLETE_KINDS: readonly IncompleteKind[] = ["drift", "planned", "both", "paths"];

/**
 * The Drift panel of one workspace. `placed` are its drift entries with
 * their anchors, `changes` the Changes tab's cards, whose anchors the "See
 * planned change" links point at. Drawn from `budget`: the rows while it
 * lasts, then the bodies in the same order. A page with more than one panel
 * draws them with `renderDriftPanels`.
 */
export function renderDriftPanel(ws: WorkspaceReport, placed: readonly Placed[], changes: readonly Placed[], budget: DriftBudget): string {
  const draw = startPanel(ws, placed, changes);
  firstPass(draw, budget);
  return finishPanel(draw);
}

/** A workspace's drift entries and Changes cards, as `renderDriftPanel` takes them. */
export interface DriftPanelInput {
  ws: WorkspaceReport;
  placed: readonly Placed[];
  changes: readonly Placed[];
}

/**
 * The Drift panels of a page, in document order, from one budget. First each
 * panel draws from its share and what the ones before it left; then, again in
 * document order, each draws what it could not from what every panel left,
 * so nothing is left unused while a row or a body that fits it is not drawn.
 * Deterministic: the same page always draws the same.
 */
export function renderDriftPanels(panels: readonly DriftPanelInput[], budget: DriftBudget): string[] {
  const draws = panels.map((p) => startPanel(p.ws, p.placed, p.changes));
  for (const draw of draws) firstPass(draw, budget);
  for (const draw of draws) drawPanel(draw, budget);
  return draws.map(finishPanel);
}
