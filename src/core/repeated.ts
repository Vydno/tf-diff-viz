/**
 * Repeated changes: one attribute changed the same way on many resources, such
 * as a tag added across an account or a provider default flipping on every
 * resource of a type. The Changes tab lists each once and can fold the copies
 * out of the resource cards.
 *
 * A pattern is keyed on the attribute path, the kind of change and the values
 * before and after, compared as JSON with object keys sorted. It may span
 * resource types and modules. Only rows that show both values in full take
 * part: a row with a sensitive or unknown ("known after apply") value anywhere
 * in it, nested inside a container it shows included, never joins a pattern,
 * so a pattern never carries one. Nor does a row that forces a replacement, or
 * a value nested too deep to compare.
 *
 * Only updates and replaces are matched. A create or a destroy "changes" every
 * attribute it has, so matching those would list each type's schema rather
 * than a change anyone made (`mostChanged` in render/groups.ts skips them for
 * the same reason). A replace's rows count toward a pattern, and List finds
 * the replace, but its card never folds them (html.ts): a replacement is never
 * only a repeated change.
 *
 * Linear in the number of attribute rows: one hash map keyed on the pattern,
 * no pairwise comparison, and long keys are stored as a digest so the map
 * never holds a copy of a long value. `parse.ts` runs this on a fresh plan and
 * `validate.ts` on a model's rebuilt resources, so a model can neither invent a
 * pattern nor hide a row behind one.
 */
import { createHash } from "node:crypto";
import type { AttrChange, JsonValue, RepeatedChange, ResourceChange } from "./types";

/** Resources a change has to repeat on, unless configured otherwise. */
export const DEFAULT_REPEAT_THRESHOLD = 5;
/** A change made to a single resource is not repeated. */
export const MIN_REPEAT_THRESHOLD = 2;
/** Highest threshold accepted; far above any plan's resource cap. */
export const MAX_REPEAT_THRESHOLD = 1_000_000;
/** Patterns kept, most shared first. Rows of the rest stay in their cards. */
export const MAX_PATTERNS = 50;
/** Addresses a pattern stores in the model; `resourceCount` has the total. */
export const MAX_PATTERN_ADDRESSES = 500;
/** Modules a pattern stores in the model; `moduleCount` has the total. */
export const MAX_PATTERN_MODULES = 100;

/**
 * A value with any part this many levels down joins no pattern rather than
 * being walked. The same as MAX_VALUE_DEPTH in validate.ts, see `stableJson`.
 */
const MAX_KEY_DEPTH = 64;
/** Keys longer than this are stored as a digest. */
const MAX_PLAIN_KEY = 256;

/**
 * A threshold a person typed (CLI flag, action input): empty for the default,
 * 0 to turn detection off, otherwise a whole number of resources from 2.
 */
export function parseRepeatThreshold(raw: string | undefined, name: string): number {
  const text = (raw ?? "").trim();
  if (text === "") return DEFAULT_REPEAT_THRESHOLD;
  const value = /^\d{1,16}$/.test(text) ? Number(text) : NaN;
  if (value === 0 || (value >= MIN_REPEAT_THRESHOLD && value <= MAX_REPEAT_THRESHOLD)) return value;
  throw new Error(
    `${name} must be 0 (off) or a whole number from ${MIN_REPEAT_THRESHOLD} to ${MAX_REPEAT_THRESHOLD}, got "${raw ?? ""}".`,
  );
}

/** A threshold from a model or an API caller: the default unless it is one `parseRepeatThreshold` accepts. */
export function normalizeRepeatThreshold(value: unknown): number {
  if (value === 0) return 0;
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= MIN_REPEAT_THRESHOLD &&
    value <= MAX_REPEAT_THRESHOLD
    ? value
    : DEFAULT_REPEAT_THRESHOLD;
}

/**
 * JSON with object keys sorted at every level, so values that are equal as
 * data serialise the same whatever order their keys came in. `undefined` when
 * any part of the value, a scalar too, sits MAX_KEY_DEPTH levels down or
 * deeper. That is where `validate.ts` turns a container into `null`, so a value
 * it cut and the value before the cut are both refused, rather than the cut
 * copies of two different values comparing equal.
 */
export function stableJson(value: JsonValue, depth = 0): string | undefined {
  if (depth >= MAX_KEY_DEPTH) return undefined;
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  const parts: string[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = stableJson(item ?? null, depth + 1);
      if (text === undefined) return undefined;
      parts.push(text);
    }
    return `[${parts.join(",")}]`;
  }
  // Code unit order, which no locale can change.
  for (const key of Object.keys(value).sort()) {
    const item = value[key];
    if (item === undefined) continue;
    const text = stableJson(item, depth + 1);
    if (text === undefined) return undefined;
    parts.push(`${JSON.stringify(key)}:${text}`);
  }
  return `{${parts.join(",")}}`;
}

/** Stands for an absent value, which is not `null`; no JSON text is a bare "-". */
const ABSENT = "-";

/**
 * The pattern a row with these values belongs to, or `undefined` when its
 * values nest too deep to compare.
 *
 * The path is JSON-quoted and neither serialised value can hold a raw line
 * break, so no value can forge the separators. JSON also escapes lone
 * surrogates, which keeps the text well formed and its UTF-8 digest exact.
 */
export function patternKey(change: Pick<AttrChange, "path" | "kind" | "before" | "after">): string | undefined {
  const before = change.before === undefined ? ABSENT : stableJson(change.before);
  const after = change.after === undefined ? ABSENT : stableJson(change.after);
  if (before === undefined || after === undefined) return undefined;
  const key = `${JSON.stringify(change.path)}${change.kind}\n${before}\n${after}`;
  return key.length <= MAX_PLAIN_KEY ? `=${key}` : `#${createHash("sha256").update(key, "utf8").digest("base64")}`;
}

/** Resources whose rows can repeat: in-place updates and replacements. */
export function canRepeat(res: Pick<ResourceChange, "action">): boolean {
  return res.action === "update" || res.action === "replace";
}

/** Rows that can repeat: both values shown in full, and not the reason for a replacement. */
export function rowCanRepeat(attr: AttrChange): boolean {
  return (
    !attr.beforeSensitive &&
    !attr.afterSensitive &&
    !attr.unknown &&
    attr.partlyUnknown !== true &&
    !attr.forcesReplacement
  );
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Every row that can repeat, with the index of its resource. */
function eachRow(resources: readonly ResourceChange[], visit: (index: number, attr: AttrChange) => void): void {
  for (let r = 0; r < resources.length; r++) {
    const res = resources[r]!;
    if (!canRepeat(res)) continue;
    for (const attr of res.attrs) if (rowCanRepeat(attr)) visit(r, attr);
  }
}

interface Slot {
  /** The first row seen with this key; its values stand for all of them. */
  attr: AttrChange;
  /** Indexes into the resource list, ascending, each once. */
  members: number[];
}

/**
 * Attribute changes at least `threshold` resources share, most shared first,
 * then by path, then in plan order; at most MAX_PATTERNS. A threshold below 2
 * (0 is "off") finds none.
 */
export function findRepeatedChanges(resources: readonly ResourceChange[], threshold: number): RepeatedChange[] {
  if (!(threshold >= MIN_REPEAT_THRESHOLD)) return [];

  // How many resources change each path at all. A path below the threshold
  // cannot hold a pattern, so its values are never serialised. Maps, not
  // objects: paths come from the plan, and "__proto__" is an ordinary key.
  const perPath = new Map<string, { count: number; last: number }>();
  eachRow(resources, (r, attr) => {
    const seen = perPath.get(attr.path);
    if (!seen) perPath.set(attr.path, { count: 1, last: r });
    else if (seen.last !== r) {
      seen.count += 1;
      seen.last = r;
    }
  });

  const slots = new Map<string, Slot>();
  eachRow(resources, (r, attr) => {
    if ((perPath.get(attr.path)?.count ?? 0) < threshold) return;
    const key = patternKey(attr);
    if (key === undefined) return;
    const slot = slots.get(key);
    if (!slot) slots.set(key, { attr, members: [r] });
    else if (slot.members[slot.members.length - 1] !== r) slot.members.push(r);
  });

  const found: Slot[] = [];
  for (const slot of slots.values()) if (slot.members.length >= threshold) found.push(slot);
  found.sort(
    (a, b) =>
      b.members.length - a.members.length ||
      compare(a.attr.path, b.attr.path) ||
      compare(a.attr.kind, b.attr.kind) ||
      a.members[0]! - b.members[0]!,
  );
  return found.slice(0, MAX_PATTERNS).map((slot) => toRepeated(slot, resources));
}

function toRepeated(slot: Slot, resources: readonly ResourceChange[]): RepeatedChange {
  const modules = new Set<string>();
  for (const r of slot.members) modules.add(resources[r]!.module);
  return {
    path: slot.attr.path,
    kind: slot.attr.kind,
    before: slot.attr.before,
    after: slot.attr.after,
    addresses: slot.members.slice(0, MAX_PATTERN_ADDRESSES).map((r) => resources[r]!.address),
    modules: [...modules].sort(compare).slice(0, MAX_PATTERN_MODULES),
    resourceCount: slot.members.length,
    moduleCount: modules.size,
  };
}

export interface RepeatMatch {
  /** The patterns at least two resources share, in the order given, each with those resources' indexes. */
  patterns: { change: RepeatedChange; members: number[] }[];
  /**
   * Per resource index: for each attribute row, the index into `patterns` of
   * the pattern it belongs to, or -1. `undefined` when no row belongs to one.
   */
  rows: (number[] | undefined)[];
}

/**
 * Which rows of `resources` belong to which of `patterns`, for the renderer.
 * Each row is matched on its own values, by the same key and rules that found
 * the patterns, and a pattern fewer than two resources really share is
 * dropped, so a pattern list that does not fit the resources hides nothing.
 */
export function matchRepeated(resources: readonly ResourceChange[], patterns: readonly RepeatedChange[]): RepeatMatch {
  const byKey = new Map<string, number>();
  const paths = new Set<string>();
  const given = patterns.slice(0, MAX_PATTERNS);
  given.forEach((change, i) => {
    const key = patternKey(change);
    if (key === undefined || byKey.has(key)) return;
    byKey.set(key, i);
    paths.add(change.path);
  });

  const members: number[][] = given.map(() => []);
  const rows: (number[] | undefined)[] = [];
  for (let r = 0; r < resources.length; r++) {
    const res = resources[r]!;
    let row: number[] | undefined;
    if (canRepeat(res)) {
      res.attrs.forEach((attr, a) => {
        if (!paths.has(attr.path) || !rowCanRepeat(attr)) return;
        const key = patternKey(attr);
        const p = key === undefined ? undefined : byKey.get(key);
        if (p === undefined) return;
        row ??= new Array<number>(res.attrs.length).fill(-1);
        row[a] = p;
        const list = members[p]!;
        if (list[list.length - 1] !== r) list.push(r);
      });
    }
    rows.push(row);
  }

  const renumber = new Map<number, number>();
  const kept: RepeatMatch["patterns"] = [];
  given.forEach((change, i) => {
    const list = members[i]!;
    if (list.length < MIN_REPEAT_THRESHOLD) return;
    renumber.set(i, kept.length);
    kept.push({ change, members: list });
  });
  return {
    patterns: kept,
    rows: rows.map((row) => {
      if (!row) return undefined;
      const mapped = row.map((p) => renumber.get(p) ?? -1);
      return mapped.some((p) => p >= 0) ? mapped : undefined;
    }),
  };
}
