/**
 * How the Changes tab folds a plan: module › resource type › resource, with
 * the counts, hints and default open state of each level.
 *
 * Pure data work, no markup: `html.ts` renders what this returns. Everything
 * here is derived at render time from the model as it is, so a model written
 * by an older version renders the same way.
 */
import { compareText } from "../collate";
import type { ChangeAction, ResourceChange } from "../types";
import { pathToString } from "../util";

/**
 * A workspace with more changed resources than this opens only the modules
 * that destroy or replace something; below it every module opens.
 */
export const MODULE_OPEN_LIMIT = 40;

/** A type group this small opens on arrival; a larger one only if it destroys or replaces. */
export const TYPE_OPEN_LIMIT = 8;

/** Changed attribute chips on a resource row before the rest fold into "+N". */
export const CHIP_LIMIT = 3;

/** Attribute paths named in a type group's "most changed" hint. */
export const HINT_LIMIT = 2;

/** One resource on its way into the page, with the anchor it was given. */
export interface Placed {
  res: ResourceChange;
  /** Element id; doubles as the `#<ws>/changes/<anchor>` link target. */
  anchor: string;
  /** Position in `WorkspaceReport.resources`: plan order, destroys first. */
  index: number;
  /** Card opens on arrival. */
  open: boolean;
}

/** Actions a resource in the Changes tab can have, in the order counts are shown. */
export const TALLY_ACTIONS = ["create", "update", "replace", "delete", "forget"] as const;
export type TallyAction = (typeof TALLY_ACTIONS)[number];
export type Tally = Record<TallyAction, number>;

export function isDestructive(action: ChangeAction): boolean {
  return action === "delete" || action === "replace";
}

export function tally(resources: readonly ResourceChange[]): Tally {
  const out: Tally = { create: 0, update: 0, replace: 0, delete: 0, forget: 0 };
  for (const res of resources) {
    if ((TALLY_ACTIONS as readonly string[]).includes(res.action)) out[res.action as TallyAction] += 1;
  }
  return out;
}

export function destroysOrReplaces(t: Tally): boolean {
  return t.delete + t.replace > 0;
}

/**
 * The attribute a changed leaf belongs to: `tags` for `tags["Name"]`,
 * `root_block_device` for `root_block_device[0].encrypted`. A model without
 * segments falls back to the full path.
 */
function topLevelOf(path: string, segments: readonly (string | number)[]): string {
  const first = segments[0];
  return first === undefined ? path : pathToString([first]);
}

/**
 * Distinct top-level attributes a resource changes, those forcing the
 * replacement first, then in attribute order.
 */
export function topLevelPaths(res: ResourceChange): { path: string; forces: boolean }[] {
  const forced: string[] = [];
  const rest: string[] = [];
  for (const attr of res.attrs) {
    const top = topLevelOf(attr.path, attr.segments);
    if (top === "") continue;
    if (attr.forcesReplacement) {
      if (!forced.includes(top)) forced.push(top);
    } else if (!rest.includes(top)) {
      rest.push(top);
    }
  }
  return [
    ...forced.map((path) => ({ path, forces: true })),
    ...rest.filter((path) => !forced.includes(path)).map((path) => ({ path, forces: false })),
  ];
}

/** `~n +n -n` for a resource row: changed, added and removed leaf attributes. */
export function attrCounts(res: ResourceChange): { update: number; add: number; remove: number } {
  const out = { update: 0, add: 0, remove: 0 };
  for (const attr of res.attrs) out[attr.kind] += 1;
  return out;
}

export function forcesReplacement(res: ResourceChange): boolean {
  return res.forcesReplacementPaths.length > 0 || res.attrs.some((attr) => attr.forcesReplacement);
}

/**
 * The attributes most of a group's resources change, as `[path, resources]`.
 *
 * Only updates and replaces count: a create or a destroy "changes" every
 * attribute it has, which would just list the schema. An attribute has to be
 * changed by at least two resources to be worth naming, and a group of one
 * gets nothing, because its row already shows the same chips.
 */
export function mostChanged(resources: readonly ResourceChange[], limit = HINT_LIMIT): [string, number][] {
  if (resources.length < 2) return [];
  const frequency = new Map<string, number>();
  for (const res of resources) {
    if (res.action !== "update" && res.action !== "replace") continue;
    for (const { path } of topLevelPaths(res)) frequency.set(path, (frequency.get(path) ?? 0) + 1);
  }
  return [...frequency.entries()]
    .filter(([, n]) => n >= 2)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, limit);
}

export function hintText(entries: readonly [string, number][]): string {
  if (entries.length === 0) return "";
  return `most changed: ${entries.map(([path, n]) => `${path} (${n})`).join(", ")}`;
}

/* ------------------------------------------------------------------ *
 * module › type layout
 * ------------------------------------------------------------------ */

export interface TypeGroup {
  type: string;
  id: string;
  members: Placed[];
  tally: Tally;
  open: boolean;
  /** "most changed: …" for this group, or "". */
  hint: string;
  /**
   * The same hint over every module, for the client's Group by Type view.
   * Set once per type, on its first group, and only when the type occurs in
   * more than one module; otherwise the group's own hint already is that.
   */
  typeHint?: string;
}

export interface ModuleGroup {
  /** Module address, `""` for the root module. */
  module: string;
  id: string;
  types: TypeGroup[];
  size: number;
  tally: Tally;
  open: boolean;
}

export function moduleTitle(module: string): string {
  return module === "" ? "root module" : module;
}

function byName(a: string, b: string): number {
  return compareText(a, b);
}

/** Bucket in first-seen order, then order the buckets by name. Members keep their order. */
function bucket<T>(items: readonly T[], keyOf: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()].sort(([a], [b]) => byName(a, b));
}

/** Resources by module, modules sorted by name with the root (`""`) first. */
export function groupByModule<T extends { module: string }>(resources: readonly T[]): [string, T[]][] {
  return bucket(resources, (res) => res.module || "");
}

/** Resources by type, types sorted by name. */
export function groupByType<T extends { res: ResourceChange }>(items: readonly T[]): [string, T[]][] {
  return bucket(items, (item) => item.res.type);
}

/**
 * Lay out the Changes tab. `placed` is in module order (as `groupByModule`
 * returns it); `claim` hands out a document-unique id for a base name and is
 * called modules first, each followed by its types, so ids are stable.
 *
 * Default open state, per docs/redesign/HANDOFF.md:
 * - module: every one while the workspace has at most MODULE_OPEN_LIMIT
 *   changed resources, otherwise only those that destroy or replace;
 * - type: at most TYPE_OPEN_LIMIT resources, or it destroys or replaces;
 * - resource: decided by the caller (`Placed.open`).
 *
 * `hint` turns resources into a "most changed" hint; the tests pass a
 * counting one. Each group's hint reads only that group, and the all-module
 * hint of a type is worked out once, so the work stays linear in the number
 * of resources however many modules share a type.
 */
export function layoutChanges(
  placed: readonly Placed[],
  claim: (base: string) => string,
  hint: (resources: readonly ResourceChange[]) => string = (resources) => hintText(mostChanged(resources)),
): ModuleGroup[] {
  const openAllModules = placed.length <= MODULE_OPEN_LIMIT;

  const modulesOfType = new Map<string, Set<string>>();
  const membersOfType = new Map<string, ResourceChange[]>();
  for (const { res } of placed) {
    const seen = modulesOfType.get(res.type) ?? new Set<string>();
    seen.add(res.module || "");
    modulesOfType.set(res.type, seen);
    const members = membersOfType.get(res.type) ?? [];
    members.push(res);
    membersOfType.set(res.type, members);
  }
  // Types whose all-module hint has been worked out, which happens once per
  // type. A Set, not an object: type names come from the plan, and
  // "__proto__" must stay an ordinary key.
  const hinted = new Set<string>();

  return groupByModule(placed.map((p) => ({ module: p.res.module, p }))).map(([module, entries]) => {
    const members = entries.map((entry) => entry.p);
    const moduleTally = tally(members.map((p) => p.res));
    const id = claim(`group-${module || "root"}`);
    const types = groupByType(members).map(([type, typeMembers]): TypeGroup => {
      const typeTally = tally(typeMembers.map((p) => p.res));
      const group: TypeGroup = {
        type,
        id: claim(`group-${module || "root"}--${type}`),
        members: typeMembers,
        tally: typeTally,
        open: typeMembers.length <= TYPE_OPEN_LIMIT || destroysOrReplaces(typeTally),
        hint: hint(typeMembers.map((p) => p.res)),
      };
      // Only the first group of a type carries the all-module hint: the
      // client reads it from there, and every other copy would be page weight.
      if ((modulesOfType.get(type)?.size ?? 0) > 1 && !hinted.has(type)) {
        hinted.add(type);
        group.typeHint = hint(membersOfType.get(type) ?? []);
      }
      return group;
    });
    return {
      module,
      id,
      types,
      size: members.length,
      tally: moduleTally,
      open: openAllModules || destroysOrReplaces(moduleTally),
    };
  });
}
