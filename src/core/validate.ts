/**
 * Rebuild a `WorkspaceReport` from untrusted JSON.
 *
 * The aggregate action reads `tf-diff-viz.json` files out of artifacts. In the
 * fork-safe workflow those artifacts are produced by a pull request's own
 * code, so the file is attacker-controlled input to a job that holds a write
 * token. Nothing is copied through: every field is read by name, checked for
 * its type, bounded in size, and placed into a fresh object. Unknown keys are
 * dropped, and a file that does not look like a report at all is rejected.
 */

import {
  COUNTED_ACTIONS,
  MAX_UNCHANGED_PATHS,
  emptyCounts,
  type AttrChange,
  type AttrKind,
  type ChangeAction,
  type Counts,
  type JsonValue,
  type OutputChange,
  type ProviderInstance,
  type ProviderSetting,
  type ReportMeta,
  type ResourceChange,
  type WorkspaceReport,
} from "./types";
import { findRepeatedChanges, normalizeRepeatThreshold } from "./repeated";
import { safeHttpUrl, slugify } from "./util";

const MAX_STRING = 4096;
const MAX_RESOURCES = 20_000;
const MAX_ATTRS = 5_000;
const MAX_LIST = 2_000;
const MAX_VALUE_DEPTH = 64;
/** Longest unchanged attribute name kept. A longer one is dropped, never cut into another name. */
const MAX_NAME = 256;

const ACTIONS: readonly ChangeAction[] = ["no-op", "create", "read", "update", "delete", "replace", "forget"];
const ATTR_KINDS: readonly AttrKind[] = ["add", "remove", "update"];

export class ModelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelError";
  }
}

type Bag = Record<string, unknown>;

function isBag(value: unknown): value is Bag {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.slice(0, MAX_STRING) : fallback;
}

function optStr(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value.slice(0, MAX_STRING) : undefined;
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function list(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

function strings(value: unknown): string[] {
  return list(value, MAX_LIST).filter((item): item is string => typeof item === "string").map((item) => str(item));
}

/** Deep copy of a plan value that cannot carry a prototype or run away in depth. */
function json(value: unknown, depth = 0): JsonValue | undefined {
  if (value === undefined) return undefined;
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (depth >= MAX_VALUE_DEPTH) return null;
  if (Array.isArray(value)) return value.map((item) => json(item, depth + 1) ?? null);
  if (typeof value === "object") {
    const out: Record<string, JsonValue> = Object.create(null) as Record<string, JsonValue>;
    for (const [key, item] of Object.entries(value as Bag)) {
      out[key] = json(item, depth + 1) ?? null;
    }
    return { ...out };
  }
  return null;
}

function action(value: unknown): ChangeAction {
  return ACTIONS.includes(value as ChangeAction) ? (value as ChangeAction) : "no-op";
}

function counts(value: unknown): Counts {
  const out = emptyCounts();
  if (!isBag(value)) return out;
  for (const key of Object.keys(out) as (keyof Counts)[]) out[key] = count(value[key]);
  return out;
}

/**
 * The declared counts, raised wherever the model's own lists show more. A
 * list cut short by `maxResources` shows fewer than were counted, never more,
 * so a model cannot declare no destroys while listing some.
 */
function consistentCounts(value: unknown, lists: readonly (readonly ResourceChange[])[]): Counts {
  const out = counts(value);
  const listed = emptyCounts();
  for (const items of lists) for (const res of items) listed[res.action] += 1;
  for (const key of COUNTED_ACTIONS) out[key] = Math.max(out[key], listed[key]);
  return out;
}

function attr(value: unknown): AttrChange | undefined {
  if (!isBag(value)) return undefined;
  return {
    path: str(value["path"]),
    segments: list(value["segments"], 256).filter(
      (seg): seg is string | number => typeof seg === "string" || (typeof seg === "number" && Number.isFinite(seg)),
    ),
    kind: ATTR_KINDS.includes(value["kind"] as AttrKind) ? (value["kind"] as AttrKind) : "update",
    before: json(value["before"]),
    after: json(value["after"]),
    beforeSensitive: value["beforeSensitive"] === true,
    afterSensitive: value["afterSensitive"] === true,
    unknown: value["unknown"] === true,
    ...(value["partlyUnknown"] === true ? { partlyUnknown: true } : {}),
    forcesReplacement: value["forcesReplacement"] === true,
  };
}

/**
 * Unchanged attribute names: strings of a sane length, each once, sorted, no
 * more than the model's own count and `MAX_UNCHANGED_PATHS`. `undefined` when
 * the model has no list, as one written before names were kept.
 */
function unchangedPaths(value: unknown, total: number): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const names = new Set<string>();
  for (const item of list(value, MAX_LIST)) {
    if (typeof item === "string" && item !== "" && item.length <= MAX_NAME) names.add(item);
  }
  return [...names].sort().slice(0, Math.min(MAX_UNCHANGED_PATHS, total));
}

function resource(value: unknown): ResourceChange | undefined {
  if (!isBag(value) || typeof value["address"] !== "string") return undefined;
  const index = value["index"];
  const actionReason = optStr(value["actionReason"]);
  const importId = optStr(value["importId"]);
  const previousAddress = optStr(value["previousAddress"]);
  const deposed = optStr(value["deposed"]);
  const unchangedCount = count(value["unchangedCount"]);
  const unchanged = unchangedPaths(value["unchangedPaths"], unchangedCount);
  return {
    address: str(value["address"]),
    module: str(value["module"]),
    type: str(value["type"]),
    name: str(value["name"]),
    ...(typeof index === "string" || (typeof index === "number" && Number.isFinite(index))
      ? { index: typeof index === "string" ? str(index) : index }
      : {}),
    mode: value["mode"] === "data" ? "data" : "managed",
    provider: str(value["provider"]),
    action: action(value["action"]),
    ...(actionReason ? { actionReason } : {}),
    createBeforeDestroy: value["createBeforeDestroy"] === true,
    ...(importId ? { importId } : {}),
    ...(previousAddress ? { previousAddress } : {}),
    ...(deposed ? { deposed } : {}),
    attrs: list(value["attrs"], MAX_ATTRS).map(attr).filter((a): a is AttrChange => a !== undefined),
    unchangedCount,
    ...(unchanged ? { unchangedPaths: unchanged } : {}),
    forcesReplacementPaths: strings(value["forcesReplacementPaths"]),
    attrsTruncated: value["attrsTruncated"] === true,
  };
}

function resources(value: unknown): ResourceChange[] {
  return list(value, MAX_RESOURCES).map(resource).filter((r): r is ResourceChange => r !== undefined);
}

function output(value: unknown): OutputChange | undefined {
  if (!isBag(value) || typeof value["name"] !== "string") return undefined;
  return {
    name: str(value["name"]),
    action: action(value["action"]),
    before: json(value["before"]),
    after: json(value["after"]),
    sensitive: value["sensitive"] === true,
    unknown: value["unknown"] === true,
  };
}

function setting(value: unknown): ProviderSetting | undefined {
  if (!isBag(value) || typeof value["name"] !== "string") return undefined;
  const redacted = value["redacted"] === true;
  const settingValue = redacted ? undefined : json(value["value"]);
  const references = strings(value["references"]);
  return {
    name: str(value["name"]),
    ...(settingValue !== undefined ? { value: settingValue } : {}),
    computed: value["computed"] === true,
    redacted,
    ...(references.length > 0 ? { references } : {}),
  };
}

function provider(value: unknown): ProviderInstance | undefined {
  if (!isBag(value) || typeof value["name"] !== "string") return undefined;
  const alias = optStr(value["alias"]);
  const versionConstraint = optStr(value["versionConstraint"]);
  return {
    key: str(value["key"], str(value["name"])),
    name: str(value["name"]),
    label: str(value["label"], str(value["name"])),
    ...(alias ? { alias } : {}),
    fullName: str(value["fullName"]),
    ...(versionConstraint ? { versionConstraint } : {}),
    module: str(value["module"]),
    settings: list(value["settings"], MAX_LIST).map(setting).filter((s): s is ProviderSetting => s !== undefined),
    resourceCount: count(value["resourceCount"]),
    changeCount: count(value["changeCount"]),
    inferred: value["inferred"] === true,
  };
}

function meta(value: unknown): ReportMeta {
  if (!isBag(value)) return {};
  const out: ReportMeta = {};
  const repo = optStr(value["repo"]);
  // `owner/name` only: this string is turned into a github.com link.
  if (repo && /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repo)) out.repo = repo;
  const sha = optStr(value["sha"]);
  if (sha && /^[0-9a-f]{7,64}$/i.test(sha)) out.sha = sha;
  const ref = optStr(value["ref"]);
  if (ref) out.ref = ref.slice(0, 256);
  const prNumber = value["prNumber"];
  if (typeof prNumber === "number" && Number.isSafeInteger(prNumber) && prNumber > 0) out.prNumber = prNumber;
  const runId = optStr(value["runId"]);
  if (runId && /^[0-9]{1,20}$/.test(runId)) out.runId = runId;
  const runUrl = safeHttpUrl(value["runUrl"]);
  if (runUrl) out.runUrl = runUrl;
  const actor = optStr(value["actor"]);
  if (actor) out.actor = actor.slice(0, 100);
  return out;
}

export function sanitizeWorkspaceReport(input: unknown): WorkspaceReport {
  if (!isBag(input)) throw new ModelError("not a JSON object");
  if (typeof input["schema"] !== "number" || !Number.isInteger(input["schema"])) {
    throw new ModelError("missing schema version");
  }
  if (typeof input["label"] !== "string" || input["label"].trim() === "") {
    throw new ModelError("missing label");
  }
  if (!Array.isArray(input["resources"])) throw new ModelError("missing resources");

  const label = input["label"].slice(0, 200);
  const directory = optStr(input["directory"]);
  const workspace = optStr(input["workspace"]);
  const planTimestamp = optStr(input["planTimestamp"]);
  const reportUrl = safeHttpUrl(input["reportUrl"]);
  const truncated = input["resourcesTruncated"];
  const changes = resources(input["resources"]);
  // Absent from models written before data reads got their own list.
  const dataReads = resources(input["dataReads"]);
  const repeatThreshold = normalizeRepeatThreshold(input["repeatThreshold"]);

  return {
    schema: input["schema"],
    label,
    // Slugs become element ids, anchors and path segments; never trust one as given.
    slug: slugify(str(input["slug"], label)),
    ...(directory ? { directory } : {}),
    ...(workspace ? { workspace } : {}),
    terraformVersion: str(input["terraformVersion"]).slice(0, 64),
    formatVersion: str(input["formatVersion"]).slice(0, 64),
    ...(planTimestamp ? { planTimestamp: planTimestamp.slice(0, 64) } : {}),
    generatedAt: str(input["generatedAt"]).slice(0, 64),
    errored: input["errored"] === true,
    counts: consistentCounts(input["counts"], [changes, dataReads]),
    resources: changes,
    dataReads,
    ...(input["dataReadsInMarkdown"] === true ? { dataReadsInMarkdown: true } : {}),
    // The model's own list is never read: folding hides rows, so a pattern it
    // invented would take real changes out of their cards. Recomputed from
    // the rebuilt resources instead, by the same function as for a fresh
    // plan, which also keeps sensitive and unknown values out. A model
    // written before repeated changes existed has none.
    repeated: Array.isArray(input["repeated"]) ? findRepeatedChanges(changes, repeatThreshold) : [],
    repeatThreshold,
    drift: resources(input["drift"]),
    outputs: list(input["outputs"], MAX_LIST).map(output).filter((o): o is OutputChange => o !== undefined),
    providers: list(input["providers"], MAX_LIST).map(provider).filter((p): p is ProviderInstance => p !== undefined),
    ...(reportUrl ? { reportUrl } : {}),
    meta: meta(input["meta"]),
    ...(isBag(truncated) ? { resourcesTruncated: { shown: count(truncated["shown"]), total: count(truncated["total"]) } } : {}),
  };
}

/**
 * Replace every report link with one derived from the workflow's own
 * `base-url` input.
 *
 * A model's `reportUrl` comes out of an artifact, which in the fork-safe
 * workflow is written by the pull request's code. Keeping it would let a fork
 * make the trusted comment link reviewers to a page of its choosing, so the
 * aggregate action never uses it: links point into the published directory,
 * and without a usable `base-url` there are none.
 */
export function assignReportUrls(workspaces: WorkspaceReport[], baseUrl: string): string | undefined {
  const trusted = safeHttpUrl(baseUrl.replace(/[?#].*$/, "").replace(/\/+$/, ""))?.replace(/\/+$/, "");
  for (const ws of workspaces) {
    if (trusted) ws.reportUrl = `${trusted}/index.html#${ws.slug}`;
    else delete ws.reportUrl;
  }
  return trusted;
}
