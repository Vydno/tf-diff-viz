/**
 * One attribute change as a row: `path = before → after` on one line, or a
 * block with one side per line when the values are long. Shared by the
 * resource cards, the outputs list, drift and the Repeated changes card.
 */
import type { AttrChange } from "../types";
import { escapeHtml } from "../util";
import { SENSITIVE_TEXT, UNKNOWN_TEXT, attrGlyph, formatValue } from "./format";

/** Values longer than this render as a block instead of inline. */
export const INLINE_VALUE_BUDGET = 110;

const e = escapeHtml;

/** Screen reader text: read out, never drawn. */
export const sr = (text: string) => `<span class="sr">${e(text)}</span>`;

/* ------------------------------------------------------------------ *
 * attribute rows
 * ------------------------------------------------------------------ */

export function valueSpan(text: string, cls: string, special: boolean): string {
  return `<span class="val ${special ? "val-special" : cls}">${e(text)}</span>`;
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
  const beforeSpecial = attr.beforeSensitive;
  const afterSpecial = attr.unknown || attr.afterSensitive;
  const forces = attr.forcesReplacement
    ? `<span class="forces"># forces replacement</span>`
    : "";
  const glyph = `<span class="dl-g">${e(attrGlyph(attr))}</span>`;
  const path = `<span class="dl-p">${pathHtml ?? e(attr.path)}</span>`;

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
  /**
   * Strings as the plan has them in the block form: line breaks kept, and
   * never parsed and written again as JSON, which would change numbers,
   * escapes and repeated keys without saying so.
   */
  exact?: boolean;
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
  const beforeSpecial = attr.beforeSensitive;
  const afterSpecial = attr.unknown || attr.afterSensitive;

  const render = (expand: boolean): { before: string; after: string } => ({
    before: attr.beforeSensitive
      ? SENSITIVE_TEXT
      : formatValue(attr.before, { pretty: true, expand, exact: options.exact, maxLength }),
    after: attr.unknown
      ? UNKNOWN_TEXT
      : attr.afterSensitive
        ? SENSITIVE_TEXT
        : formatValue(attr.after, { pretty: true, expand, exact: options.exact, maxLength }),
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
  const path = `<span class="dl-p">${pathHtml ?? e(attr.path)}</span>`;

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
