import { diffAttributes, shadowContainsTrue } from "./attrdiff";
import { compareText } from "./collate";
import { driftOutcomes } from "./drift";
import { buildModules, type ModulesInput } from "./modules";
import { extractProviders } from "./providers";
import { DEFAULT_REPEAT_THRESHOLD, findRepeatedChanges, normalizeRepeatThreshold } from "./repeated";
import { jsonBytes, jsonCount, jsonKind, nestsTooDeep, outputName, pruneUnknown, typeText } from "./outputs";
import {
  MAX_TYPE_CHARS,
  MAX_UNCHANGED_OUTPUTS,
  SCHEMA_VERSION,
  emptyCounts,
  totalChanges,
  type ChangeAction,
  type Counts,
  type JsonValue,
  type OtherChanges,
  type OutputChange,
  type ReportMeta,
  type ResourceChange,
  type UnchangedOutput,
  type WorkspaceReport,
} from "./types";
import { isPlainObject, slugify } from "./util";

/** Shape of the subset of `terraform show -json` that we consume. */
interface RawChange {
  actions?: string[];
  before?: JsonValue;
  after?: JsonValue;
  after_unknown?: JsonValue;
  before_sensitive?: JsonValue;
  after_sensitive?: JsonValue;
  replace_paths?: (string | number)[][];
  /** Without an `id` when the import is by identity, or the id is not known yet. */
  importing?: { id?: string };
}

interface RawResourceChange {
  address?: string;
  module_address?: string;
  previous_address?: string;
  mode?: string;
  type?: string;
  name?: string;
  index?: string | number;
  provider_name?: string;
  deposed?: string;
  action_reason?: string;
  change?: RawChange;
}

/** An output in a values representation (`planned_values`, `prior_state.values`). */
interface RawOutputValue {
  sensitive?: boolean;
  value?: JsonValue;
  /** Terraform 1.2 and later, for a value known in full: its type as JSON. */
  type?: unknown;
}

interface RawPlan {
  format_version?: string;
  terraform_version?: string;
  timestamp?: string;
  errored?: boolean;
  /** Terraform 1.8 and later: whether applying the plan would do anything. OpenTofu writes none. */
  applyable?: boolean;
  /** Left out, not empty, when the plan has no resource: only outputs, or `-refresh-only`. */
  resource_changes?: RawResourceChange[];
  resource_drift?: RawResourceChange[];
  output_changes?: Record<string, RawChange>;
  action_invocations?: unknown[];
  planned_values?: { outputs?: unknown };
  prior_state?: { values?: { outputs?: unknown } };
  configuration?: unknown;
  values?: unknown;
}

export interface ParseOptions {
  label: string;
  slug?: string;
  directory?: string;
  workspace?: string;
  meta?: ReportMeta;
  /** Cap on rendered attribute rows per resource. */
  maxAttrsPerResource?: number;
  /** Cap on resources kept in the report. */
  maxResources?: number;
  /**
   * Also list `data` source reads in markdown output (PR comment, job summary,
   * check run). They are always kept in `dataReads` for the HTML report.
   */
  includeDataSources?: boolean;
  /** Include refresh-detected drift. */
  includeDrift?: boolean;
  /**
   * Resources an attribute change has to repeat on to be listed as a repeated
   * change: a whole number from 2, or 0 to turn detection off. Anything else
   * falls back to the default, 5.
   */
  repeatThreshold?: number;
  /**
   * A `modules.json` and optionally a base branch's, read by the caller
   * (modules-file.ts). Without one the report has no `modules` and no
   * Modules tab; the plan's configuration alone never adds one.
   */
  modules?: ModulesInput;
  /**
   * Keep the values terraform marked sensitive, for an HTML report that shows
   * them (`show-sensitive`, `--show-sensitive`). Rows and outputs keep their
   * sensitive marks and gain `unmasked`, and so does the report. Only ever
   * rendered by `renderHtml`: the model file, the comment, the job summary
   * and the check run come from a parse without it.
   */
  showSensitive?: boolean;
  now?: () => Date;
}

/** Leaves `name` as "Error": the report action logs the stack, which starts with it. */
export class PlanParseError extends Error {}

export function classifyActions(actions: readonly string[] | undefined): {
  action: ChangeAction;
  createBeforeDestroy: boolean;
} {
  const list = actions ?? [];
  if (list.length === 0 || (list.length === 1 && list[0] === "no-op")) {
    return { action: "no-op", createBeforeDestroy: false };
  }
  if (list.length === 1) {
    const only = list[0];
    if (
      only === "create" ||
      only === "read" ||
      only === "update" ||
      only === "delete" ||
      only === "forget"
    ) {
      return { action: only, createBeforeDestroy: false };
    }
  }
  const hasCreate = list.includes("create");
  const hasDelete = list.includes("delete");
  if (hasCreate && hasDelete) {
    // Terraform orders the pair to express the strategy: ["create","delete"]
    // is a create_before_destroy replacement.
    return { action: "replace", createBeforeDestroy: list[0] === "create" };
  }
  if (hasDelete) return { action: "delete", createBeforeDestroy: false };
  if (hasCreate) return { action: "create", createBeforeDestroy: false };
  if (list.includes("forget")) return { action: "forget", createBeforeDestroy: false };
  return { action: "update", createBeforeDestroy: false };
}

/** `registry.terraform.io/hashicorp/aws` -> `aws` */
export function shortProvider(providerName: string | undefined): string {
  if (!providerName) return "";
  const parts = providerName.split("/");
  return parts[parts.length - 1] ?? "";
}

function toResourceChange(
  raw: RawResourceChange,
  maxAttrs: number,
  showSensitive: boolean,
): ResourceChange {
  const change = raw.change ?? {};
  const { action, createBeforeDestroy } = classifyActions(change.actions);

  const { attrs, unchangedCount, unchangedPaths, truncated } = diffAttributes(
    change.before,
    change.after,
    change.after_unknown,
    change.before_sensitive,
    change.after_sensitive,
    { replacePaths: change.replace_paths ?? [], maxAttrs, ...(showSensitive ? { showSensitive } : {}) },
  );

  const moduleAddress = raw.module_address ?? "";
  const resource: ResourceChange = {
    address: raw.address ?? "(unknown)",
    module: moduleAddress,
    type: raw.type ?? "",
    name: raw.name ?? "",
    mode: raw.mode === "data" ? "data" : "managed",
    provider: shortProvider(raw.provider_name),
    action,
    createBeforeDestroy,
    attrs,
    unchangedCount,
    unchangedPaths,
    attrsTruncated: truncated,
    forcesReplacementPaths: attrs.filter((a) => a.forcesReplacement).map((a) => a.path),
  };

  if (raw.index !== undefined) resource.index = raw.index;
  if (raw.action_reason) resource.actionReason = raw.action_reason;
  if (raw.previous_address && raw.previous_address !== raw.address) {
    resource.previousAddress = raw.previous_address;
  }
  if (change.importing?.id) resource.importId = change.importing.id;
  if (raw.deposed) resource.deposed = raw.deposed;

  return resource;
}

/** One root output of a values representation, or `undefined`. Own keys only: names are plan text. */
function outputValue(outputs: unknown, name: string): RawOutputValue | undefined {
  if (!isPlainObject(outputs) || !Object.hasOwn(outputs, name)) return undefined;
  const value = outputs[name];
  return isPlainObject(value) ? (value as RawOutputValue) : undefined;
}

/** Where the plan states a type for an output: what it looked like before and will look like after. */
interface OutputValues {
  planned: RawOutputValue | undefined;
  prior: RawOutputValue | undefined;
}

function toOutputChange(name: string, raw: RawChange, values: OutputValues, showSensitive: boolean): OutputChange {
  const { action } = classifyActions(raw.actions);
  // An output can be an object or a list with only one sensitive member, in
  // which case terraform marks the leaf rather than the whole value. The output
  // is rendered as a single row, so any mark anywhere redacts all of it, and
  // so does a mark in `planned_values` or `prior_state` alone.
  const sensitive =
    shadowContainsTrue(raw.before_sensitive) ||
    shadowContainsTrue(raw.after_sensitive) ||
    values.planned?.sensitive === true ||
    values.prior?.sensitive === true;
  const masked = sensitive && !showSensitive;
  const unknown = raw.after_unknown === true;
  const output: OutputChange = {
    name: outputName(name),
    action,
    before: masked ? undefined : raw.before,
    after: masked || unknown ? undefined : raw.after,
    sensitive,
    unknown,
  };
  if (masked) return output;
  // Kept like any other output's, depth and type included, so the report
  // draws it the same way; only the HTML report ever sees it.
  if (sensitive) output.unmasked = true;
  // A type names an object's attributes, so it goes with the value: not for
  // anything sensitive, which returned above unless it is shown.
  const type = typeText(values.planned?.type, MAX_TYPE_CHARS);
  const priorType = typeText(values.prior?.type, MAX_TYPE_CHARS);
  if (type) output.type = type;
  if (priorType) output.priorType = priorType;
  // The value stays whole here, for the markdown; a model keeps it only so
  // deep (validate.ts), so the report neither measures nor compares it.
  if (nestsTooDeep(output.before) || nestsTooDeep(output.after)) output.tooDeep = true;
  if (!unknown) {
    const partly = pruneUnknown(raw.after_unknown);
    if (partly !== undefined) output.afterUnknown = partly;
  }
  return output;
}

/** An output the plan leaves alone: its name, and unless it is sensitive, what it is and its size. */
function toUnchangedOutput(name: string, raw: RawChange, values: OutputValues, showSensitive: boolean): UnchangedOutput {
  const sensitive =
    shadowContainsTrue(raw.before_sensitive) ||
    shadowContainsTrue(raw.after_sensitive) ||
    values.planned?.sensitive === true ||
    values.prior?.sensitive === true;
  if (sensitive && !showSensitive) return { name: outputName(name), sensitive: true };
  const output: UnchangedOutput = { name: outputName(name), sensitive };
  if (sensitive) output.unmasked = true;
  const type = typeText(values.planned?.type, MAX_TYPE_CHARS) ?? typeText(values.prior?.type, MAX_TYPE_CHARS);
  if (type) output.type = type;
  // Nothing to measure in a value that is not known yet, wholly or in part.
  if (raw.after_unknown === true || shadowContainsTrue(raw.after_unknown)) return output;
  const value = raw.after !== undefined ? raw.after : raw.before;
  if (value === undefined) return output;
  output.kind = jsonKind(value);
  const count = jsonCount(value);
  if (count !== undefined) output.count = count;
  output.size = jsonBytes(value);
  return output;
}

/** Priority used to sort the most consequential changes to the top. */
const ACTION_WEIGHT: Record<ChangeAction, number> = {
  delete: 0,
  replace: 1,
  forget: 2,
  update: 3,
  create: 4,
  read: 5,
  "no-op": 6,
};

/** What the plan does that no action of a resource or an output says. */
function otherChanges(plan: RawPlan): OtherChanges {
  const unchanged = (plan.resource_changes ?? []).filter((raw) => classifyActions(raw.change?.actions).action === "no-op");
  const imports = unchanged.filter((raw) => isPlainObject(raw.change?.importing)).length;
  const moves = unchanged.filter((raw) => raw.previous_address && raw.previous_address !== raw.address).length;
  const invocations = Array.isArray(plan.action_invocations) ? plan.action_invocations.length : 0;
  // Drift is something to record only in a `-refresh-only` plan, which has no
  // `resource_changes`. An ordinary plan has none either when it covers no
  // managed resource any more. Applying that one drops the deleted resources from
  // the state too, but terraform exits 0 for it; 1.8 and later says so with
  // `applyable: false`, and for an older one and OpenTofu the two are the same.
  const records = plan.resource_changes === undefined && plan.errored !== true && plan.applyable !== false;
  const refreshed =
    records && Array.isArray(plan.resource_drift)
      ? plan.resource_drift.filter((raw) => classifyActions(raw.change?.actions).action !== "no-op").length
      : 0;
  return {
    ...(imports > 0 ? { imports } : {}),
    ...(moves > 0 ? { moves } : {}),
    ...(invocations > 0 ? { invocations } : {}),
    ...(refreshed > 0 ? { refreshed } : {}),
  };
}

/**
 * Whether `terraform plan -detailed-exitcode` exits 2 for this plan, checked
 * against real ones in `fixtures/exit-codes.json`; docs/configuration.md has
 * the limits. Terraform 1.8 and later
 * decides the exit code by what the plan states as `applyable`; for an older
 * one and for OpenTofu, by what the plan holds. An errored plan exits 1.
 */
function planHasChanges(plan: RawPlan, counts: Counts, outputs: number, other: OtherChanges): boolean {
  if (plan.errored === true) return false;
  if (typeof plan.applyable === "boolean") return plan.applyable;
  return totalChanges(counts) + counts.read + outputs > 0 || Object.keys(other).length > 0;
}

function byWeightThenAddress(a: ResourceChange, b: ResourceChange): number {
  const weight = ACTION_WEIGHT[a.action] - ACTION_WEIGHT[b.action];
  if (weight !== 0) return weight;
  return compareText(a.address, b.address);
}

export function parsePlan(input: unknown, options: ParseOptions): WorkspaceReport {
  if (!isPlainObject(input)) {
    throw new PlanParseError("Plan JSON root is not an object.");
  }
  const plan = input as RawPlan;

  // Every plan has `planned_values`, and a state none.
  const noResources = plan.resource_changes === undefined && isPlainObject(plan.planned_values);
  if (!Array.isArray(plan.resource_changes) && !noResources) {
    if (plan.values !== undefined) {
      throw new PlanParseError(
        "This file looks like terraform state, not a plan. " +
          "Run `terraform show -json <planfile>` against a saved plan " +
          "(`terraform plan -out=tfplan`), not `terraform show -json` with no argument.",
      );
    }
    throw new PlanParseError(
      "Plan JSON has no `resource_changes` array. Expected the output of " +
        "`terraform show -json <planfile>`.",
    );
  }

  const resourceChanges = plan.resource_changes ?? [];
  const maxAttrs = options.maxAttrsPerResource ?? 500;
  const maxResources = options.maxResources ?? 2000;
  const includeDataSources = options.includeDataSources ?? false;
  const repeatThreshold = normalizeRepeatThreshold(options.repeatThreshold ?? DEFAULT_REPEAT_THRESHOLD);
  const showSensitive = options.showSensitive === true;

  const counts: Counts = emptyCounts();
  const all: ResourceChange[] = [];
  const reads: ResourceChange[] = [];

  for (const raw of resourceChanges) {
    const resource = toResourceChange(raw, maxAttrs, showSensitive);
    counts[resource.action] += 1;
    if (resource.action === "no-op") continue;
    // Reading a data source changes nothing, so it never sits among the
    // changes; the HTML report lists reads in a tab of their own.
    if (resource.mode === "data" || resource.action === "read") reads.push(resource);
    else all.push(resource);
  }

  all.sort(byWeightThenAddress);
  reads.sort(byWeightThenAddress);

  const resources = all.slice(0, maxResources);
  const dataReads = reads.slice(0, maxResources);

  const drift: ResourceChange[] = [];
  if ((options.includeDrift ?? true) && Array.isArray(plan.resource_drift)) {
    for (const raw of plan.resource_drift) {
      const resource = toResourceChange(raw, maxAttrs, showSensitive);
      if (resource.action === "no-op") continue;
      drift.push(resource);
    }
    // Decided on the planned changes kept, as validate.ts decides them again
    // from a model, so a report and its model read back say the same. The
    // whole plan is here, so an address missing from what is kept is told
    // apart: no planned change at all, or one past the `maxResources` cut.
    const cut = new Set(all.slice(resources.length).map((res) => res.address));
    const outcomes = driftOutcomes(drift, resources, (entry) => (cut.has(entry.address) ? "cut" : "unplanned"));
    drift.forEach((entry, i) => (entry.outcome = outcomes[i]!));
  }

  const outputs: OutputChange[] = [];
  const unchangedOutputs: UnchangedOutput[] = [];
  if (isPlainObject(plan.output_changes)) {
    const planned = isPlainObject(plan.planned_values) ? plan.planned_values.outputs : undefined;
    const prior = isPlainObject(plan.prior_state) && isPlainObject(plan.prior_state.values) ? plan.prior_state.values.outputs : undefined;
    for (const [name, raw] of Object.entries(plan.output_changes)) {
      const change = (isPlainObject(raw) ? raw : {}) as RawChange;
      const values = { planned: outputValue(planned, name), prior: outputValue(prior, name) };
      if (classifyActions(change.actions).action === "no-op") {
        unchangedOutputs.push(toUnchangedOutput(name, change, values, showSensitive));
        continue;
      }
      outputs.push(toOutputChange(name, change, values, showSensitive));
    }
    outputs.sort((a, b) => compareText(a.name, b.name));
    unchangedOutputs.sort((a, b) => compareText(a.name, b.name));
  }

  const other = otherChanges(plan);
  const now = (options.now ?? (() => new Date()))();

  const report: WorkspaceReport = {
    schema: SCHEMA_VERSION,
    label: options.label,
    slug: options.slug ?? slugify(options.label),
    terraformVersion: plan.terraform_version ?? "unknown",
    formatVersion: plan.format_version ?? "unknown",
    generatedAt: now.toISOString(),
    errored: plan.errored === true,
    hasChanges: planHasChanges(plan, counts, outputs.length, other),
    counts,
    ...(Object.keys(other).length > 0 ? { other } : {}),
    resources,
    dataReads,
    // Over the resources kept, as validate.ts recomputes them from a model,
    // so a report and its model read back render the same patterns. A value
    // deep enough for validate.ts to cut joins none on either side (`stableJson`).
    repeated: findRepeatedChanges(resources, repeatThreshold),
    repeatThreshold,
    drift,
    outputs,
    providers: extractProviders(plan.configuration, resourceChanges),
    meta: options.meta ?? {},
  };

  if (unchangedOutputs.length > 0) {
    report.unchangedOutputs = { total: unchangedOutputs.length, outputs: unchangedOutputs.slice(0, MAX_UNCHANGED_OUTPUTS) };
  }
  if (includeDataSources) report.dataReadsInMarkdown = true;
  if (options.directory) report.directory = options.directory;
  if (options.workspace) report.workspace = options.workspace;
  if (showSensitive) report.unmasked = true;
  if (plan.timestamp) report.planTimestamp = plan.timestamp;
  if (all.length > resources.length) {
    report.resourcesTruncated = { shown: resources.length, total: all.length };
  }
  // Counted over the resources kept, as validate.ts counts them again from a model.
  if (options.modules) report.modules = buildModules(plan.configuration, options.modules, resources);

  return report;
}
