/**
 * The tree the report action writes under `site-dir`, ready for one
 * `aws s3 sync` into a bucket. Its layout is a contract with whatever reads
 * the bucket (docs/site-layout.md), so every path is built here and nowhere
 * else:
 *
 *   runs/<scope>/<sha>/<run>/<slug>/index.html
 *   runs/<scope>/<sha>/<run>/<slug>/run.json
 *   index/workspaces/<slug>/<inv>-<run>.json   (the same bytes as run.json)
 *
 * `run.json` describes the run and never holds a plan value, masked or not.
 */
import { destructiveChanges, totalChanges, type Counts } from "./types";
import { VERSION } from "./version";

/** `schema` of a `run.json`, raised only when a reader would misread it. */
export const RUN_RECORD_SCHEMA = 1;

/**
 * The longest `workspace` and `ref` in a `run.json`, in characters. They are
 * labels, the Worker shows no more of them than this, and a bound here keeps
 * every record far below the size it refuses to read.
 */
export const MAX_WORKSPACE_CHARS = 120;
export const MAX_REF_CHARS = 200;

/** `<inv>` counts down from this, so a plain listing is newest first. */
const INVERTED_FROM = 9_999_999_999_999;
const INVERTED_DIGITS = 13;

/** What the run context gives a site location; anything may be missing. */
export interface SiteContext {
  prNumber?: number | undefined;
  headSha?: string | undefined;
  runId?: string | undefined;
  runAttempt?: string | undefined;
  slug: string;
}

/** Where one workspace of one run lives in the tree. */
export interface SiteLocation {
  /** `pr-<number>`, or `manual` without a pull request. */
  scope: string;
  pr: number | null;
  /** The commit the plan is for, 40 lowercase hex. */
  sha: string;
  /** `<run id>-<attempt>`. */
  run: string;
  slug: string;
  /** `runs/<scope>/<sha>/<run>/<slug>/`, with the slash. */
  prefix: string;
}

export class SiteLayoutError extends Error {
  override name = "SiteLayoutError";
}

/*
 * The grammar of the path segments. The Worker refuses a key outside it, so
 * cf-worker/src/layout.ts holds the same patterns, and both test suites run
 * the edges in fixtures/site-layout-grammar.json.
 */
const SHA = /^[0-9a-f]{40}$/;
const PR_NUMBER = /^[1-9][0-9]{0,9}$/;
const RUN_ID = /^[1-9][0-9]{0,19}$/;
const ATTEMPT = /^[1-9][0-9]{0,3}$/;
/** What `slugify` gives, and nothing else. */
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

/**
 * The location of a workspace in the tree. A missing or malformed commit or
 * run id fails rather than give a path the run does not own.
 */
export function siteLocation(context: SiteContext): SiteLocation {
  const sha = context.headSha?.trim().toLowerCase() ?? "";
  if (!SHA.test(sha)) {
    throw new SiteLayoutError(
      `site-dir needs the full 40-character commit sha the plan is for, and got ${sha === "" ? "none" : JSON.stringify(sha)}. ` +
        "Set `head-sha`, or run inside a GitHub workflow.",
    );
  }
  const runId = context.runId?.trim() ?? "";
  if (!RUN_ID.test(runId)) {
    throw new SiteLayoutError(
      `site-dir needs the workflow run id (GITHUB_RUN_ID), and got ${runId === "" ? "none" : JSON.stringify(runId)}. Run it inside a GitHub workflow.`,
    );
  }
  // Every run has an attempt from 1; a runner too old to say is on its first.
  const attempt = context.runAttempt?.trim() || "1";
  if (!ATTEMPT.test(attempt)) {
    throw new SiteLayoutError(`site-dir: GITHUB_RUN_ATTEMPT ${JSON.stringify(attempt)} is not a whole number from 1 to 9999.`);
  }
  const pr = context.prNumber ?? null;
  // Never filed under `manual` instead: that would hide the run from its pull request.
  if (pr !== null && !PR_NUMBER.test(String(pr))) {
    throw new SiteLayoutError(`site-dir: ${pr} is not a pull request number.`);
  }
  const { slug } = context;
  if (!SLUG.test(slug)) {
    throw new SiteLayoutError(
      `site-dir: the workspace slug ${JSON.stringify(slug)} cannot be a path segment. ` +
        "It must be 1 to 80 lowercase letters, digits or '-', and start with a letter or digit.",
    );
  }

  const scope = pr === null ? "manual" : `pr-${pr}`;
  const run = `${runId}-${attempt}`;
  return { scope, pr, sha, run, slug, prefix: `runs/${scope}/${sha}/${run}/${slug}/` };
}

/**
 * `<inv>` for a time: what is left of 9999999999999 after its milliseconds,
 * 13 digits with leading zeros, so later runs sort first.
 */
export function invertedTime(createdAt: string): string {
  const ms = Date.parse(createdAt);
  if (!Number.isFinite(ms) || ms < 0 || ms > INVERTED_FROM) {
    throw new SiteLayoutError(`site-dir: ${JSON.stringify(createdAt)} is not a usable time.`);
  }
  return String(INVERTED_FROM - ms).padStart(INVERTED_DIGITS, "0");
}

/** Cut a label to `max` characters, never through the middle of one. */
function label(value: string, max: number): string {
  const chars = Array.from(value);
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : value;
}

/** What `run.json` says beyond the location; values that are absent are "" or null. */
export interface RunRecordInput {
  workspace: string;
  ref: string;
  actor: string;
  repository: string;
  runUrl: string;
  createdAt: string;
  counts: Counts;
  /** The report's `index.html` shows sensitive values. */
  sensitive: boolean;
}

/** The metadata of one workspace in one run: no plan values, in a fixed key order. */
export interface RunRecord {
  schema: number;
  /** The version of tf-diff-viz that wrote the record and the page. */
  version: string;
  workspace: string;
  slug: string;
  scope: string;
  pr: number | null;
  sha: string;
  ref: string;
  actor: string;
  repository: string;
  run: string;
  runUrl: string;
  createdAt: string;
  counts: { create: number; update: number; delete: number; replace: number; total: number };
  hasChanges: boolean;
  destructive: boolean;
  sensitive: boolean;
  path: string;
}

export function runRecord(location: SiteLocation, input: RunRecordInput): RunRecord {
  const { counts } = input;
  // The same sums the action's `total`, `destructive` and `has-changes` outputs give.
  const total = totalChanges(counts);
  return {
    schema: RUN_RECORD_SCHEMA,
    version: VERSION,
    workspace: label(input.workspace, MAX_WORKSPACE_CHARS),
    slug: location.slug,
    scope: location.scope,
    pr: location.pr,
    sha: location.sha,
    ref: label(input.ref, MAX_REF_CHARS),
    actor: input.actor,
    repository: input.repository,
    run: location.run,
    runUrl: input.runUrl,
    createdAt: input.createdAt,
    counts: { create: counts.create, update: counts.update, delete: counts.delete, replace: counts.replace, total },
    hasChanges: total > 0,
    destructive: destructiveChanges(counts) > 0,
    sensitive: input.sensitive,
    path: `${location.prefix}index.html`,
  };
}

/** One file of the tree: its path relative to `site-dir`, always with `/`. */
export interface SiteFile {
  path: string;
  content: string;
}

/** The three files of one workspace's run, the record pretty-printed with a final newline. */
export function siteFiles(location: SiteLocation, record: RunRecord, html: string): SiteFile[] {
  const json = `${JSON.stringify(record, null, 2)}\n`;
  return [
    { path: `${location.prefix}index.html`, content: html },
    { path: `${location.prefix}run.json`, content: json },
    { path: `index/workspaces/${location.slug}/${invertedTime(record.createdAt)}-${location.run}.json`, content: json },
  ];
}

/**
 * The branch a run is on, as `run.json` gives it: the pull request's head
 * branch, or the pushed branch without `refs/heads/`. A tag or any other ref
 * is not a branch, and gives "".
 */
export function branchName(ref: string | undefined): string {
  if (!ref) return "";
  if (ref.startsWith("refs/heads/")) return ref.slice("refs/heads/".length);
  return ref.startsWith("refs/") ? "" : ref;
}
