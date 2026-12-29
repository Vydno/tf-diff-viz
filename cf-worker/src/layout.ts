/**
 * The bucket layout, as a grammar. Every key the worker reads, and every path
 * segment it accepts from a URL, has to match one of these patterns exactly;
 * anything else (other characters, percent escapes, `.` or `..` segments,
 * other file names, `index/` for raw access) is refused before the bucket is
 * touched.
 *
 *   runs/<scope>/<sha>/<run>/<slug>/index.html
 *   runs/<scope>/<sha>/<run>/<slug>/run.json
 *   index/workspaces/<slug>/<inv>-<run>.json
 *
 * See docs/site-layout.md in the repository for the contract itself. The
 * action refuses to write a key outside this grammar: src/core/site.ts holds
 * the same patterns, and both test suites run the edges in
 * fixtures/site-layout-grammar.json.
 */

/** `pr-<number>` (no leading zero) or `manual`. */
const SCOPE = String.raw`(?:pr-[1-9][0-9]{0,9}|manual)`;
/** A full commit id, lower case. */
const SHA = String.raw`[0-9a-f]{40}`;
/** `<run_id>-<attempt>`, both positive integers without leading zeros. */
const RUN = String.raw`[1-9][0-9]{0,19}-[1-9][0-9]{0,3}`;
/** A workspace slug, as the action's `slugify` gives it. */
const SLUG = String.raw`[a-z0-9][a-z0-9-]{0,79}`;
/** 9999999999999 minus the epoch milliseconds of `createdAt`, 13 digits. */
const INV = String.raw`[0-9]{13}`;

const SCOPE_RE = new RegExp(`^${SCOPE}$`);
const SHA_RE = new RegExp(`^${SHA}$`);
const RUN_RE = new RegExp(`^${RUN}$`);
const SLUG_RE = new RegExp(`^${SLUG}$`);
const INV_RE = new RegExp(`^${INV}$`);

const RUN_FILE_RE = new RegExp(`^runs/(${SCOPE})/(${SHA})/(${RUN})/(${SLUG})/(index\\.html|run\\.json)$`);
const INDEX_ENTRY_RE = new RegExp(`^index/workspaces/(${SLUG})/(${INV})-(${RUN})\\.json$`);
const RAW_PATH_RE = new RegExp(`^/runs/(${SCOPE})/(${SHA})/(${RUN})/(${SLUG})/(index\\.html|run\\.json)?$`);
const VIEW_PATH_RE = new RegExp(`^/view/(${SCOPE})/(${SHA})/(${RUN})/(${SLUG})/?$`);

export const RUNS_PREFIX = "runs/";
export const WORKSPACE_INDEX_PREFIX = "index/workspaces/";
export const INV_BASE = 9_999_999_999_999;

export type RunFile = "index.html" | "run.json";

/** One workspace of one run: the directory `runs/<scope>/<sha>/<run>/<slug>/`. */
export interface RunRef {
  scope: string;
  sha: string;
  run: string;
  slug: string;
}

export interface IndexEntryRef {
  key: string;
  slug: string;
  inv: string;
  run: string;
}

export const isScope = (value: string): boolean => SCOPE_RE.test(value);
export const isSha = (value: string): boolean => SHA_RE.test(value);
export const isRun = (value: string): boolean => RUN_RE.test(value);
export const isSlug = (value: string): boolean => SLUG_RE.test(value);
export const isInv = (value: string): boolean => INV_RE.test(value);

/** The scope for a pull request number, or undefined when it is not one. */
export function prScope(number: string): string | undefined {
  const scope = `pr-${number}`;
  return /^[1-9][0-9]{0,9}$/.test(number) && isScope(scope) ? scope : undefined;
}

/** The pull request number of a `pr-<n>` scope, or null for `manual`. */
export function prNumber(scope: string): number | null {
  return scope.startsWith("pr-") ? Number(scope.slice(3)) : null;
}

export function runDir(ref: RunRef): string {
  return `${RUNS_PREFIX}${ref.scope}/${ref.sha}/${ref.run}/${ref.slug}/`;
}

export function runKey(ref: RunRef, file: RunFile): string {
  return runDir(ref) + file;
}

/** The URL path of the view page for one workspace of one run. */
export function viewPath(ref: RunRef): string {
  return `/view/${ref.scope}/${ref.sha}/${ref.run}/${ref.slug}`;
}

/** The URL path of the raw report, served by the worker as stored. */
export function rawPath(ref: RunRef, file: RunFile = "index.html"): string {
  return `/${runKey(ref, file)}`;
}

export function scopePath(scope: string): string {
  return scope === "manual" ? "/manual" : `/pr/${scope.slice(3)}`;
}

export function parseRunKey(key: string): (RunRef & { file: RunFile }) | undefined {
  const m = RUN_FILE_RE.exec(key);
  if (!m) return undefined;
  return { scope: m[1]!, sha: m[2]!, run: m[3]!, slug: m[4]!, file: m[5] as RunFile };
}

export function parseIndexKey(key: string): IndexEntryRef | undefined {
  const m = INDEX_ENTRY_RE.exec(key);
  if (!m) return undefined;
  return { key, slug: m[1]!, inv: m[2]!, run: m[3]! };
}

/**
 * A request path under `/runs/`. A path ending in `/` means `index.html`.
 * The path is matched as the URL parser left it: still percent-encoded, with
 * dot segments already resolved, so `%2F`, `%2e` and friends never match.
 */
export function parseRawPath(pathname: string): (RunRef & { file: RunFile }) | undefined {
  const m = RAW_PATH_RE.exec(pathname);
  if (!m) return undefined;
  return { scope: m[1]!, sha: m[2]!, run: m[3]!, slug: m[4]!, file: (m[5] as RunFile | undefined) ?? "index.html" };
}

export function parseViewPath(pathname: string): RunRef | undefined {
  const m = VIEW_PATH_RE.exec(pathname);
  if (!m) return undefined;
  return { scope: m[1]!, sha: m[2]!, run: m[3]!, slug: m[4]! };
}

/** The last path segment of a delimited prefix such as `runs/pr-12/`. */
export function lastSegment(prefix: string): string {
  const trimmed = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
  return trimmed.slice(trimmed.lastIndexOf("/") + 1);
}

/** `<run_id>-<attempt>` taken apart: a re-run keeps the id and raises the attempt. */
export function splitRun(run: string): { id: string; attempt: number } {
  const [id, attempt] = run.split("-") as [string, string];
  return { id, attempt: Number(attempt) };
}

/** Run ids sort numerically: GitHub hands out run ids in increasing order. */
export function compareRunsNewestFirst(a: string, b: string): number {
  const [aId, aAttempt] = a.split("-") as [string, string];
  const [bId, bAttempt] = b.split("-") as [string, string];
  if (aId.length !== bId.length) return bId.length - aId.length;
  if (aId !== bId) return aId < bId ? 1 : -1;
  return Number(bAttempt) - Number(aAttempt);
}

/** Epoch milliseconds encoded in an inverted index timestamp. */
export function invToEpochMs(inv: string): number {
  return INV_BASE - Number(inv);
}

/** The inverted timestamp of a time, or undefined for one the layout cannot hold. */
export function epochMsToInv(ms: number): string | undefined {
  return ms >= 0 && ms <= INV_BASE ? String(INV_BASE - ms).padStart(13, "0") : undefined;
}
