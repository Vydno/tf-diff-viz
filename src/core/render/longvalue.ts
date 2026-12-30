/**
 * Long string values in a resource card, a policy or a script, shown as a
 * line diff instead of two walls of text.
 *
 * Only what the plan holds is shown, and every transformation is named on
 * the page: a value is "JSON" when `JSON.parse` accepts it and gives an object
 * or array, and is then shown formatted with sorted keys (see jsonfmt.ts);
 * any other value with line breaks is "text", shown as it is. Masked and
 * unknown values never get here: they keep their placeholders. A sensitive
 * value a report shows is drawn like any other, with its mark and without
 * Copy; where it has no line diff, `renderPlainRow` draws it whole.
 *
 * The page stays bounded whatever the plan holds: the diff search is bounded
 * (linediff.ts), and each value, each card and the whole page draw at most a
 * budget of lines and characters, saying what they left out.
 */
import type { AttrChange } from "../types";
import { formatJsonLines } from "../jsonfmt";
import { diffLines, foldDiff, splitLines, type Segment } from "../linediff";
import { utf8Length } from "../hash";
import { escapeHtml } from "../util";
import { formatValue } from "./format";
import { INLINE_VALUE_BUDGET, hidesAfter, hidesBefore, renderAttrRow, sensitiveMark, showsSensitive, sr } from "./rows";

const e = escapeHtml;

/** Strings longer than this keep the plain block, cut at 400 characters. */
export const LONG_VALUE_MAX_CHARS = 2_000_000;
/** Lines one value draws, folded ones included, and the characters on them. */
export const VALUE_ROWS = 1_000;
export const VALUE_CHARS = 100_000;
/** The same for every long value of one card together. */
export const CARD_ROWS = 2_000;
export const CARD_CHARS = 200_000;
/**
 * The same for every long value of one page, all workspaces together, taken
 * in document order. Raw copies kept for Copy count toward the characters.
 */
export const PAGE_ROWS = 100_000;
export const PAGE_CHARS = 10_000_000;
/** A longer line is cut on screen, which takes Copy away from its value. */
export const LINE_CHARS = 10_000;
/** Raw JSON kept for Copy and the "as in the plan" view only up to this. */
export const RAW_CHARS = 100_000;
/** A diff of at most this many lines shows whole; a longer one folds. */
export const SHOW_WHOLE = 20;
/** Unchanged lines kept next to a change. */
export const CONTEXT = 3;
/** A fold hides at least this many lines: a fold of one line is no shorter than the line. */
const MIN_FOLD = 2;

/** What is left of a budget; long values draw from it in the order the page shows them. */
export interface Budget {
  rows: number;
  chars: number;
}

export function cardBudget(): Budget {
  return { rows: CARD_ROWS, chars: CARD_CHARS };
}

/** One per page render, passed down to every card that may draw a long value. */
export function pageBudget(): Budget {
  return { rows: PAGE_ROWS, chars: PAGE_CHARS };
}

/** The line endings a side has: none (a single line), LF, CRLF, or both. */
type Eol = "none" | "LF" | "CRLF" | "mixed";

export interface Side {
  /** The string as in the plan. */
  text: string;
  /** Shown lines: formatted for JSON, as split for text. */
  lines: string[];
  finalNewline: boolean;
  eol: Eol;
  /** Size to state instead of `text`'s, for a side that is a value and not a string. */
  bytes?: number;
}

export interface LongValue {
  format: "json" | "text";
  /** JSON whose two sides format the same: the text diff is shown instead, and says why. */
  sameJson: boolean;
  before?: Side;
  after?: Side;
  /**
   * `"value"`: the sides are plan values this tool formatted (an output's),
   * not strings. There is no plan text to keep for Copy, which takes the
   * formatted lines shown, and only while all of them are.
   */
  origin?: "value";
}

/** A NUL, or a surrogate without its pair: neither survives the trip into the page. */
const UNCARRIABLE = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** A string the page can carry exactly, so Copy can give it back as it was. */
function carriable(text: string): boolean {
  return !UNCARRIABLE.test(text);
}

function eolOf(text: string): Eol {
  const crlf = text.includes("\r\n");
  const lf = /(?:^|[^\r])\n/.test(text);
  return crlf ? (lf ? "mixed" : "CRLF") : lf ? "LF" : "none";
}

function textSide(text: string): Side {
  const { lines, finalNewline } = splitLines(text);
  return { text, lines, finalNewline, eol: eolOf(text) };
}

/**
 * A row whose values may be digested: neither side sensitive, shown or not,
 * and nothing in it known only after apply, wholly or in part. The review
 * fingerprint's digest of values (card.ts) takes exactly these rows.
 */
export function openValues(attr: AttrChange): boolean {
  return !(attr.beforeSensitive || attr.afterSensitive || attr.unknown || attr.partlyUnknown === true);
}

/**
 * A row whose values may be diffed, parsed and measured: both are in the
 * report and shown, and known in full. On a masked page these are the rows
 * `openValues` admits; a page that shows sensitive values adds those.
 */
function drawnValues(attr: AttrChange): boolean {
  return !(hidesBefore(attr) || hidesAfter(attr) || attr.unknown || attr.partlyUnknown === true);
}

/**
 * The long value a row shows, or `undefined` for a row that keeps the plain
 * rendering. A string with a line break is a line diff. A single-line string
 * is one only when it does not fit on the row and is a JSON object or array;
 * any other stays a plain row, as does anything masked or unknown, a
 * non-string, and a string over LONG_VALUE_MAX_CHARS.
 */
export function longValueOf(attr: AttrChange): LongValue | undefined {
  if (!drawnValues(attr)) return undefined;
  const sides = [attr.before, attr.after];
  // A side is shown when it is a string; the other may only be absent or null.
  if (sides.some((v) => v !== undefined && v !== null && typeof v !== "string")) return undefined;
  const before = typeof attr.before === "string" && attr.kind !== "add" ? attr.before : undefined;
  const after = typeof attr.after === "string" && attr.kind !== "remove" ? attr.after : undefined;
  const present = [before, after].filter((v): v is string => v !== undefined);
  if (present.length === 0 || present.some((v) => v.length > LONG_VALUE_MAX_CHARS)) return undefined;

  const broken = present.some((v) => v.includes("\n"));
  if (!broken) {
    // The same test the plain row uses to stay on one line.
    const inline = formatValue(attr.before, { pretty: true }).length + formatValue(attr.after, { pretty: true }).length;
    if (inline <= INLINE_VALUE_BUDGET) return undefined;
  }

  // JSON when every side that holds a document parses as one. An empty
  // string holds none: it stays on the row as `""`, as a null side does, and
  // the line diff shows the other side alone.
  const doc = (text: string | undefined) => (text === "" ? undefined : text);
  const docs = { before: doc(before), after: doc(after) };
  const json = {
    before: docs.before === undefined ? undefined : formatJsonLines(docs.before),
    after: docs.after === undefined ? undefined : formatJsonLines(docs.after),
  };
  const isJson =
    (docs.before !== undefined || docs.after !== undefined) &&
    (docs.before === undefined || json.before !== undefined) &&
    (docs.after === undefined || json.after !== undefined);
  if (isJson) {
    const side = (text: string | undefined, lines: string[] | undefined): Side | undefined =>
      text === undefined || lines === undefined ? undefined : { text, lines, finalNewline: false, eol: "none" };
    const formatted = { before: side(docs.before, json.before), after: side(docs.after, json.after) };
    const same =
      formatted.before !== undefined &&
      formatted.after !== undefined &&
      formatted.before.lines.length === formatted.after.lines.length &&
      formatted.before.lines.every((line, i) => line === formatted.after!.lines[i]);
    if (!same) return { format: "json", sameJson: false, ...defined(formatted) };
    return { format: "text", sameJson: true, ...defined({ before: textSide(before!), after: textSide(after!) }) };
  }
  if (!broken) return undefined;
  return {
    format: "text",
    sameJson: false,
    ...defined({ before: before === undefined ? undefined : textSide(before), after: after === undefined ? undefined : textSide(after) }),
  };
}

function defined(sides: { before: Side | undefined; after: Side | undefined }): { before?: Side; after?: Side } {
  return { ...(sides.before ? { before: sides.before } : {}), ...(sides.after ? { after: sides.after } : {}) };
}

/* ------------------------------------------------------------------ *
 * rendering
 * ------------------------------------------------------------------ */

/** A whole number with thousands separators, as `toLocaleString("en-US")` writes it, without its cost. */
export function number(n: number): string {
  const text = String(n);
  return n < 1000 && n > -1000 ? text : text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "840 B", "12.6 kB", "3.1 MB". */
export function byteSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} kB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function size(side: Side): string {
  return byteSize(side.bytes ?? utf8Length(side.text));
}

function plural(n: number, word: string): string {
  return `${number(n)} ${word}${n === 1 ? "" : "s"}`;
}

/** Text for inside an element: a carriage return survives as a character reference. */
function textHtml(text: string): string {
  return e(text).replace(/\r/g, "&#13;").replace(/\u0000/g, "�");
}

/**
 * Text for a `<pre>`. The HTML parser drops one line break right after the
 * start tag, even one written as `&#10;`, so one is written there for it to
 * drop: a value that starts with a line break keeps it.
 */
export function preHtml(text: string): string {
  return `\n${textHtml(text)}`;
}

/** One line's text; a line over LINE_CHARS is cut and says by how much. */
function lineCell(line: string): string {
  if (line.length <= LINE_CHARS) return textHtml(line);
  return `<span>${textHtml(line.slice(0, LINE_CHARS))}<span class="lcut">… ${plural(line.length - LINE_CHARS, "more character")}</span></span>`;
}

const cost = (line: string) => Math.min(line.length, LINE_CHARS);

/** "(3–9)", or "(3–9 before, 5–11 after)" when the sides number them apart. */
function range(a: number, b: number, n: number): string {
  if (a === b) return `(${number(a + 1)}–${number(a + n)})`;
  return `(${number(a + 1)}–${number(a + n)} before, ${number(b + 1)}–${number(b + n)} after)`;
}

interface Drawn {
  html: string;
  /** Lines drawn, folded ones included. */
  rows: number;
  chars: number;
  /** Closed folds the page holds, which Expand all opens. */
  folds: number;
  /** Every line of the side Copy takes is in the page, none of them cut. */
  complete: boolean;
}

/** Segments for a single side: whole up to SHOW_WHOLE lines (or one fold's worth more), else the first ones and a fold. */
function singleSegments(n: number): Segment[] {
  if (n - SHOW_WHOLE < MIN_FOLD) return [{ kind: "context", a: 0, b: 0, n }];
  return [
    { kind: "context", a: 0, b: 0, n: SHOW_WHOLE },
    { kind: "fold", a: SHOW_WHOLE, b: SHOW_WHOLE, n: n - SHOW_WHOLE },
  ];
}

/** How many lines from the top fit in a budget. */
function fitting(lines: readonly string[], limit: Budget): number {
  let n = 0;
  let chars = 0;
  while (n < lines.length && n < limit.rows) {
    const c = cost(lines[n]!);
    if (chars + c > limit.chars) break;
    chars += c;
    n++;
  }
  return n;
}

/** "700 removed, 700 added and 12 unchanged lines" */
function leftOut(left: { del: number; ins: number; same: number }): string {
  const parts = [
    left.del > 0 ? `${number(left.del)} removed` : "",
    left.ins > 0 ? `${number(left.ins)} added` : "",
    left.same > 0 ? `${number(left.same)} unchanged` : "",
  ].filter((part) => part !== "");
  const total = left.del + left.ins + left.same;
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts.join("");
  return `${list} line${total === 1 ? "" : "s"}`;
}

/**
 * Draw segments within a budget. Context and changes come first: they are
 * what the reader must see. Folds hold their lines only while the budget
 * allows, each whole or not at all; one that does not fit says so instead.
 * A folded run is one block of text, which the client numbers when it opens.
 */
function draw(
  segments: readonly Segment[],
  a: readonly string[],
  b: readonly string[],
  single: boolean,
  limit: Budget,
): Drawn {
  const essential = { rows: 0, chars: 0 };
  for (const seg of segments) {
    if (seg.kind === "context") {
      essential.rows += seg.n;
      for (let i = 0; i < seg.n; i++) essential.chars += cost(a[seg.a + i]!);
    } else if (seg.kind === "change") {
      essential.rows += seg.del + seg.ins;
      for (let i = 0; i < seg.del; i++) essential.chars += cost(a[seg.a + i]!);
      for (let i = 0; i < seg.ins; i++) essential.chars += cost(b[seg.b + i]!);
    }
  }
  const spare = { rows: limit.rows - essential.rows, chars: limit.chars - essential.chars };

  const out: string[] = [];
  let rows = 0;
  let chars = 0;
  let folds = 0;
  let complete = true;
  // Once a line does not fit, the rest is counted, by kind, and not drawn.
  let stopped = false;
  const left = { del: 0, ins: 0, same: 0 };

  const fits = (c: number) => rows + 1 <= limit.rows && chars + c <= limit.chars;
  const take = (line: string) => {
    rows++;
    chars += cost(line);
    if (line.length > LINE_CHARS) complete = false;
  };
  // A line: its kind (lc unchanged, ld removed, la added, ls the only side),
  // its numbers, which the stylesheet draws and reads out ("removed line
  // 12:") so they stay out of a selection and out of Copy, and its text.
  const row = (cls: string, oldNo: number | undefined, newNo: number | undefined, line: string) => {
    take(line);
    const o = oldNo === undefined ? "" : ` data-o="${oldNo + 1}"`;
    const n = newNo === undefined ? "" : ` data-n="${newNo + 1}"`;
    return `<li class="${cls}"${o}${n}>${lineCell(line)}</li>`;
  };
  const contextRow = (i: number, j: number) => (single ? row("ls", i, undefined, a[i]!) : row("lc", i, j, a[i]!));

  for (const seg of segments) {
    if (stopped) {
      if (seg.kind === "change") {
        left.del += seg.del;
        left.ins += seg.ins;
      } else {
        left.same += seg.n;
      }
      continue;
    }
    if (seg.kind === "fold") {
      let need = 0;
      for (let i = 0; i < seg.n; i++) need += cost(a[seg.a + i]!);
      const what = single ? `⋯ ${plural(seg.n, "more line")} ${range(seg.a, seg.b, seg.n)}` : `⋯ ${plural(seg.n, "unchanged line")} ${range(seg.a, seg.b, seg.n)}`;
      if (seg.n <= spare.rows && need <= spare.chars) {
        spare.rows -= seg.n;
        spare.chars -= need;
        // The lines as one text, its first line's numbers on the fold: a
        // page without the script still shows them when the fold opens.
        const lines: string[] = [];
        for (let i = 0; i < seg.n; i++) {
          const line = a[seg.a + i]!;
          take(line);
          lines.push(lineCell(line));
        }
        const numbers = single ? ` data-o="${seg.a + 1}"` : ` data-o="${seg.a + 1}" data-n="${seg.b + 1}"`;
        out.push(`<li class="lf"${numbers}><details><summary>${e(what)}</summary><pre class="lfp">\n${lines.join("\n")}</pre></details></li>`);
        folds++;
      } else {
        out.push(`<li class="lf lf-x">${e(what)}, not included in this page</li>`);
        complete = false;
      }
      continue;
    }
    if (seg.kind === "context") {
      for (let i = 0; i < seg.n; i++) {
        if (!fits(cost(a[seg.a + i]!))) {
          stopped = true;
          left.same += seg.n - i;
          break;
        }
        out.push(contextRow(seg.a + i, seg.b + i));
      }
      continue;
    }
    // A change: its removed lines, then its added ones. When not all of them
    // fit, the two sides take turns, the added side first, so neither is
    // left out for the other.
    let del = seg.del;
    let ins = seg.ins;
    let need = 0;
    for (let i = 0; i < seg.del; i++) need += cost(a[seg.a + i]!);
    for (let i = 0; i < seg.ins; i++) need += cost(b[seg.b + i]!);
    if (rows + del + ins > limit.rows || chars + need > limit.chars) {
      stopped = true;
      let r = rows;
      let c = chars;
      let d = 0;
      let n = 0;
      let moreDel = d < seg.del;
      let moreIns = n < seg.ins;
      while (moreDel || moreIns) {
        if (moreIns) {
          const cc = cost(b[seg.b + n]!);
          if (r + 1 <= limit.rows && c + cc <= limit.chars) {
            r++;
            c += cc;
            n++;
            moreIns = n < seg.ins;
          } else {
            moreIns = false;
          }
        }
        if (moreDel) {
          const cc = cost(a[seg.a + d]!);
          if (r + 1 <= limit.rows && c + cc <= limit.chars) {
            r++;
            c += cc;
            d++;
            moreDel = d < seg.del;
          } else {
            moreDel = false;
          }
        }
      }
      left.del += seg.del - d;
      left.ins += seg.ins - n;
      del = d;
      ins = n;
    }
    const lines: string[] = [];
    for (let i = 0; i < del; i++) lines.push(row("ld", seg.a + i, undefined, a[seg.a + i]!));
    for (let i = 0; i < ins; i++) lines.push(row("la", undefined, seg.b + i, b[seg.b + i]!));
    if (lines.length > 0) out.push(`<li class="lh"><ul>${lines.join("")}</ul></li>`);
  }
  if (stopped) {
    complete = false;
    const what = single ? plural(left.same, "more line") : leftOut(left);
    out.push(`<li class="lf lf-x">${e(`${what} of this value not included in this page`)}</li>`);
  }
  return { html: out.join(""), rows, chars, folds, complete };
}

/** Gutter width class: how many digits the largest line number has. */
function gutter(lines: number): string {
  return `lw${Math.min(7, Math.max(1, String(lines).length))}`;
}

/**
 * What a row says instead of a line diff once the card's or the page's
 * budget is spent: the row keeps its plain rendering, cut as before.
 */
export function budgetNote(spent: "card" | "page"): string {
  const text =
    spent === "page"
      ? `No line diff: this page reached its budget for long values (${number(PAGE_ROWS)} lines, ${number(PAGE_CHARS)} characters) before this one.`
      : `No line diff: this card reached its budget for long values (${number(CARD_ROWS)} lines, ${number(CARD_CHARS)} characters) before this one.`;
  return `<p class="lv-note">${e(text)}</p>`;
}

/** Characters of each value a plain row shows (`formatValue`'s default). */
const PLAIN_CHARS = 400;

/**
 * A row without a line diff. Its values are cut at PLAIN_CHARS, ending in "…",
 * but for a sensitive one the report shows: two keys can differ in their last
 * characters alone, so it is drawn whole. Such a row takes its characters out
 * of `budgets`, as a long value does, and one that does not fit, or is longer
 * than a value may be, says how much of it is shown.
 */
export function renderPlainRow(attr: AttrChange, folded: boolean, pathHtml: string, budgets: readonly Budget[], note?: string): string {
  if (!showsSensitive(attr)) return renderAttrRow(attr, folded, undefined, pathHtml, { note });
  const length = (value: AttrChange["before"]) => formatValue(value, { pretty: true, expand: true, maxLength: Infinity }).length;
  const sides = [
    ...(attr.kind === "add" ? [] : [{ name: "before", chars: length(attr.before) }]),
    ...(attr.kind === "remove" || attr.unknown ? [] : [{ name: "after", chars: length(attr.after) }]),
  ];
  const total = sides.reduce((sum, side) => sum + side.chars, 0);
  const room = budgets.some((b) => b.rows <= 0) ? 0 : Math.min(VALUE_CHARS, ...budgets.map((b) => b.chars));
  const max = total <= room ? Infinity : Math.max(PLAIN_CHARS, Math.floor(room / Math.max(1, sides.length)));
  for (const budget of budgets) budget.chars -= sides.reduce((sum, side) => sum + Math.min(side.chars, max), 0);

  // A cut value keeps one character less than `max`, for its "…".
  const cut = sides
    .filter((side) => side.chars > max)
    .map((side) => `the first ${number(max - 1)} of ${number(side.chars)} characters of the value${sides.length > 1 ? ` ${side.name}` : ""}`);
  const cutNote =
    cut.length === 0 ? "" : `<p class="lv-note">${e(`Cut: ${cut.join(" and ")} are shown.${sides.length > 1 ? " The two may differ in what is left out." : ""}`)}</p>`;
  return renderAttrRow(attr, folded, max, pathHtml, { note: `${note ?? ""}${cutNote}` });
}

/** "CRLF line endings", "line endings LF → CRLF"; nothing for LF alone. */
function endings(sides: readonly Side[]): string | undefined {
  const known = sides.map((side) => side.eol).filter((eol) => eol !== "none");
  if (known.length === 2 && known[0] !== known[1]) return `line endings ${known[0]} → ${known[1]}`;
  const eol = known[0];
  if (eol === "CRLF") return "CRLF line endings";
  if (eol === "mixed") return "mixed line endings";
  return undefined;
}

/**
 * The contents of a long value's row, inside `<div class="dl …">`: glyph,
 * path (`pathHtml`, already markup) and what the value is on one line, then
 * the line diff, or with one side the numbered lines. Draws within the value's
 * own budget and what is left of every one of `budgets`, and takes what it
 * draws out of each. `describedBy`, the id of an element that names the
 * value, stands in for the path in the buttons' and the diff's labels.
 */
export function renderLongValue(
  attr: AttrChange,
  value: LongValue,
  budgets: readonly Budget[],
  glyph: string,
  pathHtml: string,
  describedBy?: string,
): string {
  const { before, after } = value;
  const twoSided = before !== undefined && after !== undefined;
  const shown = (after ?? before)!;
  const limit: Budget = {
    rows: Math.min(VALUE_ROWS, ...budgets.map((b) => b.rows)),
    chars: Math.min(VALUE_CHARS, ...budgets.map((b) => b.chars)),
  };

  let drawn: Drawn;
  let removed = 0;
  let added = 0;
  let aligned = true;
  if (twoSided) {
    // A last line without its newline differs from the same line with one.
    const keys = (side: Side, other: Side) =>
      side.finalNewline === other.finalNewline || side.finalNewline || side.lines.length === 0
        ? side.lines
        : [...side.lines.slice(0, -1), `${side.lines[side.lines.length - 1]}\n`];
    const diff = diffLines(keys(before, after), keys(after, before));
    aligned = diff.aligned;
    let total = 0;
    for (const op of diff.ops) {
      total += op.n;
      if (op.op === "delete") removed += op.n;
      if (op.op === "insert") added += op.n;
    }
    // A short value shows whole: nothing folds, however far from a change.
    // Either way a removal and the addition next to it are one change, so
    // Split pairs them.
    const segments = total <= SHOW_WHOLE ? foldDiff(diff.ops, 0, Infinity) : foldDiff(diff.ops, CONTEXT, MIN_FOLD);
    drawn = draw(segments, before.lines, after.lines, false, limit);
  } else {
    // As many lines as the budget holds, from the top; the rest is counted.
    const n = shown.lines.length;
    const fit = fitting(shown.lines, limit);
    drawn = draw(singleSegments(fit), shown.lines, shown.lines, true, limit);
    if (fit < n) {
      drawn.html += `<li class="lf lf-x">${e(`${plural(n - fit, "more line")} of this value not included in this page`)}</li>`;
      drawn.complete = false;
    }
  }

  // Copy takes the value as in the plan. For text that is the lines on the
  // page; JSON is shown formatted, so its text travels in a view of its own.
  let raw = "";
  let copyRows = false;
  if (value.origin === "value") {
    // Formatted by JSON.stringify, which escapes whatever a page cannot carry.
    copyRows = drawn.complete;
  } else if (carriable(shown.text)) {
    if (value.format === "json") {
      const cost = shown.text.length;
      const room = Math.min(...budgets.map((b) => b.chars)) - drawn.chars;
      if (cost <= RAW_CHARS && cost <= room) {
        drawn.chars += cost;
        const label = twoSided ? "After, as in the plan" : "Value as in the plan";
        raw = `<details class="lv-raw"><summary>${label}</summary><pre class="lv-orig">${preHtml(shown.text)}</pre></details>`;
      }
    } else {
      copyRows = drawn.complete;
    }
  }
  for (const budget of budgets) {
    budget.rows -= drawn.rows;
    budget.chars -= drawn.chars;
  }

  const meta: string[] = [];
  if (value.format === "json") meta.push("formatted, keys sorted");
  meta.push(
    twoSided
      ? `${number(before.lines.length)} → ${plural(after.lines.length, "line")}`
      : plural(shown.lines.length, "line"),
  );
  meta.push(twoSided && size(before) !== size(after) && (before.text !== after.text || value.origin === "value") ? `${size(before)} → ${size(after)}` : size(shown));
  const eol = endings(twoSided ? [before, after] : [shown]);
  if (eol) meta.push(eol);

  const notes: string[] = [];
  if (value.sameJson) {
    notes.push("Both values are the same JSON once formatted with sorted keys; this is how their text differs.");
  }
  if (twoSided && before.finalNewline !== after.finalNewline) {
    notes.push(`The ${before.finalNewline ? "after" : "before"} value has no line break at the end.`);
  }
  if (!aligned) {
    notes.push("Too many lines differ to pair them up: the changed part is shown removed, then added.");
  }

  // Buttons name the attribute for a screen reader, which hears them out of the row.
  const forWhom = describedBy === undefined ? sr(` of ${attr.path}`) : "";
  const described = describedBy === undefined ? "" : ` aria-describedby="${e(describedBy)}"`;
  const buttons: string[] = [];
  if (drawn.folds > 0) {
    buttons.push(`<button type="button" class="icon-btn js-lv-all" aria-pressed="false"${described}>Expand all${forWhom}</button>`);
  }
  // A secret is shown, and never offered to the clipboard.
  if ((raw !== "" || copyRows) && !attr.beforeSensitive && !attr.afterSensitive) {
    const nl = copyRows && shown.finalNewline ? ` data-nl="1"` : "";
    buttons.push(
      `<button type="button" class="icon-btn js-lv-copy"${nl}${described}><span class="btl">${twoSided ? "Copy after" : "Copy value"}</span>${forWhom}</button>`,
    );
  }

  // An update with one side shown says what the other side is: null, or an
  // empty string, which holds no document.
  const other = !twoSided && attr.kind === "update" ? (after === undefined ? "after" : "before") : "";
  const otherText = other === "" ? "" : e(formatValue(other === "before" ? attr.before : attr.after));
  const head = [
    `<span class="dl-g">${e(glyph)}</span>`,
    `<div class="dl-body">`,
    `<span class="dl-p">${pathHtml}</span>${sensitiveMark(attr)}`,
    other === "before" ? `<span class="val val-before">${otherText}</span><span class="arrow">→</span>` : "",
    `<span class="lv-fmt">${value.format === "json" ? "JSON" : "text"}</span>`,
    `<span class="lv-meta">${e(meta.join(" · "))}</span>`,
    twoSided ? `<span class="lv-n"><span class="c-delete">-${number(removed)}</span><span class="c-create">+${number(added)}</span></span>` : "",
    other === "after" ? `<span class="arrow">→</span><span class="val val-after">${otherText}</span>` : "",
    attr.forcesReplacement ? `<span class="forces"># forces replacement</span>` : "",
    buttons.length > 0 ? `<span class="lv-acts dv-js">${buttons.join("")}</span>` : "",
    `</div>`,
  ].join("");

  const lines = twoSided ? Math.max(before.lines.length, after.lines.length) : shown.lines.length;
  const body = [
    `<div class="lv">`,
    notes.map((note) => `<p class="lv-note">${e(note)}</p>`).join(""),
    `<div class="ldv ${gutter(lines)}${twoSided ? "" : " ldv1"}" role="group" aria-label="${e(`${twoSided ? "Line diff" : "Lines"}${describedBy === undefined ? ` of ${attr.path}` : ""}`)}"${described}>`,
    `<ul class="ldi">${drawn.html}</ul></div>`,
    raw,
    `</div>`,
  ].join("");
  return head + body;
}
