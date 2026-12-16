import { diffAttributes, shadowContainsTrue } from "./attrdiff";
import { extractProviders } from "./providers";
import { DEFAULT_REPEAT_THRESHOLD, findRepeatedChanges, normalizeRepeatThreshold } from "./repeated";
import {
  SCHEMA_VERSION,
  emptyCounts,
  type ChangeAction,
  type Counts,
  type JsonValue,
  type OutputChange,
  type ReportMeta,
  type ResourceChange,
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

interface RawPlan {
  format_version?: string;
  terraform_version?: string;
  timestamp?: string;
  errored?: boolean;
  resource_changes?: RawResourceChange[];
  resource_drift?: RawResourceChange[];
  output_changes?: Record<string, RawChange>;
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
  now?: () => Date;
}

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
): ResourceChange {
  const change = raw.change ?? {};
  const { action, createBeforeDestroy } = classifyActions(change.actions);

  const { attrs, unchangedCount, unchangedPaths, truncated } = diffAttributes(
    change.before,
    change.after,
    change.after_unknown,
    change.before_sensitive,
    change.after_sensitive,
    { replacePaths: change.replace_paths ?? [], maxAttrs },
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

function toOutputChange(name: string, raw: RawChange): OutputChange {
  const { action } = classifyActions(raw.actions);
  // An output can be an object or a list with only one sensitive member, in
  // which case terraform marks the leaf rather than the whole value. The output
  // is rendered as a single row, so any mark anywhere redacts all of it.
  const sensitive =
    shadowContainsTrue(raw.before_sensitive) || shadowContainsTrue(raw.after_sensitive);
  const unknown = raw.after_unknown === true;
  return {
    name,
    action,
    before: sensitive ? undefined : raw.before,
    after: sensitive || unknown ? undefined : raw.after,
    sensitive,
    unknown,
  };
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

function byWeightThenAddress(a: ResourceChange, b: ResourceChange): number {
  const weight = ACTION_WEIGHT[a.action] - ACTION_WEIGHT[b.action];
  if (weight !== 0) return weight;
  return a.address.localeCompare(b.address);
}

export function parsePlan(input: unknown, options: ParseOptions): WorkspaceReport {
  if (!isPlainObject(input)) {
    throw new PlanParseError("Plan JSON root is not an object.");
  }
  const plan = input as RawPlan;

  if (!Array.isArray(plan.resource_changes)) {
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

  const maxAttrs = options.maxAttrsPerResource ?? 500;
  const maxResources = options.maxResources ?? 2000;
  const includeDataSources = options.includeDataSources ?? false;
  const repeatThreshold = normalizeRepeatThreshold(options.repeatThreshold ?? DEFAULT_REPEAT_THRESHOLD);

  const counts: Counts = emptyCounts();
  const all: ResourceChange[] = [];
  const reads: ResourceChange[] = [];

  for (const raw of plan.resource_changes) {
    const resource = toResourceChange(raw, maxAttrs);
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
      const resource = toResourceChange(raw, maxAttrs);
      if (resource.action === "no-op") continue;
      drift.push(resource);
    }
  }

  const outputs: OutputChange[] = [];
  if (isPlainObject(plan.output_changes)) {
    for (const [name, raw] of Object.entries(plan.output_changes)) {
      const output = toOutputChange(name, raw as RawChange);
      if (output.action === "no-op") continue;
      outputs.push(output);
    }
    outputs.sort((a, b) => a.name.localeCompare(b.name));
  }

  const now = (options.now ?? (() => new Date()))();

  const report: WorkspaceReport = {
    schema: SCHEMA_VERSION,
    label: options.label,
    slug: options.slug ?? slugify(options.label),
    terraformVersion: plan.terraform_version ?? "unknown",
    formatVersion: plan.format_version ?? "unknown",
    generatedAt: now.toISOString(),
    errored: plan.errored === true,
    counts,
    resources,
    dataReads,
    // Over the resources kept, as validate.ts recomputes them from a model,
    // so a report and its model read back render the same patterns. A value
    // deep enough for validate.ts to cut joins none on either side (`stableJson`).
    repeated: findRepeatedChanges(resources, repeatThreshold),
    repeatThreshold,
    drift,
    outputs,
    providers: extractProviders(plan.configuration, plan.resource_changes),
    meta: options.meta ?? {},
  };

  if (includeDataSources) report.dataReadsInMarkdown = true;
  if (options.directory) report.directory = options.directory;
  if (options.workspace) report.workspace = options.workspace;
  if (plan.timestamp) report.planTimestamp = plan.timestamp;
  if (all.length > resources.length) {
    report.resourcesTruncated = { shown: resources.length, total: all.length };
  }

  return report;
}
