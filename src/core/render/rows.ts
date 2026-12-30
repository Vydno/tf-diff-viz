/**
 * One attribute change as a row: `path = before → after` on one line, or a
 * block with one side per line when the values are long. Shared by the
 * resource cards, the outputs list, drift and the Repeated changes card.
 * Also the parts of a resource row's summary that Changes and Drift share.
 */
import type { AttrChange, ResourceChange } from "../types";
import { escapeHtml } from "../util";
import { SENSITIVE_TEXT, UNKNOWN_TEXT, attrGlyph, formatValue } from "./format";
import { CHIP_LIMIT, topLevelPaths } from "./groups";

/** Values longer than this render as a block instead of inline. */
export const INLINE_VALUE_BUDGET = 110;

const e = escapeHtml;

/** Screen reader text: read out, never drawn. */
export const sr = (text: string) => `<span class="sr">${e(text)}</span>`;

/* ------------------------------------------------------------------ *
 * resource rows
 * ------------------------------------------------------------------ */

/** The address, with the `module.x.` prefix dimmed so the resource itself stands out. */
export function renderAddress(res: ResourceChange): string {
  const prefix = res.module && res.address.startsWith(`${res.module}.`) ? `${res.module}.` : "";
  const own = `<span class="addr-own">${e(res.address.slice(prefix.length))}</span>`;
  return `<span class="addr">${prefix ? `<span class="addr-mod">${e(prefix)}</span>` : ""}${own}</span>`;
}

/**
 * Up to CHIP_LIMIT changed top-level attributes, then "+N" for the rest, and
 * "only repeated changes" when every row of an update folds.
 */
export function renderChips(res: ResourceChange, onlyRepeated: boolean): string {
  const paths = topLevelPaths(res);
  if (paths.length === 0) return "";
  const chips = paths
    .slice(0, CHIP_LIMIT)
    .map(({ path, forces }) => `<span class="chip${forces ? " chip-forces" : ""}">${e(path)}</span>`);
  const rest = paths.length - CHIP_LIMIT;
  if (rest > 0) chips.push(`<span class="chip chip-more">+${rest}${sr(" more")}</span>`);
  if (onlyRepeated) chips.push(`<span class="chip chip-rep">only repeated changes</span>`);
  return `<span class="chips">${chips.join("")}</span>`;
}

/* ------------------------------------------------------------------ *
 * attribute rows
 * ------------------------------------------------------------------ */

export function valueSpan(text: string, cls: string, special: boolean): string {
  return `<span class="val ${special ? "val-special" : cls}">${e(text)}</span>`;
}

/**
 * Whether a side of the row stands in as `(sensitive value)`: terraform marked
 * it sensitive and the report does not show such values. Only the HTML report
 * asks: markdown reads the marks alone (format.ts), so it never shows one.
 */
export function hidesBefore(attr: AttrChange): boolean {
  return attr.beforeSensitive && attr.unmasked !== true;
}

export function hidesAfter(attr: AttrChange): boolean {
  return attr.afterSensitive && attr.unmasked !== true;
}

/** What marks a value shown although terraform marked it sensitive. */
export const SENSITIVE_MARK = `<span class="sens">sensitive</span>`;

/** Whether the row shows a value terraform marked sensitive. */
export function showsSensitive(attr: AttrChange): boolean {
  return attr.unmasked === true && (attr.beforeSensitive || attr.afterSensitive);
}

/** The mark for a row whose sensitive values the report shows, or nothing. */
export function sensitiveMark(attr: AttrChange): string {
  return showsSensitive(attr) ? SENSITIVE_MARK : "";
}

export function kindClassOf(attr: AttrChange): string {
  return attr.kind === "add" ? "dl-add" : attr.kind === "remove" ? "dl-remove" : "dl-update";
}

/**
 * The one-line form of an attribute row, `path = before → after`, from values
 * already formatted. `cls` is appended to the row's classes; `pathHtml`, the
 * path as markup, replaces the escaped path.
 */
export function attrLine(attr: AttrChange, before: string, after: string, cls: string, pathHtml?: string, note = ""): string {
  const beforeSpecial = hidesBefore(attr);
  const afterSpecial = attr.unknown || hidesAfter(attr);
  const forces = attr.forcesReplacement
    ? `<span class="forces"># forces replacement</span>`
    : "";
  const glyph = `<span class="dl-g">${e(attrGlyph(attr))}</span>`;
  const path = `<span class="dl-p">${pathHtml ?? e(attr.path)}</span>${sensitiveMark(attr)}`;

  let values: string;
  if (attr.kind === "add") {
    values = valueSpan(after, "val-after", afterSpecial);
  } else if (attr.kind === "remove") {
    values = valueSpan(before, "val-before", beforeSpecial);
  } else {
    values =
      valueSpan(before, "val-before", beforeSpecial) +
      `<span class="arrow">→</span>` +
      valueSpan(after, "val-after", afterSpecial);
  }
  return (
    `<div class="dl ${kindClassOf(attr)}${cls}">${glyph}` +
    `<div class="dl-body">${path}<span class="dl-eq">=</span>${values}${forces}</div>` +
    `${note}</div>`
  );
}

export interface RowOptions {
  /** Markup drawn inside the row, under its values. */
  note?: string;
}

/**
 * One attribute row. A row that belongs to a repeated change is marked
 * `dl-rep`, which "Fold repeated changes" hides with one class on the panel.
 * `maxLength` caps each value, `formatValue`'s default when left out, and
 * `pathHtml` is as for `attrLine`.
 */
export function renderAttrRow(
  attr: AttrChange,
  repeated = false,
  maxLength?: number,
  pathHtml?: string,
  options: RowOptions = {},
): string {
  const cls = repeated ? " dl-rep" : "";
  const beforeSpecial = hidesBefore(attr);
  const afterSpecial = attr.unknown || hidesAfter(attr);

  const render = (expand: boolean): { before: string; after: string } => ({
    before: beforeSpecial
      ? SENSITIVE_TEXT
      : formatValue(attr.before, { pretty: true, expand, maxLength }),
    after: attr.unknown
      ? UNKNOWN_TEXT
      : afterSpecial
        ? SENSITIVE_TEXT
        : formatValue(attr.after, { pretty: true, expand, maxLength }),
  });

  const inline = render(false);

  const fitsOnOneLine =
    inline.before.length + inline.after.length <= INLINE_VALUE_BUDGET &&
    !inline.before.includes("\n") &&
    !inline.after.includes("\n");

  if (fitsOnOneLine) return attrLine(attr, inline.before, inline.after, cls, pathHtml, options.note);

  const forces = attr.forcesReplacement
    ? `<span class="forces"># forces replacement</span>`
    : "";
  const glyph = `<span class="dl-g">${e(attrGlyph(attr))}</span>`;
  const path = `<span class="dl-p">${pathHtml ?? e(attr.path)}</span>${sensitiveMark(attr)}`;

  // Block form: one line per side, with embedded JSON and shell scripts
  // unwrapped so an IAM policy reads as a policy and not a wall of escaped
  // quotes. The `=` is dropped because the values live below, not beside.
  const block = render(true);
  const lines: string[] = [];
  if (attr.kind !== "add") lines.push(valueSpan(`- ${block.before}`, "val-before", beforeSpecial));
  if (attr.kind !== "remove") lines.push(valueSpan(`+ ${block.after}`, "val-after", afterSpecial));

  return (
    `<div class="dl ${kindClassOf(attr)}${cls}">${glyph}<div class="dl-body">${path}${forces}</div>` +
    `<pre>${lines.join("\n")}</pre>${options.note ?? ""}</div>`
  );
}
