import { MAX_UNCHANGED_PATHS, type AttrChange, type AttrKind, type JsonValue } from "./types";
import { deepEqual, isPlainObject, pathToString } from "./util";

/**
 * Terraform ships three parallel "shadow" trees alongside `before`/`after`:
 * `after_unknown`, `before_sensitive` and `after_sensitive`. Each mirrors the
 * shape of the value tree, with `true` at any node whose entire subtree carries
 * that property. A plain `false` (or a missing key) means "not set here".
 */
type ShadowSpec = unknown;

export interface DiffOptions {
  /** Paths from `change.replace_paths` that force the resource to be replaced. */
  replacePaths?: readonly (readonly (string | number)[])[];
  /** Stop descending after this many levels; deeper values render as one leaf. */
  maxDepth?: number;
  /** Hard cap on emitted rows, protecting the report from pathological plans. */
  maxAttrs?: number;
  /**
   * Keep the values of sensitive rows, marked `unmasked`, for an HTML report
   * that shows them. The rows are the same either way: a sensitive subtree is
   * still one row, and an unchanged secret is still left out.
   */
  showSensitive?: boolean;
}

export interface DiffResult {
  attrs: AttrChange[];
  /** Top level attributes that produced no changes (terraform hides these too). */
  unchangedCount: number;
  /** The first `MAX_UNCHANGED_PATHS` of their names, sorted. */
  unchangedPaths: string[];
  /** True when `maxAttrs` cut the list short. */
  truncated: boolean;
}

const DEFAULT_MAX_DEPTH = 12;
const DEFAULT_MAX_ATTRS = 500;

/** Descend one level into a shadow tree. `true` propagates to every child. */
function shadowAt(spec: ShadowSpec, key: string | number): ShadowSpec {
  if (spec === true) return true;
  if (spec === false || spec === null || spec === undefined) return false;
  if (Array.isArray(spec)) {
    return typeof key === "number" ? (spec[key] ?? false) : false;
  }
  if (isPlainObject(spec)) {
    return Object.hasOwn(spec, String(key)) ? spec[String(key)] : false;
  }
  return false;
}

/**
 * Refuse to walk absurdly deep shadow trees. Hitting the cap answers "yes",
 * because over-redacting is harmless and under-redacting leaks a secret.
 */
const MAX_SHADOW_SCAN_DEPTH = 64;

/**
 * Does this shadow subtree mark anything at all?
 *
 * `shadowAt` only answers about one node. Whenever a value is emitted **without**
 * descending into it — because the whole subtree is unknown, because `maxDepth`
 * stopped the walk, or because the two sides are not the same kind of container —
 * the emitted value carries every nested leaf with it, including any that
 * terraform marked sensitive. Those cases must consult the entire subtree.
 */
export function shadowContainsTrue(spec: ShadowSpec, depth = 0): boolean {
  if (spec === true) return true;
  if (spec === false || spec === null || spec === undefined) return false;
  if (depth >= MAX_SHADOW_SCAN_DEPTH) return true;
  if (Array.isArray(spec)) {
    return spec.some((child) => shadowContainsTrue(child, depth + 1));
  }
  if (isPlainObject(spec)) {
    return Object.values(spec).some((child) => shadowContainsTrue(child, depth + 1));
  }
  return false;
}

function isContainer(v: unknown): boolean {
  return isPlainObject(v) || Array.isArray(v);
}

/** Absent on one side and present on the other decides add vs remove. */
function kindOf(before: unknown, after: unknown): AttrKind {
  const beforeEmpty = before === undefined;
  const afterEmpty = after === undefined;
  if (beforeEmpty && !afterEmpty) return "add";
  if (!beforeEmpty && afterEmpty) return "remove";
  return "update";
}

/**
 * Whether a row at `segments` holds a change that forces the replacement: the
 * row is a replace path or sits inside one, or the row is a container emitted
 * whole (its kind changed, or `maxDepth` stopped the walk) that holds one.
 * Segments compare as text either way round, so a list index never misses a
 * path that names it as a string; flagging too much is safe, too little hides
 * the reason for a replacement.
 */
function replacePathMatches(
  segments: readonly (string | number)[],
  replacePaths: readonly (readonly (string | number)[])[],
): boolean {
  return replacePaths.some((path) => {
    if (path.length === 0) return false;
    const shared = Math.min(path.length, segments.length);
    for (let i = 0; i < shared; i++) {
      if (String(path[i]) !== String(segments[i])) return false;
    }
    return true;
  });
}

/**
 * Walk `before` and `after` in parallel and emit one row per changed leaf.
 *
 * Sensitive values are redacted here rather than at render time, so the
 * serialised model that gets uploaded as a build artifact never contains the
 * secret in the first place. `showSensitive` is the one exception, and only
 * the HTML report of the report action and the CLI is ever drawn from it.
 */
export function diffAttributes(
  before: JsonValue | undefined,
  after: JsonValue | undefined,
  afterUnknown: ShadowSpec,
  beforeSensitive: ShadowSpec,
  afterSensitive: ShadowSpec,
  options: DiffOptions = {},
): DiffResult {
  const replacePaths = options.replacePaths ?? [];
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxAttrs = options.maxAttrs ?? DEFAULT_MAX_ATTRS;
  const showSensitive = options.showSensitive === true;

  const attrs: AttrChange[] = [];
  let truncated = false;

  const emit = (
    segments: (string | number)[],
    b: JsonValue | undefined,
    a: JsonValue | undefined,
    unknown: boolean,
    uSpec: ShadowSpec,
    bsSpec: ShadowSpec,
    asSpec: ShadowSpec,
  ): void => {
    if (attrs.length >= maxAttrs) {
      truncated = true;
      return;
    }
    // Scan the whole subtree, not just this node: an emitted container drags
    // every nested leaf along with it.
    const bSensitive = shadowContainsTrue(bsSpec);
    const aSensitive = shadowContainsTrue(asSpec);
    // The same for "known after apply": the row shows the container, but part
    // of it is not known yet. Only set when true, so other rows keep their shape.
    const partlyUnknown = !unknown && shadowContainsTrue(uSpec);
    attrs.push({
      path: pathToString(segments),
      segments: [...segments],
      // An unknown value has no entry in `after`, which would otherwise look
      // like a removal. It is an addition when there was nothing before and an
      // update when an existing value is being recomputed.
      kind: unknown ? (b === undefined ? "add" : "update") : kindOf(b, a),
      // Redaction happens here: the raw value never reaches the model. Only
      // `showSensitive` keeps it, with the marks, and a value not known yet
      // stays unknown whatever it is.
      before: bSensitive && !showSensitive ? undefined : b,
      after: unknown || (aSensitive && !showSensitive) ? undefined : a,
      beforeSensitive: bSensitive,
      afterSensitive: aSensitive,
      unknown,
      ...(partlyUnknown ? { partlyUnknown: true } : {}),
      forcesReplacement: replacePathMatches(segments, replacePaths),
      ...(showSensitive && (bSensitive || aSensitive) ? { unmasked: true } : {}),
    });
  };

  const walk = (
    segments: (string | number)[],
    b: JsonValue | undefined,
    a: JsonValue | undefined,
    uSpec: ShadowSpec,
    bsSpec: ShadowSpec,
    asSpec: ShadowSpec,
    depth: number,
  ): void => {
    if (truncated) return;

    const unknown = uSpec === true;
    const bSensitive = bsSpec === true;
    const aSensitive = asSpec === true;

    // An unknown value is by definition not comparable, so it always renders.
    if (unknown) {
      emit(segments, b, a, true, uSpec, bsSpec, asSpec);
      return;
    }

    // Sensitive subtrees are compared but never rendered. We still have the raw
    // values here, so an unchanged secret can be silently skipped.
    if (bSensitive || aSensitive) {
      if (!deepEqual(b, a)) emit(segments, b, a, false, uSpec, bsSpec, asSpec);
      return;
    }

    const bothScalar = !isContainer(b) && !isContainer(a);
    if (bothScalar || depth >= maxDepth) {
      if (!deepEqual(b, a)) emit(segments, b, a, false, uSpec, bsSpec, asSpec);
      return;
    }

    const bIsArray = Array.isArray(b);
    const aIsArray = Array.isArray(a);
    const bIsObject = isPlainObject(b);
    const aIsObject = isPlainObject(a);

    // Recurse only when both sides agree on the container kind. A value that
    // changes from an object to a list is a wholesale replacement.
    const arrayCompatible = (bIsArray || b == null) && (aIsArray || a == null) && (bIsArray || aIsArray);
    const objectCompatible =
      (bIsObject || b == null) && (aIsObject || a == null) && (bIsObject || aIsObject);

    if (arrayCompatible) {
      const bArr = bIsArray ? (b as JsonValue[]) : [];
      const aArr = aIsArray ? (a as JsonValue[]) : [];
      const len = Math.max(bArr.length, aArr.length);
      for (let i = 0; i < len; i++) {
        if (truncated) return;
        walk(
          [...segments, i],
          i < bArr.length ? bArr[i] : undefined,
          i < aArr.length ? aArr[i] : undefined,
          shadowAt(uSpec, i),
          shadowAt(bsSpec, i),
          shadowAt(asSpec, i),
          depth + 1,
        );
      }
      return;
    }

    if (objectCompatible) {
      const bObj = bIsObject ? (b as Record<string, JsonValue>) : {};
      const aObj = aIsObject ? (a as Record<string, JsonValue>) : {};
      // Union of both sides plus any key that only exists in the unknown tree:
      // a brand new computed attribute has no entry in `after` at all.
      const keys = new Set<string>([...Object.keys(bObj), ...Object.keys(aObj)]);
      if (isPlainObject(uSpec)) {
        for (const k of Object.keys(uSpec)) keys.add(k);
      }
      for (const key of [...keys].sort()) {
        if (truncated) return;
        walk(
          [...segments, key],
          Object.hasOwn(bObj, key) ? bObj[key] : undefined,
          Object.hasOwn(aObj, key) ? aObj[key] : undefined,
          shadowAt(uSpec, key),
          shadowAt(bsSpec, key),
          shadowAt(asSpec, key),
          depth + 1,
        );
      }
      return;
    }

    if (!deepEqual(b, a)) emit(segments, b, a, false, uSpec, bsSpec, asSpec);
  };

  // Walk each top level attribute separately so we can count the untouched ones.
  const beforeObj = isPlainObject(before) ? before : {};
  const afterObj = isPlainObject(after) ? after : {};
  const topKeys = new Set<string>([...Object.keys(beforeObj), ...Object.keys(afterObj)]);
  if (isPlainObject(afterUnknown)) {
    for (const k of Object.keys(afterUnknown)) topKeys.add(k);
  }

  let unchangedCount = 0;
  const unchangedPaths: string[] = [];
  for (const key of [...topKeys].sort()) {
    const emittedBefore = attrs.length;
    walk(
      [key],
      Object.hasOwn(beforeObj, key) ? beforeObj[key] : undefined,
      Object.hasOwn(afterObj, key) ? afterObj[key] : undefined,
      shadowAt(afterUnknown, key),
      shadowAt(beforeSensitive, key),
      shadowAt(afterSensitive, key),
      1,
    );
    if (attrs.length === emittedBefore && !truncated) {
      unchangedCount++;
      if (unchangedPaths.length < MAX_UNCHANGED_PATHS) unchangedPaths.push(key);
    }
  }

  return { attrs, unchangedCount, unchangedPaths, truncated };
}
