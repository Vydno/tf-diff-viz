/**
 * Domain model for tf-diff-viz.
 *
 * A `WorkspaceReport` is the normalised, provider-agnostic representation of a
 * single `terraform show -json` plan. It is written to disk as
 * `tf-diff-viz.json` by the report action and re-read by the aggregate action,
 * so it is a stable serialisation contract: bump `SCHEMA_VERSION` on any
 * breaking change.
 */

export const SCHEMA_VERSION = 2;

/** Unchanged attribute names a resource keeps; `unchangedCount` counts them all. */
export const MAX_UNCHANGED_PATHS = 50;

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Normalised terraform action for a single resource. */
export type ChangeAction =
  | "no-op"
  | "create"
  | "read"
  | "update"
  | "delete"
  | "replace"
  | "forget";

/** The action kinds we surface in counters, in display order. */
export const COUNTED_ACTIONS = [
  "create",
  "update",
  "replace",
  "delete",
  "forget",
  "read",
] as const;

export type CountedAction = (typeof COUNTED_ACTIONS)[number];

export type Counts = Record<CountedAction, number> & { "no-op": number };

/** How a single leaf attribute changed. */
export type AttrKind = "add" | "remove" | "update";

export interface AttrChange {
  /** Human readable path, e.g. `root_block_device[0].encrypted` or `tags["Name"]`. */
  path: string;
  /** Raw path segments, kept for programmatic filtering. */
  segments: (string | number)[];
  kind: AttrKind;
  /** `undefined` means "absent", which is distinct from an explicit `null`. */
  before: JsonValue | undefined;
  after: JsonValue | undefined;
  /** Value was redacted because terraform marked it sensitive. */
  beforeSensitive: boolean;
  afterSensitive: boolean;
  /** After value is `(known after apply)`. */
  unknown: boolean;
  /**
   * The row shows a container of which some part is `(known after apply)`.
   * Absent means false. Such a row never joins a repeated change.
   */
  partlyUnknown?: boolean;
  /** This attribute is listed in `change.replace_paths`. */
  forcesReplacement: boolean;
}

export interface ResourceChange {
  address: string;
  /** Module address without the resource part, `""` for the root module. */
  module: string;
  type: string;
  name: string;
  index?: string | number;
  mode: "managed" | "data";
  /** Short provider name, e.g. `aws` rather than `registry.terraform.io/hashicorp/aws`. */
  provider: string;
  action: ChangeAction;
  /** Raw `action_reason` from terraform, e.g. `replace_because_cannot_update`. */
  actionReason?: string;
  /** Replace ordering: terraform emits `["create","delete"]` for create_before_destroy. */
  createBeforeDestroy: boolean;
  /** Set when the plan imports this resource (`terraform plan -generate-config-out`). */
  importId?: string;
  /** Set when the resource was moved via a `moved` block. */
  previousAddress?: string;
  deposed?: string;
  attrs: AttrChange[];
  /** Number of top level attributes that did not change (terraform hides these too). */
  unchangedCount: number;
  /**
   * Names of those attributes, as keys of the plan's `before`/`after`, sorted
   * and at most `MAX_UNCHANGED_PATHS` of them; never their values. Absent in
   * models written before names were kept, which show only the count.
   */
  unchangedPaths?: string[];
  /** Rendered paths that force replacement, for the resource header. */
  forcesReplacementPaths: string[];
  /** True when `attrs` was capped by `maxAttrsPerResource`. */
  attrsTruncated: boolean;
}

/** One configuration value on a provider block. */
export interface ProviderSetting {
  name: string;
  /** Literal value from the configuration; absent when computed or redacted. */
  value?: JsonValue;
  /** The value is an expression, a reference or a nested block, not a literal. */
  computed: boolean;
  /** Withheld because the key name looks like a credential. */
  redacted: boolean;
  /** What the expression depends on, e.g. `var.region`. */
  references?: string[];
}

/**
 * A single configured provider: one entry per `provider` block, so the default
 * and each alias are listed separately.
 */
export interface ProviderInstance {
  /** Opaque key from `configuration.provider_config`. */
  key: string;
  /** Short name, e.g. `aws`. */
  name: string;
  /** `aws` or `aws.us` — what you would write in `provider = ` . */
  label: string;
  alias?: string;
  /** Registry address, e.g. `registry.terraform.io/hashicorp/aws`. */
  fullName: string;
  versionConstraint?: string;
  /** Module that declares this provider, `""` for the root. */
  module: string;
  settings: ProviderSetting[];
  /** Resources in the plan using this provider, including unchanged ones. */
  resourceCount: number;
  /** Of those, how many actually change. */
  changeCount: number;
  /** Reconstructed from resources because the plan had no configuration block. */
  inferred: boolean;
}

/**
 * One attribute changed the same way on many resources: same path, same kind,
 * same value before and after. Built by `findRepeatedChanges` from the
 * resources a report lists, never read from a model.
 */
export interface RepeatedChange {
  path: string;
  kind: AttrKind;
  /** `undefined` means "absent", as on `AttrChange`. Never a sensitive or unknown value. */
  before: JsonValue | undefined;
  after: JsonValue | undefined;
  /** Resources sharing the change, in plan order; at most `MAX_PATTERN_ADDRESSES`. */
  addresses: string[];
  /** Their modules, sorted, `""` for the root; at most `MAX_PATTERN_MODULES`. */
  modules: string[];
  /** How many resources share the change; `addresses` may list fewer. */
  resourceCount: number;
  /** How many modules they sit in; `modules` may list fewer. */
  moduleCount: number;
}

export interface OutputChange {
  name: string;
  action: ChangeAction;
  before: JsonValue | undefined;
  after: JsonValue | undefined;
  sensitive: boolean;
  unknown: boolean;
}

/** Provenance of the run, used for report headers and comment links. */
export interface ReportMeta {
  repo?: string;
  sha?: string;
  ref?: string;
  prNumber?: number;
  runId?: string;
  runUrl?: string;
  actor?: string;
}

export interface WorkspaceReport {
  schema: number;
  /** Display name, e.g. `dev / eu-west-1`. */
  label: string;
  /** Filename and anchor safe identifier derived from `label`. */
  slug: string;
  /** Terraform root directory this plan came from. */
  directory?: string;
  /** `terraform workspace` name, when one is in use. */
  workspace?: string;
  terraformVersion: string;
  formatVersion: string;
  /** `timestamp` from the plan file (when terraform recorded it). */
  planTimestamp?: string;
  generatedAt: string;
  /** True when terraform reported `errored: true` in the plan. */
  errored: boolean;
  counts: Counts;
  /** Planned changes to managed resources. Never holds data source reads. */
  resources: ResourceChange[];
  /**
   * Data source reads: resources with `mode: "data"` or action `read`. Kept
   * apart from `resources` so they never crowd the list of real changes; the
   * HTML report shows them in their own tab.
   */
  dataReads: ResourceChange[];
  /**
   * The plan was parsed with `includeDataSources`, so markdown output (PR
   * comment, job summary, check run) lists `dataReads` after the changes.
   */
  dataReadsInMarkdown?: boolean;
  /**
   * Attribute changes shared by at least `repeatThreshold` of `resources`,
   * most shared first. Empty in models written before repeated changes were
   * detected.
   */
  repeated: RepeatedChange[];
  /** Resources a change has to repeat on to be listed in `repeated`; 0 turns detection off. */
  repeatThreshold: number;
  /** Out-of-band changes terraform detected during refresh. */
  drift: ResourceChange[];
  outputs: OutputChange[];
  /** Providers this root actually uses, read from the plan configuration. */
  providers: ProviderInstance[];
  /** Absolute URL of the published HTML report, when one was published. */
  reportUrl?: string;
  meta: ReportMeta;
  /** Set when the resource list itself was capped. */
  resourcesTruncated?: { shown: number; total: number };
}

export interface AggregateReport {
  schema: number;
  generatedAt: string;
  workspaces: WorkspaceReport[];
  counts: Counts;
  meta: ReportMeta;
}

export function emptyCounts(): Counts {
  return {
    create: 0,
    update: 0,
    replace: 0,
    delete: 0,
    forget: 0,
    read: 0,
    "no-op": 0,
  };
}

export function addCounts(a: Counts, b: Counts): Counts {
  const out = emptyCounts();
  for (const key of Object.keys(out) as (keyof Counts)[]) {
    out[key] = a[key] + b[key];
  }
  return out;
}

/** Total number of changes a human cares about (excludes no-op and read). */
export function totalChanges(counts: Counts): number {
  return counts.create + counts.update + counts.replace + counts.delete + counts.forget;
}

/** Changes that destroy real infrastructure. */
export function destructiveChanges(counts: Counts): number {
  return counts.delete + counts.replace;
}
