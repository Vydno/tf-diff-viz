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
  MAX_TYPE_CHARS,
  MAX_UNCHANGED_OUTPUTS,
  MAX_VALUE_DEPTH,
  MAX_UNCHANGED_PATHS,
  MAX_STRING,
  emptyCounts,
  totalChanges,
  type AttrChange,
  type AttrKind,
  type ChangeAction,
  type Counts,
  type DriftOutcome,
  type JsonKind,
  type JsonValue,
  type ModuleCall,
  type ModuleEntry,
  type ModulesReport,
  type OtherChanges,
  type OutputChange,
  type ProviderInstance,
  type ProviderSetting,
  type ReportMeta,
  type ResourceChange,
  type UnchangedOutput,
  type WorkspaceReport,
} from "./types";
import { driftOutcomes } from "./drift";
import { MAX_MANIFEST_ENTRIES, MAX_MODULE_ROWS, MAX_VERSION_CHARS, finishModules, isModuleKey, type RawModuleRow } from "./modules";
import { outputName, pruneUnknown } from "./outputs";
import { findRepeatedChanges, normalizeRepeatThreshold } from "./repeated";
import { safeHttpUrl, slugify, truncate } from "./util";

const MAX_RESOURCES = 20_000;
const MAX_ATTRS = 5_000;
const MAX_LIST = 2_000;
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

/**
 * Deep copy of a plan value that cannot carry a prototype or run away in
 * depth: a container `MAX_VALUE_DEPTH` levels down becomes `null`, and
 * `cut.hit` says that happened.
 */
function json(value: unknown, depth = 0, cut?: { hit: boolean }): JsonValue | undefined {
  if (value === undefined) return undefined;
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (depth >= MAX_VALUE_DEPTH) {
    if (cut && typeof value === "object") cut.hit = true;
    return null;
  }
  if (Array.isArray(value)) return value.map((item) => json(item, depth + 1, cut) ?? null);
  if (typeof value === "object") {
    const out: Record<string, JsonValue> = Object.create(null) as Record<string, JsonValue>;
    for (const [key, item] of Object.entries(value as Bag)) {
      out[key] = json(item, depth + 1, cut) ?? null;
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

/** What a plan does besides its actions, as the model states it; undefined when nothing. */
function otherChanges(value: unknown): OtherChanges | undefined {
  if (!isBag(value)) return undefined;
  const out: OtherChanges = {};
  for (const key of ["imports", "moves", "invocations", "refreshed"] as const) {
    const n = count(value[key]);
    if (n > 0) out[key] = n;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * `hasChanges` as the model states it, except that a plan that did not error
 * has changes whenever it acts on a resource, and an errored one never has.
 * Worked out from the rest of the model when it was written before the field.
 */
function hasChanges(stated: unknown, errored: boolean, counted: Counts, outputs: number): boolean {
  if (errored) return false;
  if (totalChanges(counted) + counted.read > 0) return true;
  return typeof stated === "boolean" ? stated : outputs > 0;
}

function attr(value: unknown): AttrChange | undefined {
  if (!isBag(value)) return undefined;
  const beforeSensitive = value["beforeSensitive"] === true;
  const afterSensitive = value["afterSensitive"] === true;
  const unknown = value["unknown"] === true;
  return {
    path: str(value["path"]),
    segments: list(value["segments"], 256).filter(
      (seg): seg is string | number => typeof seg === "string" || (typeof seg === "number" && Number.isFinite(seg)),
    ),
    kind: ATTR_KINDS.includes(value["kind"] as AttrKind) ? (value["kind"] as AttrKind) : "update",
    // What parse.ts redacts stays out whatever the model holds, as for an
    // output: a sensitive side has no value, and an unknown row no after. A
    // report drawn with sensitive values shown (`unmasked`) is never a model,
    // and nothing read from one can turn into it.
    before: beforeSensitive ? undefined : json(value["before"]),
    after: afterSensitive || unknown ? undefined : json(value["after"]),
    beforeSensitive,
    afterSensitive,
    unknown,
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
  const rawAttrs = value["attrs"];
  const attrs = list(rawAttrs, MAX_ATTRS).map(attr).filter((a): a is AttrChange => a !== undefined);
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
    attrs,
    unchangedCount,
    ...(unchanged ? { unchangedPaths: unchanged } : {}),
    forcesReplacementPaths: strings(value["forcesReplacementPaths"]),
    // Cut by the model's own account, or here: past MAX_ATTRS, or a row
    // dropped as unreadable. Either way the list is not whole, and nothing
    // reads it as whole (drift outcomes, the card's note).
    attrsTruncated: value["attrsTruncated"] === true || (Array.isArray(rawAttrs) && attrs.length < rawAttrs.length),
  };
}

function resources(value: unknown): ResourceChange[] {
  return list(value, MAX_RESOURCES).map(resource).filter((r): r is ResourceChange => r !== undefined);
}

/**
 * Drift entries, each outcome decided again from the model's own lists by
 * the same function as for a fresh plan (drift.ts), never taken as stated: a
 * model cannot make drift look handled that its own planned changes do not
 * touch. A model's list of planned changes is whole unless it says it was
 * cut, or holds more than this rebuild keeps. Only where it was cut and the
 * address is not in it does the stated outcome count, and then only "no
 * change planned", which a fresh plan states from the whole list and which
 * claims nothing is handled; any other becomes `cut`. An entry without an
 * outcome, as a model written before outcomes were kept has, keeps none.
 */
function driftEntries(input: Bag, changes: readonly ResourceChange[]): ResourceChange[] {
  const entries: ResourceChange[] = [];
  const stated = new Map<ResourceChange, unknown>();
  for (const item of list(input["drift"], MAX_RESOURCES)) {
    const entry = resource(item);
    if (!entry) continue;
    entries.push(entry);
    if (isBag(item) && item["outcome"] !== undefined) stated.set(entry, item["outcome"]);
  }
  // Cut as the rebuilt report says it was, so a row and the banner agree.
  const whole = !isBag(input["resourcesTruncated"]) && Array.isArray(input["resources"]) && input["resources"].length <= MAX_RESOURCES;
  const outcomes = driftOutcomes(entries, changes, (entry) => {
    if (whole) return "unplanned";
    const none: DriftOutcome = entry.action === "delete" ? "deleted-unplanned" : "unplanned";
    return stated.get(entry) === none ? "unplanned" : "cut";
  });
  entries.forEach((entry, i) => {
    if (stated.has(entry)) entry.outcome = outcomes[i]!;
  });
  return entries;
}

/** A terraform type as the model states it: text, cut like a fresh plan's. */
function typeStr(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? truncate(value, MAX_TYPE_CHARS) : undefined;
}

function output(value: unknown): OutputChange | undefined {
  if (!isBag(value) || typeof value["name"] !== "string") return undefined;
  const sensitive = value["sensitive"] === true;
  const unknown = value["unknown"] === true;
  const cut = { hit: false };
  const out: OutputChange = {
    // Cut as parse.ts cuts it, never dropped: dropping one would hide a change.
    // Its id is the renderer's to make unique, whatever the name.
    name: outputName(value["name"]),
    action: action(value["action"]),
    // What parse.ts redacts stays out whatever the model holds: a sensitive
    // output has no value, and an unknown one no after.
    before: sensitive ? undefined : json(value["before"], 0, cut),
    after: sensitive || unknown ? undefined : json(value["after"], 0, cut),
    sensitive,
    unknown,
  };
  if (sensitive) return out;
  const type = typeStr(value["type"]);
  const priorType = typeStr(value["priorType"]);
  if (type) out.type = type;
  if (priorType) out.priorType = priorType;
  // Cut here or, by the model's own account, before it was written: either
  // way what is left is not the value, so nothing compares or measures it.
  if (cut.hit || value["tooDeep"] === true) out.tooDeep = true;
  if (!unknown) {
    const partly = pruneUnknown(value["afterUnknown"]);
    if (partly !== undefined) out.afterUnknown = partly;
  }
  return out;
}

const KINDS: readonly JsonKind[] = ["object", "array", "string", "number", "bool", "null"];

/** A count the model states, or `undefined` for none (where `count` gives 0). */
function optCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function unchangedOutput(value: unknown): UnchangedOutput | undefined {
  if (!isBag(value) || typeof value["name"] !== "string") return undefined;
  const name = outputName(value["name"]);
  // A sensitive output keeps its name: whatever else the model says of it is dropped.
  if (value["sensitive"] === true) return { name, sensitive: true };
  const out: UnchangedOutput = { name, sensitive: false };
  const type = typeStr(value["type"]);
  if (type) out.type = type;
  const kind = value["kind"];
  if (KINDS.includes(kind as JsonKind)) {
    out.kind = kind as JsonKind;
    const n = optCount(value["count"]);
    if ((kind === "object" || kind === "array") && n !== undefined) out.count = n;
  }
  const size = optCount(value["size"]);
  if (size !== undefined) out.size = size;
  return out;
}

/**
 * Unchanged outputs, at most `MAX_UNCHANGED_OUTPUTS`, counted no lower than
 * listed. `undefined` for a model without any, as one written before they
 * were kept: its report shows changed outputs only.
 */
function unchangedOutputs(value: unknown): WorkspaceReport["unchangedOutputs"] {
  if (!isBag(value) || !Array.isArray(value["outputs"])) return undefined;
  const outputs = list(value["outputs"], MAX_UNCHANGED_OUTPUTS)
    .map(unchangedOutput)
    .filter((o): o is UnchangedOutput => o !== undefined);
  if (outputs.length === 0) return undefined;
  return { total: Math.max(count(value["total"]), outputs.length), outputs };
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
  const changes = resources(input["resources"]);
  const truncated = resourcesTruncated(input["resourcesTruncated"], input["resources"].length, changes.length);
  // Absent from models written before data reads got their own list.
  const dataReads = resources(input["dataReads"]);
  const repeatThreshold = normalizeRepeatThreshold(input["repeatThreshold"]);
  const unchanged = unchangedOutputs(input["unchangedOutputs"]);
  const modules = modulesBlock(input["modules"], changes);
  const errored = input["errored"] === true;
  const counted = consistentCounts(input["counts"], [changes, dataReads]);
  const outputs = list(input["outputs"], MAX_LIST).map(output).filter((o): o is OutputChange => o !== undefined);
  const other = otherChanges(input["other"]);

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
    errored,
    hasChanges: hasChanges(input["hasChanges"], errored, counted, outputs.length),
    counts: counted,
    ...(other ? { other } : {}),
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
    drift: driftEntries(input, changes),
    outputs,
    ...(unchanged ? { unchangedOutputs: unchanged } : {}),
    providers: list(input["providers"], MAX_LIST).map(provider).filter((p): p is ProviderInstance => p !== undefined),
    ...(reportUrl ? { reportUrl } : {}),
    meta: meta(input["meta"]),
    ...(truncated ? { resourcesTruncated: truncated } : {}),
    ...(modules ? { modules } : {}),
  };
}

/** A `modules.json` entry as a model states it; `null` for one the report action could not have written. */
function moduleEntry(value: unknown): ModuleEntry | undefined | null {
  if (value === undefined) return undefined;
  if (!isBag(value) || typeof value["source"] !== "string" || value["source"].length > MAX_STRING) return null;
  const version = value["version"];
  if (version === undefined || version === "") return { source: value["source"] };
  if (typeof version !== "string" || version.length > MAX_VERSION_CHARS) return null;
  return { source: value["source"], version };
}

/** A configuration call as a model states it; a text over `MAX_STRING` is dropped, as a fresh plan drops it. */
function moduleCall(value: unknown): ModuleCall | undefined | null {
  if (value === undefined) return undefined;
  if (!isBag(value)) return null;
  const out: ModuleCall = {};
  for (const field of ["source", "constraint"] as const) {
    const text = value[field];
    if (text === undefined || text === "") continue;
    if (typeof text !== "string") return null;
    if (text.length > MAX_STRING) out.long = true;
    else out[field] = text;
  }
  if (value["long"] === true) out.long = true;
  return out;
}

/** A count of `modules.json` entries: a whole number no larger than a file may hold, else 0. */
function entries(value: unknown): number {
  const n = count(value);
  return n <= MAX_MANIFEST_ENTRIES ? n : 0;
}

/**
 * The Modules tab's rows as a model states them, rebuilt: each row's own
 * facts read field by field, and everything derived from them (source form,
 * refs, status, version class, resources changing) worked out again by
 * modules.ts from those facts and the rebuilt resources, never taken as
 * stated. A row the report action could not have written is dropped: a key
 * that is not call names joined by dots, a `test.` key without a
 * configuration call (modules.ts `keyKind` leaves those out), a second row
 * for a key, a side of the wrong shape or over its length cap (a cut value
 * could make two different sources look the same), or no side at all. The
 * counts of entries left out are read as whole numbers up to the most a
 * `modules.json` holds, anything else as 0. Fields the model adds are not
 * read, `Dir` and links among them.
 */
function modulesBlock(value: unknown, changes: readonly ResourceChange[]): ModulesReport | undefined {
  if (!isBag(value) || !Array.isArray(value["rows"])) return undefined;
  const base = value["base"] === true;
  const seen = new Set<string>();
  const rows: RawModuleRow[] = [];
  for (const item of value["rows"].slice(0, MAX_MODULE_ROWS)) {
    if (!isBag(item)) continue;
    const key = item["key"];
    if (typeof key !== "string" || !isModuleKey(key) || seen.has(key)) continue;
    const installed = moduleEntry(item["installed"]);
    const call = moduleCall(item["call"]);
    const baseSide = base ? moduleEntry(item["base"]) : undefined;
    if (installed === null || call === null || baseSide === null || (!installed && !call && !baseSide)) continue;
    if (key.startsWith("test.") && !call) continue;
    seen.add(key);
    rows.push({ key, ...(installed ? { installed } : {}), ...(call ? { call } : {}), ...(baseSide ? { base: baseSide } : {}) });
  }
  const flags = {
    base,
    configuration: value["configuration"] === true,
    configCut: value["configCut"] === true,
    oddCalls: count(value["oddCalls"]),
    testEntries: entries(value["testEntries"]),
    oddEntries: entries(value["oddEntries"]),
  };
  // The model's own counts are believed only for a list as long as a fresh one cut at the cap.
  const cut = value["rows"].length >= MAX_MODULE_ROWS;
  const stated = {
    total: cut ? Math.max(count(value["total"]), value["rows"].length) : 0,
    baseOnly: cut ? count(value["baseOnly"]) : 0,
  };
  return finishModules(rows, flags, changes, stated);
}

/**
 * The cut of the resource list: as the model states it, or, where this
 * rebuild keeps fewer than the model lists (`MAX_RESOURCES`), what it kept
 * of the larger of the stated total and the list's length, so the report
 * says it was cut.
 */
function resourcesTruncated(value: unknown, incoming: number, kept: number): { shown: number; total: number } | undefined {
  const stated = isBag(value) ? { shown: count(value["shown"]), total: count(value["total"]) } : undefined;
  if (incoming <= MAX_RESOURCES) return stated;
  return { shown: kept, total: Math.max(stated?.total ?? 0, incoming) };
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

/** The one placeholder of a `workspace-url` template. */
export const SLUG_PLACEHOLDER = "{slug}";

/** Slugs no template holds by itself, to see where a slug ends up. */
const SLUG_PROBES = ["tfdv-probe-a", "tfdv-probe-b0"] as const;

/**
 * A `workspace-url` template as the workflow gave it, or `undefined` when it
 * cannot be used: not an http(s) URL, holding credentials, without `{slug}`,
 * with any other `{...}`, with `{slug}` where it would choose the host, or
 * without it in the path or query of the URL a browser asks for: a `..` can
 * take it out again, and a fragment never reaches the server, so every
 * workspace would get the same page. The template comes from the workflow
 * file, so it is trusted; the slug put into it comes from a model, so it may
 * only ever land after the host of a URL the workflow chose.
 */
export function workspaceUrlTemplate(template: string): string | undefined {
  const value = template.trim();
  if (!value.includes(SLUG_PLACEHOLDER)) return undefined;
  if (/[{}]/.test(value.split(SLUG_PLACEHOLDER).join(""))) return undefined;
  // Parsed as a browser would, `.` and `..` segments resolved.
  const urls = SLUG_PROBES.map((probe) => {
    const url = safeHttpUrl(value.split(SLUG_PLACEHOLDER).join(probe));
    return url === undefined ? undefined : new URL(url);
  });
  const [first, second] = urls;
  if (!first || !second || first.origin !== second.origin) return undefined;
  const asked = [first, second].map((url) => url.pathname + url.search);
  if (asked[0] === asked[1] || !SLUG_PROBES.every((probe, i) => asked[i]!.includes(probe))) return undefined;
  return value;
}

/**
 * Link each workspace to its own page, from the `workspace-url` template:
 * `{slug}` becomes the workspace's slug, URL-encoded on top of being
 * sanitised. Returns `false`, changing nothing, for a template that cannot be
 * used (`workspaceUrlTemplate`). Like `assignReportUrls`, the link never
 * comes from the model.
 */
export function assignWorkspaceUrls(workspaces: WorkspaceReport[], template: string): boolean {
  const trusted = workspaceUrlTemplate(template);
  if (trusted === undefined) return false;
  for (const ws of workspaces) {
    const url = safeHttpUrl(trusted.split(SLUG_PLACEHOLDER).join(encodeURIComponent(ws.slug)));
    if (url) ws.reportUrl = url;
    else delete ws.reportUrl;
  }
  return true;
}
