/**
 * `run.json`: the metadata the action writes next to every report, and the
 * same bytes again under `index/workspaces/`.
 *
 * A workflow in the repository writes these files, so every byte is
 * untrusted. A file is accepted only when its structure checks out (schema,
 * scope, commit, run, slug, the pull request number that goes with the scope,
 * counts, flags, and a `path` equal to the key the report sits under); fields
 * that are only displayed (branch, actor, repository, run URL, time) are
 * dropped one by one when they look wrong, without losing the entry. Unknown
 * keys are ignored, so the action can add a field without raising `schema`.
 */
import { isRun, isScope, isSha, isSlug, prNumber, runKey, type RunRef } from "./layout";

/** A run.json larger than this is not read at all. Real ones are under 1 KiB. */
export const MAX_RUN_JSON_BYTES = 16 * 1024;

export interface Counts {
  create: number;
  update: number;
  delete: number;
  replace: number;
  total: number;
}

export interface RunMeta extends RunRef {
  /** Display label, cleaned; the slug when the file has none. */
  workspace: string;
  pr: number | null;
  ref: string;
  actor: string;
  repository: string;
  /** An https URL on the configured forge, or undefined. */
  runUrl: string | undefined;
  /** Normalised ISO time, or undefined when missing or malformed. */
  createdAt: string | undefined;
  createdMs: number | undefined;
  counts: Counts;
  hasChanges: boolean;
  destructive: boolean;
  sensitive: boolean;
}

/** The longest labels shown; the action cuts them to the same lengths. */
export const MAX_WORKSPACE_CHARS = 120;
export const MAX_REF_CHARS = 200;

const COUNT_KEYS = ["create", "update", "delete", "replace", "total"] as const;
const MAX_COUNT = 10_000_000;

/** A GitHub login. Enterprise-managed users have an `_` in theirs, apps end in `[bot]`. */
const ACTOR = /^[A-Za-z0-9][A-Za-z0-9_-]{0,38}(?:\[bot\])?$/;
const REPOSITORY = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Control characters, bidirectional overrides and invisible characters, which
 * could make a label read as something it is not.
 */
const INVISIBLE_RANGES: readonly (readonly [number, number])[] = [
  [0x0000, 0x001f], [0x007f, 0x009f], [0x00ad, 0x00ad], [0x061c, 0x061c], [0x115f, 0x1160], [0x180e, 0x180e],
  [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0x3164, 0x3164], [0xfe00, 0xfe0f], [0xfeff, 0xfeff],
  [0xffa0, 0xffa0], [0xfff9, 0xfffb], [0xe0000, 0xe007f],
];

function isInvisible(codePoint: number): boolean {
  return INVISIBLE_RANGES.some(([from, to]) => codePoint >= from && codePoint <= to);
}

/** Make an untrusted string safe to show as one line of text (it is still escaped on output). */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const visible = Array.from(value.slice(0, max * 4), (c) => (isInvisible(c.codePointAt(0)!) ? " " : c)).join("");
  const chars = Array.from(visible.replace(/\s+/g, " ").trim());
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
}

/** An absolute https URL without credentials, or undefined. */
export function safeHttpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") return undefined;
  return url.href;
}

const DEFAULT_FORGE_ORIGIN = "https://github.com";

/** The GITHUB_ORIGIN variable as an origin; undefined when it is set to anything but one. */
export function forgeOrigin(value: string | undefined): string | undefined {
  const v = (value ?? "").trim();
  if (v === "") return DEFAULT_FORGE_ORIGIN;
  const href = safeHttpsUrl(v);
  if (href === undefined) return undefined;
  const { origin } = new URL(href);
  return href === `${origin}/` ? origin : undefined;
}

/** A run URL on the forge; the pages call these links GitHub, so any other host is dropped. */
function forgeUrl(value: unknown, forge: string): string | undefined {
  const href = safeHttpsUrl(value);
  return href !== undefined && new URL(href).origin === forge ? href : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, pattern: RegExp): string {
  return typeof value === "string" && pattern.test(value) ? value : "";
}

function counts(value: unknown): Counts | undefined {
  if (!isRecord(value)) return undefined;
  const out: Partial<Counts> = {};
  for (const key of COUNT_KEYS) {
    const n = value[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > MAX_COUNT) return undefined;
    out[key] = n;
  }
  return out as Counts;
}

function createdAt(value: unknown): { iso: string; ms: number } | undefined {
  if (typeof value !== "string" || !ISO_TIME.test(value)) return undefined;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return undefined;
  return { iso: new Date(ms).toISOString(), ms };
}

/**
 * Validate the text of a run.json. `expect` holds what the key it was found
 * under says (all four parts for `runs/...`, slug and run for an index entry);
 * a file claiming anything else is rejected. A run URL outside `forge` is dropped.
 */
export function parseRunMeta(text: string, expect: Partial<RunRef>, forge: string = DEFAULT_FORGE_ORIGIN): RunMeta | undefined {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(data) || data["schema"] !== 1) return undefined;

  const { scope, sha, run, slug } = data;
  if (typeof scope !== "string" || !isScope(scope)) return undefined;
  if (typeof sha !== "string" || !isSha(sha)) return undefined;
  if (typeof run !== "string" || !isRun(run)) return undefined;
  if (typeof slug !== "string" || !isSlug(slug)) return undefined;
  const ref: RunRef = { scope, sha, run, slug };
  for (const part of ["scope", "sha", "run", "slug"] as const) {
    if (expect[part] !== undefined && expect[part] !== ref[part]) return undefined;
  }

  // The pull request number has to agree with the scope.
  const pr = prNumber(scope);
  if (data["pr"] !== pr) return undefined;

  // The report this file describes is the one next to it, nowhere else.
  if (data["path"] !== runKey(ref, "index.html")) return undefined;

  const c = counts(data["counts"]);
  if (!c) return undefined;
  const { hasChanges, destructive, sensitive } = data;
  if (typeof hasChanges !== "boolean" || typeof destructive !== "boolean" || typeof sensitive !== "boolean") return undefined;

  const time = createdAt(data["createdAt"]);
  return {
    ...ref,
    workspace: cleanText(data["workspace"], MAX_WORKSPACE_CHARS) || slug,
    pr,
    ref: cleanText(data["ref"], MAX_REF_CHARS),
    actor: str(data["actor"], ACTOR),
    repository: str(data["repository"], REPOSITORY),
    runUrl: forgeUrl(data["runUrl"], forge),
    createdAt: time?.iso,
    createdMs: time?.ms,
    counts: c,
    hasChanges,
    destructive,
    sensitive,
  };
}

/**
 * Links to the pull request and the commit on the forge the run came from:
 * the origin of the (validated) run URL plus the (validated) repository.
 */
export function forgeLinks(meta: RunMeta): { pr?: string; commit?: string } {
  if (!meta.runUrl || !meta.repository) return {};
  const origin = new URL(meta.runUrl).origin;
  const base = `${origin}/${meta.repository}`;
  return {
    pr: meta.pr === null ? undefined : `${base}/pull/${meta.pr}`,
    commit: `${base}/commit/${meta.sha}`,
  };
}
