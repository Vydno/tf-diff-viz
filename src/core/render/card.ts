/**
 * The inside of an open resource card in Changes and Data reads: a toolbar,
 * why and how a replacement happens, the changes that force it, the other
 * changes with those known only after apply last, attributes with nested
 * paths folded per top-level name, and the names of the unchanged ones.
 *
 * Everything shown is in the plan or the model; nothing is inferred. Grouping
 * is structural: rows whose path goes below a top-level name are grouped
 * under it, whatever terraform calls that name. Drift keeps its own rows.
 */
import type { AttrChange, ResourceChange } from "../types";
import { escapeHtml, pathToString } from "../util";
import { attrGlyph, knownActionReason } from "./format";
import { type Budget, budgetNote, cardBudget, longValueOf, openValues, renderLongValue, renderPlainRow } from "./longvalue";
import { valuesDigest } from "./review";
import { kindClassOf } from "./rows";

const e = escapeHtml;

/** A group of nested rows this small opens on arrival; a larger one stays closed. */
export const NESTED_OPEN_LIMIT = 10;

/** One row, or the rows under one top-level name. */
type Item =
  | { kind: "row"; index: number }
  | { kind: "group"; name: string | number; rows: number[] };

function itemRows(item: Item): number[] {
  return item.kind === "row" ? [item.index] : item.rows;
}

/** Map key for a path segment: a list index and a key of the same text stay apart. */
const segKey = (seg: string | number) => `${typeof seg}:${seg}`;

/**
 * Rows in plan order, with every row whose path has more than one segment
 * gathered under its first segment, where that name first appears. A name
 * with a single row under it is no group: the row stands alone.
 */
function itemsOf(attrs: readonly AttrChange[]): Item[] {
  const items: Item[] = [];
  const groups = new Map<string, Item & { kind: "group" }>();
  attrs.forEach((attr, index) => {
    const first = attr.segments[0];
    if (attr.segments.length < 2 || first === undefined) {
      items.push({ kind: "row", index });
      return;
    }
    const key = segKey(first);
    let group = groups.get(key);
    if (!group) {
      group = { kind: "group", name: first, rows: [] };
      groups.set(key, group);
      items.push(group);
    }
    group.rows.push(index);
  });
  return items.map((item) => (item.kind === "group" && item.rows.length === 1 ? { kind: "row", index: item.rows[0]! } : item));
}

/** Stable: rows known now first, then those known only after apply. */
function knownFirst(rows: readonly number[], attrs: readonly AttrChange[]): number[] {
  return [...rows.filter((i) => !attrs[i]!.unknown), ...rows.filter((i) => attrs[i]!.unknown)];
}

/**
 * A figure for rows some of which fold away as repeated changes: one text
 * per state of the fold toggle, which the stylesheet picks between as it
 * does the rows themselves.
 */
function figure(all: string, whileFolded: string, folded: number): string {
  return folded === 0 ? all : `<span class="n-all">${all}</span><span class="n-fold">${whileFolded}</span>`;
}

export interface CardBody {
  /**
   * Inside `<div class="res-body cb">`. The card toolbar (layout, wrapping,
   * Copy address, Link) only works with the script, which adds it to a card
   * as it opens, so a page without it shows no dead buttons.
   */
  html: string;
  /**
   * What a review mark is taken on: the content as drawn with no row
   * folded, each long value standing in by its place only, and a digest of
   * the full values of every row `openValues` admits, so a change past any
   * cut, or in a value the page's budget left undrawn, still counts. Nothing
   * in it depends on other cards. Worked out when read, and never from a
   * card that shows sensitive values: reading it there is an error, as the
   * mark of such a card is the masked one's (`ReviewIds`).
   */
  readonly fingerprint: string[];
}

/** A long value drawn as a line diff, or the note a plain row carries instead. */
type Long = { html: string } | { note: string };

/**
 * `folded[i]` says row i folds away as a repeated change; `foldNote` is the
 * line that says so, drawn after the rows. Long values draw from `page`,
 * shared by every card of the page in document order, as well as from the
 * card's own budget.
 */
export function renderCardBody(
  res: ResourceChange,
  folded: readonly boolean[],
  foldNote: string,
  page?: Budget,
): CardBody {
  const attrs = res.attrs;
  const budget = cardBudget();

  // Long values are drawn once, in the order the card shows them, out of
  // the card's and the page's budget; a folded copy of a row reuses the
  // drawing. With either budget spent, nothing is diffed: the row keeps its
  // plain form and says why.
  const longRows = new Map<number, Long | undefined>();
  const longOf = (i: number, pathHtml: string): Long | undefined => {
    if (longRows.has(i)) return longRows.get(i);
    const attr = attrs[i]!;
    const value = longValueOf(attr);
    let long: Long | undefined;
    if (value) {
      const spent = (b: Budget | undefined) => b !== undefined && (b.rows <= 0 || b.chars <= 0);
      if (spent(page)) long = { note: budgetNote("page") };
      else if (spent(budget)) long = { note: budgetNote("card") };
      else long = { html: renderLongValue(attr, value, page ? [budget, page] : [budget], attrGlyph(attr), pathHtml) };
    }
    longRows.set(i, long);
    return long;
  };

  /** The path with the part its group already names dimmed. */
  const pathHtml = (attr: AttrChange, depth: number): string => {
    if (depth === 0) return e(attr.path);
    const prefix = pathToString(attr.segments.slice(0, depth));
    if (prefix === "" || attr.path.length <= prefix.length || !attr.path.startsWith(prefix)) return e(attr.path);
    return `<span class="dl-pp">${e(prefix)}</span>${e(attr.path.slice(prefix.length))}`;
  };

  // `stand` (the fingerprint's pass): a long value is only its place.
  const row = (i: number, depth: number, fold: boolean, stand: boolean): string => {
    const attr = attrs[i]!;
    const path = pathHtml(attr, depth);
    const long = longOf(i, path);
    if (long !== undefined && stand) return `<lv ${i}>`;
    if (long !== undefined && "html" in long) {
      return `<div class="dl ${kindClassOf(attr)} dl-lv${fold ? " dl-rep" : ""}">${long.html}</div>`;
    }
    // At depth 0 `path` is the escaped path, as renderAttrRow would draw it.
    return renderPlainRow(attr, fold, path, page ? [budget, page] : [budget], long?.note);
  };

  const forces = (rows: readonly number[]) => rows.some((i) => attrs[i]!.forcesReplacement);
  const allFold = (rows: readonly number[], fold: (i: number) => boolean) => rows.length > 0 && rows.every(fold);

  const items = itemsOf(attrs);
  const forcing = items.filter((item) => forces(itemRows(item)));
  const rest = items.filter((item) => !forces(itemRows(item)));
  const unknownOnly = (item: Item) => itemRows(item).every((i) => attrs[i]!.unknown);
  const others = [...rest.filter((item) => !unknownOnly(item)), ...rest.filter(unknownOnly)];

  // A create, delete or read has no before and after to compare: its rows
  // are attributes, not changes.
  const changes = res.action === "update" || res.action === "replace";
  const rowsText = (rows: readonly number[], fold: (i: number) => boolean): string => {
    const n = rows.length;
    const f = rows.filter(fold).length;
    if (!changes) return figure(`${n} attribute${n === 1 ? "" : "s"}`, `${n - f} shown, ${f} folded`, f);
    return figure(`${n} changed`, `${n - f} changed, ${f} folded`, f);
  };

  const group = (item: Item & { kind: "group" }, fold: (i: number) => boolean, alone: boolean, inForces: boolean, stand: boolean): string => {
    const rows = knownFirst(item.rows, attrs);
    // Rows a level further down, under an index or key of their own: `[0]`,
    // `.settings`, `["key"]`. Clustered where the first of them appears; one
    // with a single row under it stays a row.
    const parts: string[] = [];
    const subs = new Map<string, { label: string; rows: number[] }>();
    const order: ({ row: number } | { sub: string })[] = [];
    for (const i of rows) {
      const segments = attrs[i]!.segments;
      if (segments.length < 3) {
        order.push({ row: i });
        continue;
      }
      const key = segKey(segments[1]!);
      let sub = subs.get(key);
      if (!sub) {
        const head = pathToString(segments.slice(0, 1));
        sub = { label: pathToString(segments.slice(0, 2)).slice(head.length), rows: [] };
        subs.set(key, sub);
        order.push({ sub: key });
      }
      sub.rows.push(i);
    }
    for (const entry of order) {
      if ("row" in entry) {
        parts.push(row(entry.row, 1, fold(entry.row), stand));
        continue;
      }
      const sub = subs.get(entry.sub)!;
      const subRows = knownFirst(sub.rows, attrs);
      if (subRows.length === 1) {
        parts.push(row(subRows[0]!, 1, fold(subRows[0]!), stand));
        continue;
      }
      parts.push(
        `<div class="nb-sub${allFold(subRows, fold) ? " dl-rep" : ""}"><div class="nb-sh">${e(sub.label)}</div>` +
          `${subRows.map((i) => row(i, 2, fold(i), stand)).join("")}</div>`,
      );
    }
    const open = inForces || alone || item.rows.length <= NESTED_OPEN_LIMIT;
    const name = pathToString([item.name]);
    return [
      // `nb-c` marks a block closed on arrival, which Collapse closes again.
      `<details class="nb${allFold(item.rows, fold) ? " dl-rep" : ""}${open ? "" : " nb-c"}"${open ? " open" : ""}>`,
      `<summary><span class="nb-name">${e(name)}</span>`,
      `<span class="nb-n">${rowsText(item.rows, fold)}</span>`,
      forces(item.rows) ? `<span class="flag flag-forces">forces replacement</span>` : "",
      `</summary>`,
      `<div class="nb-body">${parts.join("")}</div>`,
      `</details>`,
    ].join("");
  };

  // A section's badge counts the rows it holds; under Forces replacement a
  // block keeps its other rows, and the badge says how many force it.
  const sectionCount = (rows: readonly number[], fold: (i: number) => boolean, inForces: boolean): string => {
    const n = rows.length;
    const f = rows.filter(fold).length;
    const forcingRows = inForces ? rows.filter((i) => attrs[i]!.forcesReplacement).length : n;
    if (forcingRows === n) return figure(`${n}`, `${n - f} shown, ${f} folded`, f);
    const lead = `${forcingRows} forcing · `;
    return figure(`${lead}${n} row${n === 1 ? "" : "s"}`, `${lead}${n - f} shown, ${f} folded`, f);
  };

  const section = (
    title: string,
    list: readonly Item[],
    fold: (i: number) => boolean,
    inForces: boolean,
    headed: boolean,
    stand: boolean,
  ): string => {
    if (list.length === 0) return "";
    const rows = list.flatMap(itemRows);
    const body = list
      .map((item) => (item.kind === "row" ? row(item.index, 0, fold(item.index), stand) : group(item, fold, list.length === 1, inForces, stand)))
      .join("");
    const head = headed ? `<div class="cs-h">${e(title)} <span class="badge">${sectionCount(rows, fold, inForces)}</span></div>` : "";
    return `<div class="cs${inForces ? " cs-forces" : ""}${allFold(rows, fold) ? " dl-rep" : ""}">${head}${body}</div>`;
  };

  const changedTitle = forcing.length > 0 ? "Other changes" : changes ? "Changed attributes" : "Attributes";
  // A card with one section needs no heading for it.
  const headed = forcing.length > 0 && others.length > 0;
  const sections = (fold: (i: number) => boolean, stand: boolean) =>
    section("Forces replacement", forcing, fold, true, headed, stand) + section(changedTitle, others, fold, false, headed, stand);

  const shown = sections((i) => folded[i] === true, false);
  const anyLong = [...longRows.values()].some((long) => long !== undefined);

  // Why and how a replacement happens, as the plan states it: the reason
  // code as sent, with this tool's reading of a code it knows, and the order
  // its action list gives.
  const reasonCode = res.actionReason;
  const reasonText = knownActionReason(reasonCode);
  const reasonHtml = reasonCode
    ? reasonText
      ? `${e(reasonText)} <code class="rcode">${e(reasonCode)}</code>`
      : `<code class="rcode">${e(reasonCode)}</code>`
    : "";
  let why = "";
  if (res.action === "replace") {
    const parts = [
      reasonHtml ? `<div class="rsum-i"><span class="rsum-k">Why replaced</span><span class="rsum-v">${reasonHtml}</span></div>` : "",
      `<div class="rsum-i"><span class="rsum-k">Order</span><span class="rsum-v">${res.createBeforeDestroy ? "create before destroy" : "destroy then create"}</span></div>`,
    ];
    why = `<div class="rsum">${parts.join("")}</div>`;
  } else if (reasonHtml) {
    why = `<p class="reason">${reasonHtml}</p>`;
  }

  // Names of the unchanged attributes, never their values; a model written
  // before names were kept has only the count. A create, delete or read has
  // nothing "unchanged" to list: it keeps the count line it always had.
  let unchanged = "";
  if (res.unchangedCount > 0) {
    const names = res.unchangedPaths;
    if (changes && names && names.length > 0) {
      const more = res.unchangedCount - names.length;
      const list = names.map((name) => pathToString([name])).join(", ");
      unchanged =
        `<details class="un"><summary>Unchanged attributes <span class="badge">${res.unchangedCount}</span></summary>` +
        `<div class="un-list">${e(list)}${more > 0 ? e(` and ${more} more`) : ""}</div></details>`;
    } else {
      unchanged = `<div class="hidden-note"># (${res.unchangedCount} unchanged attribute${res.unchangedCount === 1 ? "" : "s"} hidden)</div>`;
    }
  }

  const notes: string[] = [];
  if (res.attrsTruncated) {
    notes.push(`<div class="hidden-note"># attribute list truncated — see the full plan output</div>`);
  }
  if (res.attrs.length === 0 && res.unchangedCount === 0) {
    notes.push(`<div class="hidden-note"># no attribute level diff available</div>`);
  }

  return {
    html: why + shown + foldNote + unchanged + notes.join(""),
    get fingerprint() {
      if (attrs.some((attr) => attr.unmasked === true)) throw new Error("A review mark cannot be taken on a card that shows sensitive values.");
      const plain = folded.some((f) => f) || anyLong ? sections(() => false, true) : shown;
      const values = valuesDigest(attrs.flatMap((attr, i) => (openValues(attr) ? [[i, attr.kind, attr.before, attr.after]] : [])));
      return [why, plain, unchanged, ...notes, values];
    },
  };
}
