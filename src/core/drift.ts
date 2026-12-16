/**
 * What a plan does about each drifted resource, stated only as the plan's own
 * lists show it: never why. A plan says which attributes refresh found
 * changed (`resource_drift`) and which ones its planned change changes
 * (`resource_changes`); it does not say whether `ignore_changes`, a provider
 * default or anything else kept a change out, so nothing here guesses.
 *
 * Outcomes (`DriftOutcome`), for a drift entry at address A:
 *
 * - `touched`: the drift is an update, the plan has an update or replace for
 *   A, and at least one drifted attribute path overlaps a path that planned
 *   change changes. Two paths overlap when they are equal or one lies inside
 *   the other, compared segment by segment as text (as `replacePathMatches`
 *   in attrdiff.ts does). It does not say the plan reverts the drift: the
 *   planned value may be a third one.
 * - `untouched`: the same, but no drifted path overlaps a planned one, and
 *   both attribute lists are whole.
 * - `unplanned`: the drift is an update and the plan has no change for A:
 *   A is absent from `resource_changes` or a no-op there.
 * - `deleted-create`: the drift is a delete and the plan creates A.
 * - `deleted-unplanned`: the drift is a delete and the plan has no change
 *   for A.
 * - `planned-other`: the plan has a change of another kind for A (a delete
 *   of a drifted update, say); the report names that action.
 * - `incomplete`: as `untouched`, but an attribute list was cut
 *   (`attrsTruncated`), or a row's path text does not match its segments, so
 *   the rows this report holds cannot rule an overlap out. `incompleteOf`
 *   says which of these hold.
 * - `cut`: the resource list was cut (`maxResources`, or a model's list
 *   past what validate.ts keeps) and A is not in what is left, so any
 *   planned change for A is not in this report.
 * - `other`: anything else: drift of a kind terraform does not report
 *   (it reports updates and deletes), a data source, drift of a deposed
 *   object, an address whose planned change is for a deposed object, an
 *   address two planned changes claim, an address of `MAX_STRING`
 *   characters or more (a model may have cut it, so it is never matched), a
 *   drifted update with no attribute rows. Shown as "Drift detected" and
 *   nothing more.
 *
 * A touched row matches in one of two ways (`driftTouch`): a planned path
 * equals the drifted path or lies inside it, so the plan changes that
 * drifted attribute; or only a planned path above it holds it (a value the
 * plan lists whole, such as a sensitive or not yet known one), so the plan
 * changes that path and this report does not say which part of it.
 *
 * Only paths are compared, never values, except for one fact on a touched
 * row: whether the planned value equals the value before the drift
 * (`restoresPrior`), stated only for two values both shown in full.
 *
 * The work is linear in the attribute rows: one lookup per drifted address,
 * and one path tree per planned change, walked once per drifted row.
 */
import { MAX_STRING, MAX_VALUE_DEPTH, type AttrChange, type DriftOutcome, type JsonValue, type ResourceChange } from "./types";
import { pathToString } from "./util";

/** Planned changes of one workspace, by address. */
export interface PlannedChanges {
  /** Each address's planned change; `null` where two entries claim it. Deposed objects are not in it. */
  byAddress: Map<string, ResourceChange | null>;
  /** Addresses a deposed object's change is listed under. */
  deposed: Set<string>;
}

/**
 * Whether an address is matched at all. A model keeps no string longer than
 * `MAX_STRING` (validate.ts cuts it there), so one that long may be the cut
 * start of two different addresses: never matched, in a fresh plan either,
 * so a report and its model read back say the same.
 */
export function matchable(address: string): boolean {
  return address.length < MAX_STRING;
}

/** Index a workspace's planned changes, in list order. Maps and sets: addresses are plan text. */
export function plannedChanges(resources: readonly ResourceChange[]): PlannedChanges {
  const byAddress = new Map<string, ResourceChange | null>();
  const deposed = new Set<string>();
  for (const res of resources) {
    if (res.mode !== "managed" || !matchable(res.address)) continue;
    if (res.deposed !== undefined) {
      deposed.add(res.address);
      continue;
    }
    byAddress.set(res.address, byAddress.has(res.address) ? null : res);
  }
  return { byAddress, deposed };
}

/**
 * What to say about an address with no planned change in the list: that the
 * plan has none (`unplanned`), or that the list was cut and it may be past
 * the cut (`cut`).
 */
export type Missing = (drift: ResourceChange) => "unplanned" | "cut";

/**
 * The planned change at a drifted resource's address: `undefined` where there
 * is none or the address is not matched, `null` where two entries claim it.
 */
export function plannedAt(planned: PlannedChanges, address: string): ResourceChange | null | undefined {
  return matchable(address) ? planned.byAddress.get(address) : undefined;
}

/** Planned paths as a tree of segments, compared as text. */
interface PathNode {
  next: Map<string, PathNode>;
  /** The path text of a planned row that ends here, if one does. */
  end?: string;
}

interface PathTree {
  root: PathNode;
  /** Planned rows by their exact segments; `null` where two share them. */
  exact: Map<string, AttrChange | null>;
  /** Planned rows left out as not comparable. */
  unread: number;
  /** The planned rows here may not be all of them: the list was cut, or a row was left out. */
  partial: boolean;
}

/** One tree per planned change, built on first use. */
export type TreeCache = Map<ResourceChange, PathTree>;

/**
 * A row whose path can be compared: it has segments, and its path text is
 * what they spell. A model's row can claim one path in text and another in
 * segments; such a row is left out rather than compared on either.
 */
function comparable(attr: AttrChange): boolean {
  return attr.segments.length > 0 && pathToString(attr.segments) === attr.path;
}

/** Exact key of a path: a list index and a key of the same text stay apart. */
const exactKey = (segments: readonly (string | number)[]) => JSON.stringify(segments);

function treeOf(planned: ResourceChange, cache: TreeCache): PathTree {
  const known = cache.get(planned);
  if (known) return known;
  const tree: PathTree = { root: { next: new Map() }, exact: new Map(), unread: 0, partial: planned.attrsTruncated };
  for (const attr of planned.attrs) {
    if (!comparable(attr)) {
      tree.unread += 1;
      tree.partial = true;
      continue;
    }
    let node = tree.root;
    for (const seg of attr.segments) {
      const key = String(seg);
      let child = node.next.get(key);
      if (!child) {
        child = { next: new Map() };
        node.next.set(key, child);
      }
      node = child;
    }
    // Comparable: the text is what the segments spell, the same for every row ending here.
    node.end = attr.path;
    const key = exactKey(attr.segments);
    tree.exact.set(key, tree.exact.has(key) ? null : attr);
  }
  cache.set(planned, tree);
  return tree;
}

/**
 * How `segments` meets the planned paths: `true` where a planned path equals
 * it or lies inside it, so the planned change changes it; where only planned
 * paths above it hold it, the text of the nearest one; `undefined` where no
 * planned path overlaps it.
 */
function meet(tree: PathTree, segments: readonly (string | number)[]): true | string | undefined {
  let node = tree.root;
  let holder: string | undefined;
  for (const seg of segments) {
    // A planned path ends above this one: this one lies inside it.
    if (node.end !== undefined) holder = node.end;
    const child = node.next.get(String(seg));
    if (!child) return holder;
    node = child;
  }
  // Every segment matched: a planned path is this one or lies inside it.
  return true;
}

/** The outcome when the plan has no change for the drifted address. */
function noChange(drift: ResourceChange): DriftOutcome {
  return drift.action === "delete" ? "deleted-unplanned" : "unplanned";
}

/**
 * The outcome for one drift entry. `missing` says what an address with no
 * planned change in `planned` means; `cache` keeps each planned change's
 * path tree for the entries after this one.
 */
export function driftOutcome(drift: ResourceChange, planned: PlannedChanges, missing: Missing, cache: TreeCache): DriftOutcome {
  // Terraform reports drift of managed resources' current objects, as an
  // update or a delete; anything else is not what these outcomes describe.
  if (drift.mode !== "managed" || drift.deposed !== undefined) return "other";
  if (drift.action !== "update" && drift.action !== "delete") return "other";
  if (!matchable(drift.address)) return "other";
  const entry = plannedAt(planned, drift.address);
  if (entry === null) return "other";
  if (entry === undefined) {
    if (planned.deposed.has(drift.address)) return "other";
    return missing(drift) === "cut" ? "cut" : noChange(drift);
  }
  if (entry.action === "no-op") return noChange(drift);
  if (drift.action === "delete") return entry.action === "create" ? "deleted-create" : "planned-other";
  if (entry.action !== "update" && entry.action !== "replace") return "planned-other";
  if (drift.attrs.length === 0) return "other";
  const tree = treeOf(entry, cache);
  let partial = tree.partial || drift.attrsTruncated;
  for (const attr of drift.attrs) {
    if (!comparable(attr)) {
      partial = true;
      continue;
    }
    if (meet(tree, attr.segments) !== undefined) return "touched";
  }
  return partial ? "incomplete" : "untouched";
}

/** A deep enough value is cut in a model (validate.ts): never compared there. */
const MAX_SAME_DEPTH = MAX_VALUE_DEPTH;

/**
 * Whether two plan values are provably the same: same structure, same
 * strings and booleans, and numbers only where the parsed number cannot
 * stand for more than one: safe integers. Two different decimals, or two
 * large integers, can read back as the same double. Key order does not
 * count, as it does not in terraform's objects and maps; anything
 * `MAX_SAME_DEPTH` levels down is refused, as a model may have cut it.
 */
export function sameValue(a: JsonValue, b: JsonValue, depth = 0): boolean {
  if (depth >= MAX_SAME_DEPTH) return false;
  if (a === null || b === null) return a === b;
  if (typeof a === "number" || typeof b === "number") {
    return typeof a === "number" && typeof b === "number" && Number.isSafeInteger(a) && a === b;
  }
  if (typeof a !== "object" || typeof b !== "object") return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameValue(a[i]!, b[i]!, depth + 1)) return false;
    return true;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const key of keys) {
    if (!Object.hasOwn(b, key) || !sameValue(a[key]!, b[key]!, depth + 1)) return false;
  }
  return true;
}

/**
 * Whether the planned row sets the value the drifted row had before the
 * drift. Only for two values shown in full: never a sensitive one, never one
 * known only after apply, wholly or in part. "Absent" counts as a value only
 * where the row's kind says the value is absent.
 */
export function restoresPrior(drifted: AttrChange, planned: AttrChange): boolean {
  if (drifted.beforeSensitive || drifted.unknown || drifted.partlyUnknown === true) return false;
  if (planned.afterSensitive || planned.unknown || planned.partlyUnknown === true) return false;
  const prior = drifted.before;
  const next = planned.after;
  if ((prior === undefined) !== (drifted.kind === "add")) return false;
  if ((next === undefined) !== (planned.kind === "remove")) return false;
  if (prior === undefined || next === undefined) return prior === next;
  return sameValue(prior, next);
}

/** The drifted rows a planned update or replace touches, by how, and the ones it restores. */
export interface DriftTouch {
  /** Rows a planned path equals or lies inside: the planned change changes them. */
  changed: AttrChange[];
  /**
   * Rows only a planned path above them holds, under the nearest such path,
   * in row order: the planned change changes that path, and the plan's rows
   * do not say which part of it.
   */
  held: { path: string; attrs: AttrChange[] }[];
  /** Of `changed`, those whose exact path the planned change sets to the value before the drift. */
  restored: AttrChange[];
}

/**
 * For a `touched` drift entry: its rows that overlap the planned change, in
 * row order and by how they overlap, and those whose path the planned change
 * has exactly, with the value before the drift as its planned value.
 */
export function driftTouch(drift: ResourceChange, planned: ResourceChange, cache: TreeCache): DriftTouch {
  const tree = treeOf(planned, cache);
  const changed: AttrChange[] = [];
  const held: DriftTouch["held"] = [];
  const holders = new Map<string, AttrChange[]>();
  const restored: AttrChange[] = [];
  for (const attr of drift.attrs) {
    if (!comparable(attr)) continue;
    const how = meet(tree, attr.segments);
    if (how === undefined) continue;
    if (how !== true) {
      let attrs = holders.get(how);
      if (!attrs) {
        attrs = [];
        holders.set(how, attrs);
        held.push({ path: how, attrs });
      }
      attrs.push(attr);
      continue;
    }
    changed.push(attr);
    const same = tree.exact.get(exactKey(attr.segments));
    if (same && restoresPrior(attr, same)) restored.push(attr);
  }
  return { changed, held, restored };
}

/** Why the rows of an `incomplete` drift entry cannot rule an overlap out; more than one can hold. */
export interface Incomplete {
  /** The drifted attribute list was cut. */
  driftCut: boolean;
  /** The planned change's attribute list was cut. */
  plannedCut: boolean;
  /** Drifted rows, then planned rows, left out because their path text does not match their segments. */
  driftUnread: number;
  plannedUnread: number;
}

/** For an `incomplete` drift entry and its planned update or replace: what keeps the overlap open. */
export function incompleteOf(drift: ResourceChange, planned: ResourceChange, cache: TreeCache): Incomplete {
  return {
    driftCut: drift.attrsTruncated,
    plannedCut: planned.attrsTruncated,
    driftUnread: drift.attrs.filter((attr) => !comparable(attr)).length,
    plannedUnread: treeOf(planned, cache).unread,
  };
}

/**
 * Outcomes for every drift entry of a workspace whose kept planned changes
 * are `resources`. `missing` as for `driftOutcome`.
 */
export function driftOutcomes(drift: readonly ResourceChange[], resources: readonly ResourceChange[], missing: Missing): DriftOutcome[] {
  const planned = plannedChanges(resources);
  const cache: TreeCache = new Map();
  return drift.map((entry) => driftOutcome(entry, planned, missing, cache));
}
