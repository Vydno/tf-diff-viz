/**
 * The Outputs tab: a table of the outputs, each with its type, change, size
 * and a one-line summary, and a detail block per changed output with two
 * views of what changed. Structure folds the value per top-level key or list
 * position, drawing what is under each with the same rows as a resource card.
 * Raw JSON is the line diff of the whole value, formatted with sorted keys.
 * An output the plan leaves alone has a row and nothing more: the row holds
 * everything the report keeps of it.
 *
 * The markup works without the script: the table lists every output and the
 * detail blocks follow it, in the table's order. The script turns the two into
 * a master and its detail by classes, and sorts and filters by moving and
 * hiding the rows the server drew, in orders the server worked out.
 *
 * Everything shown is what the plan or model holds, counted or compared, and
 * nothing is inferred: a type in terraform's notation comes from the plan, a
 * list is compared position by position, and a masked output is never
 * measured, described or compared, nor is a value nested deeper than a model
 * keeps. Work is linear in the values and capped per output and per page, in
 * rows and in characters of markup, and every cap says what it left out.
 */
import { diffAttributes, shadowContainsTrue } from "../attrdiff";
import { formatValueLines, numberJson } from "../jsonfmt";
import { jsonBytes, jsonKind, nestsTooDeep, plural, shapeOf, shapeText, shortType } from "../outputs";
import {
  MAX_VALUE_DEPTH,
  type AttrChange,
  type ChangeAction,
  type JsonValue,
  type OutputChange,
  type UnchangedOutput,
  type WorkspaceReport,
} from "../types";
import { deepEqual, escapeHtml, isPlainObject, pathToString, truncate } from "../util";
import { ACTION_GLYPH, ACTION_TITLE, SENSITIVE_TEXT, UNKNOWN_TEXT, attrGlyph, formatValue } from "./format";
import { LONG_VALUE_MAX_CHARS, byteSize, longValueOf, number, renderLongValue, renderPlainRow, type Budget, type LongValue, type Side } from "./longvalue";
import { SENSITIVE_MARK, kindClassOf, sensitiveMark, sr, valueSpan } from "./rows";

const e = escapeHtml;

/** Changed keys or positions one output's Structure view draws; the rest are counted. */
export const STRUCTURE_KEYS = 100;
/** Rows one output's Structure view draws, all keys together. */
export const STRUCTURE_ROWS = 500;
/** Rows every Structure view of a page draws together, in document order. */
export const STRUCTURE_PAGE_ROWS = 20_000;
/** Unchanged keys named in the line that folds them. */
export const UNCHANGED_NAMES = 12;
/** Characters of a name in that line, or of a summary's quoted string. */
const NAME_CHARS = 60;
const SUMMARY_STRING = 40;
/** Characters of a key or a path a Structure row shows; a longer one is cut and ends in "…". */
export const PATH_CHARS = 200;
/** A row whose container value is larger than this as JSON says so instead of printing it. */
export const ROW_VALUE_BYTES = 20_000;
/** Lines the Raw JSON view formats a side into before giving up; characters are LONG_VALUE_MAX_CHARS. */
export const RAW_LINES = 200_000;
/** Lines, and characters on them, one output's long values draw: its Raw JSON and long strings together. */
export const OUTPUT_LONG_ROWS = 300;
export const OUTPUT_LONG_CHARS = 30_000;
/** The same for every Outputs panel of a page together; the Changes panel has a budget of its own. */
export const OUTPUTS_LONG_ROWS = 50_000;
export const OUTPUTS_LONG_CHARS = 3_000_000;
/**
 * Characters of markup every Outputs panel of a page writes together, all
 * workspaces, in document order: table rows first, then the details.
 */
export const OUTPUTS_PAGE_CHARS = 6_000_000;
/** A detail is started only with this many characters of the page's budget left. */
const DETAIL_ROOM = 4_000;
/** Longest id fragment taken from an output name. */
const ANCHOR_NAME = 64;

const DEEP = `nested deeper than ${MAX_VALUE_DEPTH} levels`;

/** Same weights as parse.ts sorts resources by: the most consequential first. */
const ACTION_RANK: Record<ChangeAction, number> = { delete: 0, replace: 1, forget: 2, update: 3, create: 4, read: 5, "no-op": 6 };

/* ------------------------------------------------------------------ *
 * ids
 * ------------------------------------------------------------------ */

/** One output, changed or not, with the ids it claimed. */
export interface OutputEntry {
  name: string;
  action: ChangeAction;
  sensitive: boolean;
  /**
   * Sensitive, with nothing of its value in the report: every sensitive
   * output but those of a report drawn with sensitive values shown, which
   * are drawn like any other and marked.
   */
  masked: boolean;
  change?: OutputChange;
  unchanged?: UnchangedOutput;
  /** What `#<ws>/outputs/<id>` names: the detail block, or the row of an output without one. */
  id: string;
  /** A changed output's detail heading, which labels the block and its controls. */
  heading?: string;
}

/**
 * Hand out the ids of a workspace's outputs. Called once every resource
 * anchor and group id of the document is taken, so no output can move one.
 * Each base keeps its own counter: thousands of names that clean up the same
 * way cost one lookup each, not one per earlier twin.
 */
export function layoutOutputs(ws: WorkspaceReport, taken: Set<string>): OutputEntry[] {
  const next = new Map<string, number>();
  const claim = (base: string): string => {
    let n = next.get(base) ?? 1;
    let id = n === 1 ? base : `${base}-${n}`;
    while (taken.has(id)) id = `${base}-${++n}`;
    taken.add(id);
    next.set(base, n + 1);
    return id;
  };
  const base = (name: string) => {
    const clean = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, ANCHOR_NAME);
    return `${ws.slug}--output${clean ? `-${clean}` : ""}`;
  };
  return [
    ...ws.outputs.map((change): OutputEntry => {
      const id = claim(base(change.name));
      const masked = change.sensitive && change.unmasked !== true;
      return { name: change.name, action: change.action, sensitive: change.sensitive, masked, change, id, heading: claim(`${id}-h`) };
    }),
    ...(ws.unchangedOutputs?.outputs ?? []).map(
      (unchanged): OutputEntry => ({
        name: unchanged.name,
        action: "no-op",
        sensitive: unchanged.sensitive,
        masked: unchanged.sensitive && unchanged.unmasked !== true,
        unchanged,
        id: claim(base(unchanged.name)),
      }),
    ),
  ];
}

/* ------------------------------------------------------------------ *
 * analysis
 * ------------------------------------------------------------------ */

type KeyStatus = "changed" | "added" | "removed" | "unknown" | "partly" | "same";

interface KeyEntry {
  key: string | number;
  status: KeyStatus;
  before: JsonValue | undefined;
  after: JsonValue | undefined;
  /** `after_unknown` below this key. */
  shadow: unknown;
}

type SensitiveFlags = Pick<AttrChange, "beforeSensitive" | "afterSensitive" | "unmasked">;

/**
 * What every row drawn for an output says of its sensitivity: the output's
 * own marks, so a row of a sensitive one is marked, has no Copy and stays out
 * of whatever else leaves sensitive rows out, and would hide its values if it
 * were ever drawn for a masked output.
 */
function flagsOf(change: OutputChange): SensitiveFlags {
  return { beforeSensitive: change.sensitive, afterSensitive: change.sensitive, ...(change.unmasked === true ? { unmasked: true } : {}) };
}

/** An output's value split into its top-level keys or positions, each compared. */
interface Split {
  flags: SensitiveFlags;
  container: "object" | "array";
  keys: KeyEntry[];
  counts: Record<KeyStatus, number>;
  /** Arrays: positions both sides have, and each side's length. */
  common: number;
  lengths: [number, number];
}

/** The value as it compares: an update without a side has null there. */
function sides(change: OutputChange): { before: JsonValue | undefined; after: JsonValue | undefined } {
  if (change.action === "create") return { before: undefined, after: change.after ?? null };
  if (change.action === "delete") return { before: change.before ?? null, after: undefined };
  return { before: change.before ?? null, after: change.after ?? null };
}

/**
 * Whether the value goes deeper than a model keeps it: the model says so, or,
 * for a report parsed here, the value shows it. Such a value is neither
 * compared nor measured, and every walk below runs only on values that are not.
 */
function isTooDeep(change: OutputChange): boolean {
  return change.tooDeep === true || nestsTooDeep(change.before) || nestsTooDeep(change.after);
}

function own(value: unknown, key: string | number): unknown {
  if (typeof key === "number") return Array.isArray(value) && key < value.length ? value[key] : undefined;
  return isPlainObject(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

function has(value: unknown, key: string | number): boolean {
  if (typeof key === "number") return Array.isArray(value) && key < value.length;
  return isPlainObject(value) && Object.hasOwn(value, key);
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Split a changed output's value per top-level key (objects) or position
 * (arrays), when every side it has is that kind of container. `undefined` for
 * scalars and for a change of kind, null included, which show as one row.
 * The caller rules out sensitive, unknown and too deep values.
 */
function split(change: OutputChange): Split | undefined {
  const { before, after } = sides(change);
  const kinds = [before, after].filter((v) => v !== undefined).map((v) => jsonKind(v!));
  if (kinds.some((k) => k !== kinds[0]) || (kinds[0] !== "object" && kinds[0] !== "array")) return undefined;
  const container = kinds[0] as "object" | "array";
  const shadow = change.afterUnknown;

  let keys: (string | number)[];
  let common = 0;
  const lengths: [number, number] = [0, 0];
  if (container === "array") {
    lengths[0] = Array.isArray(before) ? before.length : 0;
    lengths[1] = Array.isArray(after) ? after.length : 0;
    common = Math.min(lengths[0], lengths[1]);
    const n = Math.max(lengths[0], lengths[1]);
    keys = Array.from({ length: n }, (_, i) => i);
  } else {
    const names = new Set<string>();
    for (const side of [before, after]) if (isPlainObject(side)) for (const key of Object.keys(side)) names.add(key);
    // A key whose whole value is still unknown is not in `after` at all.
    if (isPlainObject(shadow)) for (const key of Object.keys(shadow)) names.add(key);
    keys = [...names].sort(compareText);
  }

  const counts: Record<KeyStatus, number> = { changed: 0, added: 0, removed: 0, unknown: 0, partly: 0, same: 0 };
  const entries = keys.map((key): KeyEntry => {
    const b = own(before, key) as JsonValue | undefined;
    const a = own(after, key) as JsonValue | undefined;
    const u = own(shadow, key);
    let status: KeyStatus;
    if (u === true) status = "unknown";
    else if (!has(before, key) && has(after, key)) status = shadowContainsTrue(u) ? "partly" : "added";
    else if (has(before, key) && !has(after, key)) status = "removed";
    else if (shadowContainsTrue(u)) status = "partly";
    else status = deepEqual(b, a) ? "same" : "changed";
    counts[status]++;
    return { key, status, before: b, after: a, shadow: u };
  });
  return { flags: flagsOf(change), container, keys: entries, counts, common, lengths };
}

/* ------------------------------------------------------------------ *
 * summary, type and size
 * ------------------------------------------------------------------ */

/** What is known when terraform plans a change whose two sides read alike here, and no more. */
function sameText(action: ChangeAction): string {
  return `Terraform plans ${action === "update" ? "an update" : "this change"}; before and after read as the same JSON value in this report.`;
}

/** "3 keys changed, 1 added, 2 removed": the noun goes with the first count. */
function countsText(parts: readonly (readonly [number, string])[], noun: string, action: ChangeAction): string {
  const shown = parts.filter(([n]) => n > 0);
  if (shown.length === 0) return sameText(action);
  return shown.map(([n, what], i) => (i === 0 ? `${plural(n, noun)} ${what}` : `${number(n)} ${what}`)).join(", ");
}

function objectSummary(s: Split, action: ChangeAction): string {
  const c = s.counts;
  return countsText(
    [
      [c.changed, "changed"],
      [c.added, "added"],
      [c.removed, "removed"],
      [c.unknown, "known after apply"],
      [c.partly, "partly known after apply"],
    ],
    "key",
    action,
  );
}

/**
 * Lists compare by position, never by moving items around: "2 of 6
 * positions differ, 1 added at the end". An item inserted at the front makes
 * every later position differ, and the summary says exactly that.
 */
function arraySummary(s: Split, action: ChangeAction): string {
  // A changed position is one both sides have; one only after has is added
  // at the end, one only before had is removed from it.
  const c = s.counts;
  const parts: string[] = [];
  if (c.changed > 0) parts.push(`${number(c.changed)} of ${plural(s.common, "position")} differ${c.changed === 1 ? "s" : ""}`);
  const tail = (n: number, what: string) => {
    if (n > 0) parts.push(parts.length === 0 ? `${plural(n, "item")} ${what}` : `${number(n)} ${what}`);
  };
  tail(c.added, "added at the end");
  tail(c.removed, "removed from the end");
  tail(c.unknown, "known after apply");
  tail(c.partly, "partly known after apply");
  return parts.length === 0 ? sameText(action) : parts.join(", ");
}

/** A scalar for a summary: short strings quoted as JSON, numbers and booleans as they are. */
function scalarText(value: JsonValue): string | undefined {
  if (typeof value === "string") return value.length <= SUMMARY_STRING && !value.includes("\n") ? JSON.stringify(value) : undefined;
  if (typeof value === "number") return numberJson(value);
  if (typeof value === "boolean" || value === null) return String(value);
  return undefined;
}

function lineCount(text: string): number {
  let n = 1;
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) n++;
  return n;
}

/** What the JSON shows of a value; without its count for one too deep to count in full. */
function shape(value: JsonValue, deep: boolean): string {
  return deep ? shapeText(jsonKind(value)) : shapeOf(value);
}

/** One line on what changed, from the values: counts, never a guess. */
function outputSummary(entry: OutputEntry, s: Split | undefined, deep: boolean): string {
  const change = entry.change;
  if (!change) return entry.masked ? SENSITIVE_TEXT : "no change";
  if (entry.masked) return SENSITIVE_TEXT;
  if (change.unknown) return change.action === "create" ? UNKNOWN_TEXT : `→ ${UNKNOWN_TEXT}`;
  const partly = change.afterUnknown !== undefined;
  if (change.action === "create") return partly ? "new output, partly known after apply" : "new output";
  if (change.action === "delete") return "output removed";
  if (deep) return `${DEEP}: not compared`;
  const { before, after } = sides(change);
  const b = before ?? null;
  const a = after ?? null;
  if (s) return s.container === "object" ? objectSummary(s, change.action) : arraySummary(s, change.action);
  if (jsonKind(b) !== jsonKind(a)) return `${shapeOf(b)} → ${partly ? "partly known after apply" : shapeOf(a)}`;
  if (deepEqual(b, a)) return sameText(change.action);
  const bt = scalarText(b);
  const at = scalarText(a);
  if (bt !== undefined && at !== undefined) return `${bt} → ${at}`;
  if (typeof b === "string" && typeof a === "string" && (b.includes("\n") || a.includes("\n"))) {
    return `string changed, ${number(lineCount(b))} → ${plural(lineCount(a), "line")}`;
  }
  return `${shapeText(jsonKind(a))} changed`;
}

/**
 * What the output is: terraform's type in its notation, set as code, when the
 * plan states one, otherwise what the JSON shows, worded as JSON. A sensitive
 * output is only that. `short` leaves out what is inside objects and tuples,
 * for the table, and says a type once when both sides read the same.
 */
function outputTypeHtml(entry: OutputEntry, deep: boolean, short = false): string {
  const code = (type: string) => `<code class="ty">${e(short ? shortType(type) : type)}</code>`;
  if (entry.masked) return `sensitive`;
  const u = entry.unchanged;
  if (u) return u.type ? code(u.type) : u.kind ? e(shapeText(u.kind, u.count)) : "";
  const change = entry.change!;
  const { before, after } = sides(change);
  const partly = change.afterUnknown !== undefined;
  const afterHtml = change.unknown
    ? e(UNKNOWN_TEXT)
    : partly
      ? e("partly known after apply")
      : change.type
        ? code(change.type)
        : e(shape(after ?? null, deep));
  if (change.action === "create") return afterHtml;
  const beforeHtml = change.priorType ? code(change.priorType) : e(shape(before ?? null, deep));
  if (change.action === "delete") return beforeHtml;
  if (!change.unknown && !partly) {
    if (change.type && change.priorType) {
      if (change.type === change.priorType) return afterHtml;
    } else if (jsonKind(before ?? null) === jsonKind(after ?? null)) {
      // Nothing says the type changed: two shapes of one kind differ only in
      // their counts, which the summary gives, and where only one side has
      // terraform's type the other is merely unstated. The after side stands.
      return afterHtml;
    }
  }
  if (short && beforeHtml === afterHtml) return afterHtml;
  return `${beforeHtml} → ${afterHtml}`;
}

/** Why an output has no size: the cell and the detail say. */
function sizeOf(entry: OutputEntry, deep: boolean): { bytes?: number; why?: string } {
  if (entry.masked) return { why: "sensitive" };
  const u = entry.unchanged;
  if (u) return u.size !== undefined ? { bytes: u.size } : { why: "not recorded" };
  const change = entry.change!;
  if (change.unknown) return { why: "known after apply" };
  if (deep) return { why: DEEP };
  if (change.afterUnknown !== undefined) return { why: "partly known after apply" };
  const value = change.action === "delete" ? change.before : change.after;
  return value === undefined ? { why: "not recorded" } : { bytes: jsonBytes(value) };
}

/** The mark of a sensitive output drawn with its value, as on a resource's row; nothing for any other. */
function shownSensitive(entry: OutputEntry): string {
  return entry.sensitive && !entry.masked ? SENSITIVE_MARK : "";
}

/** The action as a resource card shows it: a glyph and a word, never colour alone. */
function tag(action: ChangeAction): string {
  if (action === "no-op") return `<span class="tag tag-no-op">no change</span>`;
  return `<span class="tag tag-${action}">${e(ACTION_GLYPH[action])} ${e(ACTION_TITLE[action])}</span>`;
}

/* ------------------------------------------------------------------ *
 * budgets
 * ------------------------------------------------------------------ */

/**
 * What the Outputs panels of one page may still draw, all workspaces
 * together, in document order. Apart from the Changes panel's budget for long
 * values, so outputs never take a line diff from a resource.
 */
export interface OutputsBudget {
  /** Raw JSON and long strings: lines, and characters on them. */
  long: Budget;
  /** Structure rows. */
  rows: number;
  /** Characters of markup: rows, details, notes. */
  chars: number;
  /** Panels still to draw; each is sure of `share`, whatever the ones before it take. */
  waiting: number;
  share: { long: Budget; rows: number; chars: number };
}

/**
 * One per page render, like `pageBudget`, for `panels` Outputs panels. Each
 * panel is sure of an even share of every budget; what one leaves of its
 * share goes on to the panels after it.
 */
export function outputsPageBudget(panels = 1): OutputsBudget {
  const n = Math.max(1, panels);
  const share = (total: number) => Math.floor(total / n);
  return {
    long: { rows: OUTPUTS_LONG_ROWS, chars: OUTPUTS_LONG_CHARS },
    rows: STRUCTURE_PAGE_ROWS,
    chars: OUTPUTS_PAGE_CHARS,
    waiting: n,
    share: {
      long: { rows: share(OUTPUTS_LONG_ROWS), chars: share(OUTPUTS_LONG_CHARS) },
      rows: share(STRUCTURE_PAGE_ROWS),
      chars: share(OUTPUTS_PAGE_CHARS),
    },
  };
}

/**
 * Set aside, or give back (`sign` -1), the shares of the panels still to
 * draw after this one.
 */
function reserve(budget: OutputsBudget, panels: number, sign: 1 | -1): void {
  const k = sign * panels;
  budget.long.rows -= k * budget.share.long.rows;
  budget.long.chars -= k * budget.share.long.chars;
  budget.rows -= k * budget.share.rows;
  budget.chars -= k * budget.share.chars;
}

/** What one output's detail may draw, and the page's budget it also draws from. */
interface Spend {
  long: Budget;
  rows: number;
  page: OutputsBudget;
}

const spent = (b: Budget) => b.rows <= 0 || b.chars <= 0;

const WHY_PAGE_CHARS = `this page reached its budget for outputs (${number(OUTPUTS_PAGE_CHARS)} characters)`;

function longNote(spend: Spend): string | undefined {
  const text = spend.page.chars <= 0
    ? `No line diff: ${WHY_PAGE_CHARS} before this one.`
    : spent(spend.page.long)
      ? `No line diff: this page reached its budget for long values in outputs (${number(OUTPUTS_LONG_ROWS)} lines, ${number(OUTPUTS_LONG_CHARS)} characters) before this one.`
      : spent(spend.long)
        ? `No line diff: this output reached its budget for long values (${number(OUTPUT_LONG_ROWS)} lines, ${number(OUTPUT_LONG_CHARS)} characters) before this one.`
        : undefined;
  return text === undefined ? undefined : `<p class="lv-note">${e(text)}</p>`;
}

/* ------------------------------------------------------------------ *
 * structure view
 * ------------------------------------------------------------------ */

/** A container too large to print on a row, said as what it is. */
function tooLarge(value: JsonValue | undefined): string | undefined {
  if (value === null || value === undefined || typeof value !== "object") return undefined;
  const bytes = jsonBytes(value);
  return bytes > ROW_VALUE_BYTES ? `${shapeOf(value)}, ${byteSize(bytes)} as JSON: too large for a row` : undefined;
}

/**
 * One row, as a resource card draws it: plain, or a line diff for a long
 * string drawn from the output's and the page's budget for long values.
 * `pathHtml` is the path as markup; `describedBy` as for `renderLongValue`.
 */
function renderRow(attr: AttrChange, pathHtml: string, spend: Spend, describedBy?: string): string {
  const big = [tooLarge(attr.before), attr.unknown ? undefined : tooLarge(attr.after)];
  if (big[0] !== undefined || big[1] !== undefined) {
    const before = big[0] ?? formatValue(attr.before);
    const after = attr.unknown ? UNKNOWN_TEXT : (big[1] ?? formatValue(attr.after));
    const afterSpecial = attr.unknown || big[1] !== undefined;
    const values =
      attr.kind === "add"
        ? valueSpan(after, "val-after", afterSpecial)
        : attr.kind === "remove"
          ? valueSpan(before, "val-before", big[0] !== undefined)
          : `${valueSpan(before, "val-before", big[0] !== undefined)}<span class="arrow">→</span>${valueSpan(after, "val-after", afterSpecial)}`;
    return (
      `<div class="dl ${kindClassOf(attr)}"><span class="dl-g">${e(attrGlyph(attr))}</span>` +
      `<div class="dl-body"><span class="dl-p">${pathHtml}</span>${sensitiveMark(attr)}<span class="dl-eq">=</span>${values}</div></div>`
    );
  }
  const long = longValueOf(attr);
  const budgets = [spend.long, spend.page.long];
  if (long) {
    const note = longNote(spend);
    if (note) return renderPlainRow(attr, false, pathHtml, budgets, note);
    return `<div class="dl ${kindClassOf(attr)} dl-lv">${renderLongValue(attr, long, budgets, attrGlyph(attr), pathHtml, describedBy)}</div>`;
  }
  return renderPlainRow(attr, false, pathHtml, budgets);
}

/** Characters kept free for the fold around a key's rows: its name, cut at `PATH_CHARS`, and its note. */
const KEY_SHELL = 2_000;

/** The path of a row that is the output's whole value: its name is the detail's heading. */
const VALUE_PATH = `<span class="dl-pp">value</span>`;

/** The whole output as one row: a scalar, a change of kind, or a value known only after apply. */
function singleRow(change: OutputChange, spend: Spend, heading: string): string {
  const { before, after } = sides(change);
  const attr: AttrChange = {
    path: "value",
    segments: ["value"],
    kind: change.action === "create" ? "add" : change.action === "delete" ? "remove" : "update",
    before,
    after: change.unknown ? undefined : after,
    ...flagsOf(change),
    unknown: change.unknown,
    ...(change.afterUnknown !== undefined ? { partlyUnknown: true } : {}),
    forcesReplacement: false,
  };
  spend.rows--;
  spend.page.rows--;
  const row = renderRow(attr, VALUE_PATH, spend, heading);
  return row.length <= spend.page.chars ? row : `<p class="hidden-note">${e(`# The value's row is not shown: ${WHY_PAGE_CHARS}.`)}</p>`;
}

/**
 * Why a view stopped drawing, for a note: whichever budget ran out first, or
 * `undefined` while every one lasts.
 */
function stopReason(spend: Spend): string | undefined {
  if (spend.page.chars <= 0) return WHY_PAGE_CHARS;
  if (spend.page.rows <= 0) return `this page reached its budget of ${number(STRUCTURE_PAGE_ROWS)} rows for output details`;
  if (spend.rows <= 0) return `this output reached its budget of ${number(STRUCTURE_ROWS)} rows`;
  return undefined;
}

/**
 * The rows under one top-level key or position, from the same walk a
 * resource's attributes get, as long as the budgets last; a path is shown
 * whole up to `PATH_CHARS`.
 */
function keyRows(k: KeyEntry, flags: SensitiveFlags, spend: Spend): { html: string; rows: number; cut?: string } {
  const name = typeof k.key === "number" ? String(k.key) : k.key;
  const wrap = (v: unknown) => (v === undefined ? {} : { [name]: v as JsonValue });
  const room = Math.min(spend.rows, spend.page.rows);
  // Walked as open values, so a sensitive output still splits into its rows; each then takes the output's marks.
  const diff = diffAttributes(wrap(k.before), wrap(k.after), k.shadow === undefined ? {} : { [name]: k.shadow }, false, false, {
    maxAttrs: Math.max(1, room),
  });
  const prefix = pathToString([k.key]);
  let html = "";
  let rows = 0;
  let cut: string | undefined;
  for (const attr of diff.attrs) {
    // The walk keys a position by its text; give it back its number.
    const segments = typeof k.key === "number" ? [k.key, ...attr.segments.slice(1)] : attr.segments;
    const full = typeof k.key === "number" ? pathToString(segments) : attr.path;
    const shown = truncate(full, PATH_CHARS);
    const path =
      full.length <= PATH_CHARS && full.length > prefix.length && full.startsWith(prefix)
        ? `<span class="dl-pp">${e(prefix)}</span>${e(full.slice(prefix.length))}`
        : e(shown);
    const row = renderRow({ ...attr, ...flags, segments, path: shown }, path, spend);
    // A row goes in whole or not at all, with room left for the fold around it.
    if (html.length + row.length + KEY_SHELL > spend.page.chars) {
      cut = WHY_PAGE_CHARS;
      break;
    }
    html += row;
    rows++;
  }
  spend.rows -= rows;
  spend.page.rows -= rows;
  if (cut === undefined && diff.truncated) cut = stopReason(spend) ?? `this output reached its budget of ${number(STRUCTURE_ROWS)} rows`;
  return { html, rows, ...(cut !== undefined ? { cut } : {}) };
}

const STATUS_GLYPH: Record<Exclude<KeyStatus, "same">, string> = { changed: "~", added: "+", removed: "-", unknown: "~", partly: "~" };

function keyNote(k: KeyEntry, rows: number, cut: boolean, array: boolean): string {
  if (k.status === "added") return array ? "new position" : "new key";
  if (k.status === "removed") return array ? "removed position" : "removed key";
  if (k.status === "unknown") return UNKNOWN_TEXT;
  const n = `${number(rows)}${cut ? "+" : ""} changed`;
  return k.status === "partly" ? `${n}, partly known after apply` : n;
}

/**
 * "18 keys · 3 changed · 1 added · 14 unchanged": the header of a split
 * view. The first figure counts every key either side has, so the rest add
 * up to it; for a list, every position.
 */
function splitHeader(s: Split): string {
  const c = s.counts;
  const parts = [
    plural(s.keys.length, s.container === "object" ? "key" : "position"),
    ...([
      [c.changed, s.container === "object" ? "changed" : "differ"],
      [c.added, "added"],
      [c.removed, "removed"],
      [c.unknown, "known after apply"],
      [c.partly, "partly known after apply"],
      [c.same, "unchanged"],
    ] as const)
      .filter(([n]) => n > 0)
      .map(([n, what]) => `${number(n)} ${what}`),
  ];
  return parts.join(" · ");
}

/**
 * Each key or position that differs, in a fold of its own unless it is one
 * row, then the unchanged ones named on one line. `stopped` is what a note
 * under it says was left out, for the caller to finish.
 */
function structureSplit(s: Split, spend: Spend): { html: string; stopped?: string } {
  const parts: string[] = [];
  const changed = s.keys.filter((k) => k.status !== "same");
  const array = s.container === "array";
  let drawn = 0;
  let why: string | undefined;
  for (const k of changed) {
    why = drawn >= STRUCTURE_KEYS ? `this view draws at most ${number(STRUCTURE_KEYS)}` : stopReason(spend);
    if (why !== undefined) break;
    const rows = keyRows(k, s.flags, spend);
    if (rows.rows === 0 && rows.cut !== undefined) {
      why = rows.cut;
      break;
    }
    const status = k.status as Exclude<KeyStatus, "same">;
    // A key that is one row is that row: its glyph and path say the rest.
    const html =
      rows.rows === 1 && rows.cut === undefined
        ? rows.html
        : `<details class="nb os-k os-${status}" open>` +
          `<summary><span class="os-g">${e(STATUS_GLYPH[status])}</span><span class="nb-name">${e(truncate(pathToString([k.key]), PATH_CHARS))}</span>` +
          `<span class="nb-n">${e(keyNote(k, rows.rows, rows.cut !== undefined, array))}</span></summary>` +
          `<div class="nb-body">${rows.html}${rows.cut !== undefined ? `<div class="hidden-note">${e(`# more rows under this ${array ? "position" : "key"} not shown: ${rows.cut}`)}</div>` : ""}</div>` +
          `</details>`;
    spend.page.chars -= html.length;
    parts.push(html);
    drawn++;
  }
  const stopped = why === undefined ? undefined : `# ${plural(changed.length - drawn, `more ${array ? "changed position" : "changed key"}`)} not shown: ${why}.`;
  const same = s.keys.filter((k) => k.status === "same");
  if (same.length > 0) {
    const names = same.slice(0, UNCHANGED_NAMES).map((k) => truncate(pathToString([k.key]), NAME_CHARS));
    const more = same.length > UNCHANGED_NAMES ? ", …" : "";
    parts.push(`<p class="os-un">${e(`${number(same.length)} unchanged: ${names.join(", ")}${more}`)}</p>`);
  }
  return { html: parts.join(""), ...(stopped !== undefined ? { stopped } : {}) };
}

/* ------------------------------------------------------------------ *
 * raw JSON view
 * ------------------------------------------------------------------ */

const note = (text: string) => `<p class="od-note">${e(text)}</p>`;

/** The line diff of the whole value, or a note on why there is none; `drawn` says which. */
function rawView(change: OutputChange, spend: Spend, heading: string): { html: string; drawn: boolean } {
  const none = (html: string) => ({ html, drawn: false });
  if (change.unknown) return none(note("The value after apply is not known yet, so there is nothing to compare."));
  if (change.afterUnknown !== undefined) {
    return none(note("No line diff: parts of the value after apply are not known yet, and the plan leaves them out of it. Structure marks them."));
  }
  const { before, after } = sides(change);
  const present = ([["before", before], ["after", after]] as const).filter(([, v]) => v !== undefined) as [string, JsonValue][];
  const bytes = present.map(([, v]) => jsonBytes(v));
  if (bytes.some((n) => n > LONG_VALUE_MAX_CHARS)) {
    return none(note(`No line diff: the value is ${byteSize(Math.max(...bytes))} as JSON, over the ${byteSize(LONG_VALUE_MAX_CHARS)} a line diff takes.`));
  }
  const spentNote = longNote(spend);
  if (spentNote) return none(spentNote);
  const sidesOut: Side[] = [];
  for (let i = 0; i < present.length; i++) {
    const lines = formatValueLines(present[i]![1], { lines: RAW_LINES, chars: LONG_VALUE_MAX_CHARS });
    if (!lines) return none(note("No line diff: the value runs to too many lines to format."));
    sidesOut.push({ text: "", lines, finalNewline: false, eol: "none", bytes: bytes[i]! });
  }
  const twoSided = sidesOut.length === 2;
  const value: LongValue = {
    format: "json",
    sameJson: false,
    origin: "value",
    ...(present[0]![0] === "before" ? { before: sidesOut[0]! } : {}),
    ...(twoSided ? { after: sidesOut[1]! } : present[0]![0] === "after" ? { after: sidesOut[0]! } : {}),
  };
  const attr: AttrChange = {
    path: "value",
    segments: ["value"],
    kind: twoSided ? "update" : present[0]![0] === "after" ? "add" : "remove",
    before,
    after,
    ...flagsOf(change),
    unknown: false,
    forcesReplacement: false,
  };
  const same =
    twoSided && sidesOut[0]!.lines.length === sidesOut[1]!.lines.length && sidesOut[0]!.lines.every((line, i) => line === sidesOut[1]!.lines[i]);
  const lead = same ? note(sameText(change.action)) : "";
  const html = `${lead}<div class="dl ${kindClassOf(attr)} dl-lv">${renderLongValue(attr, value, [spend.long, spend.page.long], attrGlyph(attr), VALUE_PATH, heading)}</div>`;
  // Drawn whole or not at all: escaping can make the markup several times the characters drawn.
  if (html.length > spend.page.chars) return none(note(`No line diff: ${WHY_PAGE_CHARS} before this one.`));
  return { html, drawn: true };
}

/* ------------------------------------------------------------------ *
 * detail block
 * ------------------------------------------------------------------ */

interface Row {
  entry: OutputEntry;
  deep: boolean;
  split: Split | undefined;
  size: { bytes?: number; why?: string };
  summary: string;
  /** The type line in full, for the detail; `shortType` for the table. */
  type: string;
  shortType: string;
}

function analyse(entry: OutputEntry): Row {
  const change = entry.change;
  const deep = change !== undefined && !entry.masked && isTooDeep(change);
  const s = change && !entry.masked && !change.unknown && !deep ? split(change) : undefined;
  return {
    entry,
    deep,
    split: s,
    size: sizeOf(entry, deep),
    summary: outputSummary(entry, s, deep),
    type: entry.change ? outputTypeHtml(entry, deep) : "",
    shortType: outputTypeHtml(entry, deep, true),
  };
}

/** A changed output's detail: its name, once, and what changed. */
function renderDetail(row: Row, spend: Spend): string {
  const { entry } = row;
  const change = entry.change!;
  const heading = entry.heading!;
  const head = [
    `<div class="od-head">`,
    // Focus lands here when a row is opened from the keyboard.
    `<h3 class="od-name" id="${e(heading)}" tabindex="-1">${sr("Output ")}${e(entry.name)}</h3>`,
    tag(entry.action),
    shownSensitive(entry),
    row.type ? `<span class="od-ty">${row.type}</span>` : "",
    row.size.bytes !== undefined ? `<span class="od-chip">${e(byteSize(row.size.bytes))}${sr(" as JSON")}</span>` : "",
    `</div>`,
  ].join("");

  const start = spend.page.chars;
  let body: string;
  if (entry.masked) {
    body = `<div class="od-v od-vn">${note(`${SENSITIVE_TEXT} Terraform marks this output sensitive, so the report holds nothing of its value: no size, shape or comparison.`)}</div>`;
  } else if (row.deep) {
    body = `<div class="od-v od-vn">${note(`The value is ${DEEP}: not compared, measured or counted. A report keeps no value that deep.`)}</div>`;
  } else {
    let structure: string;
    let stopped: string | undefined;
    if (row.split) {
      const drawn = structureSplit(row.split, spend);
      structure = `<p class="od-sum">${e(splitHeader(row.split))}</p>${drawn.html}`;
      stopped = drawn.stopped;
    } else {
      structure = `<p class="od-sum">${e(row.summary)}</p>${singleRow(change, spend, heading)}`;
    }
    // What the keys took is in already; this counts the whole view once.
    spend.page.chars = start - head.length - structure.length;
    const raw = rawView(change, spend, heading);
    // Raw JSON has the value line by line only where it drew a line diff.
    const left = stopped === undefined ? "" : `<p class="hidden-note">${e(`${stopped}${raw.drawn ? " See Raw JSON." : ""}`)}</p>`;
    body =
      `<div class="od-v od-vs"><div class="od-vh">Structure</div>${structure}${left}</div>` +
      `<div class="od-v od-vr"><div class="od-vh">Raw JSON</div>${raw.html}</div>`;
  }
  return `<section class="od" id="${e(entry.id)}" aria-labelledby="${e(heading)}">${head}${body}</section>`;
}

/* ------------------------------------------------------------------ *
 * panel
 * ------------------------------------------------------------------ */

/** The orders the table can take, each a rank per row; the server draws the first. */
export interface OutputOrders {
  size: number[];
  name: number[];
  change: number[];
}

function rankBy(n: number, compare: (a: number, b: number) => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => compare(a, b) || a - b);
  const rank = new Array<number>(n);
  order.forEach((row, i) => (rank[row] = i));
  return rank;
}

/**
 * Every sort order as a rank per entry: largest first with the rows that
 * have no size (sensitive, or not known yet) last; by name; by change, the
 * most consequential first. Ties go by name, then by place in the model, so
 * the orders are total and the same on every render.
 */
export function outputOrders(entries: readonly OutputEntry[], sizes: readonly (number | undefined)[]): OutputOrders {
  // Lowered once: a name can be hundreds of characters long, and a sort compares it often.
  const lower = entries.map((entry) => entry.name.toLowerCase());
  const byName = (a: number, b: number) => compareText(lower[a]!, lower[b]!) || compareText(entries[a]!.name, entries[b]!.name);
  return {
    size: rankBy(entries.length, (a, b) => {
      const sa = sizes[a];
      const sb = sizes[b];
      if (sa === undefined || sb === undefined) return sa === sb ? byName(a, b) : sa === undefined ? 1 : -1;
      return sb - sa || byName(a, b);
    }),
    name: rankBy(entries.length, byName),
    change: rankBy(entries.length, (a, b) => ACTION_RANK[entries[a]!.action] - ACTION_RANK[entries[b]!.action] || byName(a, b)),
  };
}

/** The sortable header of a column. Without the script it is plain text, never a dead button. */
function sortHead(column: string, label: string, sort: string, current: string): string {
  const state = sort !== current ? "" : sort === "size" ? ` aria-sort="descending"` : sort === "name" ? ` aria-sort="ascending"` : ` aria-sort="other"`;
  return (
    `<th scope="col" class="oc-${column}" data-os-col="${sort}"${state}>` +
    `<button type="button" class="ot-sort dv-js" data-os="${sort}">${e(label)}</button><span class="ot-nojs">${e(label)}</span></th>`
  );
}

/**
 * One row of the table. With a detail, the name links to it and the row
 * points at it; without one, the row itself carries the id a link names.
 */
function tableRow(ws: WorkspaceReport, row: Row, orders: OutputOrders, i: number, detail: boolean): string {
  const { entry, size, summary, shortType: type } = row;
  const flags = `${entry.sensitive ? ` data-sens="1"` : ""}${entry.action === "no-op" ? ` data-noop="1"` : ""}`;
  const sizeCell =
    size.bytes !== undefined ? e(byteSize(size.bytes)) : `<span aria-hidden="true">—</span>${sr(`no size: ${size.why ?? ""}`)}`;
  const target = detail ? ` data-od="${e(entry.id)}"` : ` id="${e(entry.id)}"`;
  const name = detail
    ? // The link format of `hashFor` in html.ts, which the client resolves.
      `<a class="or-link" href="#${e(encodeURIComponent(ws.slug))}/outputs/${e(encodeURIComponent(entry.id))}">${e(entry.name)}</a>`
    : `<span class="or-nm">${e(entry.name)}</span>`;
  const missing = entry.change && !detail ? `<span class="or-nd">No detail: ${e(WHY_PAGE_CHARS)}.</span>` : "";
  return (
    `<tr class="or"${target} data-rs="${orders.size[i]}" data-rn="${orders.name[i]}" data-rc="${orders.change[i]}"${flags}>` +
    `<th scope="row" class="or-name">${name}${shownSensitive(entry)}${type ? `<span class="or-ty">${type}</span>` : ""}</th>` +
    `<td class="or-act">${tag(entry.action)}</td><td class="or-size">${sizeCell}</td><td class="or-sum">${e(summary)}${missing}</td></tr>`
  );
}

/**
 * The Outputs panel of one workspace, drawn from `budget`, the page's budget
 * for outputs: the rows in the order the table opens in while it lasts, then
 * the details of the changed outputs listed, in the same order.
 */
export function renderOutputsPanel(ws: WorkspaceReport, entries: readonly OutputEntry[], budget: OutputsBudget): string {
  // The panels after this one keep their shares, whatever this one holds.
  budget.waiting = Math.max(0, budget.waiting - 1);
  const later = budget.waiting;
  reserve(budget, later, 1);
  const start = budget.chars;
  const rows = entries.map(analyse);
  const orders = outputOrders(
    entries,
    rows.map((r) => r.size.bytes),
  );
  const order = rows.map((_, i) => i).sort((a, b) => orders.size[a]! - orders.size[b]!);

  // Rows first, so every output the budget reaches is at least listed.
  const listed: number[] = [];
  for (const i of order) {
    // A changed output's row is drawn one of two ways, as its detail turns out: count the longer.
    const cost = Math.max(
      tableRow(ws, rows[i]!, orders, i, false).length,
      rows[i]!.entry.change ? tableRow(ws, rows[i]!, orders, i, true).length : 0,
    );
    if (cost > budget.chars) break;
    budget.chars -= cost;
    listed.push(i);
  }
  const details = new Map<number, string>();
  for (const i of listed) {
    const row = rows[i]!;
    if (!row.entry.change || budget.chars < DETAIL_ROOM) continue;
    const before = budget.chars;
    const html = renderDetail(row, { long: { rows: OUTPUT_LONG_ROWS, chars: OUTPUT_LONG_CHARS }, rows: STRUCTURE_ROWS, page: budget });
    budget.chars = before - html.length;
    details.set(i, html);
  }
  const notListed = order.length - listed.length;
  const noDetail = listed.filter((i) => rows[i]!.entry.change && !details.has(i)).length;

  const changed = ws.outputs.length;
  const unchangedListed = entries.length - changed;
  const sensitiveShown = listed.filter((i) => rows[i]!.entry.sensitive && rows[i]!.entry.change).length;
  const anySensitive = listed.some((i) => rows[i]!.entry.sensitive);

  const controls: string[] = [];
  if (unchangedListed > 0) {
    controls.push(
      `<span class="seg" role="group" aria-label="Outputs shown">` +
        `<button type="button" data-of="changed" aria-pressed="true">Changed <span class="n">${changed}</span></button>` +
        `<button type="button" data-of="all" aria-pressed="false">All <span class="n">${entries.length}</span></button></span>`,
    );
  }
  if (anySensitive) {
    // Counts the sensitive rows the other filter lists, and is off at none.
    controls.push(
      `<span class="seg"><button type="button" class="fold-btn js-osens" aria-pressed="false"${sensitiveShown === 0 ? " disabled" : ""}>Sensitive only <span class="n">${sensitiveShown}</span></button></span>`,
    );
  }
  const bar = controls.length > 0 ? `<div class="ot-bar dv-js" role="group" aria-label="Filter outputs">${controls.join("")}</div>` : "";

  const table = [
    `<div class="ot-scroll"><table class="ot-table">`,
    `<caption class="sr">${e(`Outputs of ${ws.label}`)}</caption>`,
    `<thead><tr>`,
    sortHead("name", "Output", "name", "size"),
    sortHead("act", "Change", "change", "size"),
    sortHead("size", "Size (JSON)", "size", "size"),
    `<th scope="col" class="oc-sum">Summary</th>`,
    `</tr></thead>`,
    `<tbody>${listed.map((i) => tableRow(ws, rows[i]!, orders, i, details.has(i))).join("")}</tbody></table></div>`,
    `<p class="ot-none" hidden>No output matches these filters.</p>`,
  ].join("");

  const total = ws.unchangedOutputs?.total ?? 0;
  const notes = [
    total > unchangedListed
      ? `<div class="banner">Showing ${number(unchangedListed)} of ${number(total)} unchanged outputs; the rest are only counted.</div>`
      : "",
    notListed > 0 ? `<div class="banner">${e(`${plural(notListed, "more output")} not drawn: ${WHY_PAGE_CHARS}.`)}</div>` : "",
    noDetail > 0 ? `<div class="banner">${e(`No detail drawn for ${plural(noDetail, "changed output")}: ${WHY_PAGE_CHARS}. Their rows still say what changed.`)}</div>` : "",
    // A report drawn with sensitive values shown draws a sensitive output like any other.
    `<p class="panel-note ot-note">Size (JSON) is the value's UTF-8 bytes, written as compact JSON; ${ws.unmasked ? "a value" : "a sensitive value, one"} not known until apply, ` +
      `or one ${DEEP} has none. A type set as code, like <code class="ty">map(string)</code>, is terraform's own, from the plan; ` +
      `where the plan states none, plain text names the JSON value, like "JSON object · 3 keys". Lists are compared position by position. ` +
      `An output this plan leaves alone is listed with its type and size, never its value${ws.unmasked ? ". A sensitive output is shown like any other, and marked sensitive." : "; a sensitive one by name only."}</p>`,
  ].join("");

  const pane = [
    `<div class="od-pane">`,
    `<div class="od-bar dv-js">`,
    `<span class="seg" role="group" aria-label="Detail view">`,
    `<button type="button" data-ov="structure" aria-pressed="true">Structure</button>`,
    `<button type="button" data-ov="raw" aria-pressed="false">Raw JSON</button></span>`,
    `<span class="od-nav">`,
    `<button type="button" class="icon-btn js-ostep" data-step="-1">Previous output <span class="kbd" aria-hidden="true">k</span></button>`,
    `<button type="button" class="icon-btn js-ostep" data-step="1">Next output <span class="kbd" aria-hidden="true">j</span></button>`,
    // Last in the bar, so it is one Shift+Tab from a detail's heading.
    `<button type="button" class="icon-btn js-oback">Back to table</button>`,
    `</span></div>`,
    `<p class="od-note od-empty dv-js" hidden>The selected output has no detail: its row is all this page shows of it.</p>`,
    `<div class="od-list">${listed.filter((i) => details.has(i)).map((i) => details.get(i)!).join("")}</div>`,
    `</div>`,
  ].join("");

  // `.ot-host` is the size the stylesheet asks about before it puts the
  // detail beside the table.
  const html = [
    bar,
    `<div class="ot-host"><div class="ot">`,
    `<div class="ot-main">${table}${notes}</div>`,
    pane,
    `</div></div>`,
    `<div class="sr ot-live" role="status"></div>`,
  ].join("");
  budget.chars = start - html.length;
  reserve(budget, later, -1);
  return html;
}
