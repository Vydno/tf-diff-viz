/**
 * The Modules tab's facts: the modules `terraform init` recorded in
 * `.terraform/modules/modules.json`, joined with the module calls of the
 * plan's configuration and, when one is given, a base branch's
 * `modules.json`.
 *
 * Everything here is read from those files, or derived from them by a rule
 * written down next to it (and in docs/cli.md): nothing is looked up,
 * fetched or inferred. A `modules.json` comes from the pull request's own
 * workspace, so it is untrusted input: parsed as JSON only, checked field by
 * field, bounded, and the runner paths in its `Dir` fields never read.
 */
import {
  MAX_STRING,
  MODULE_TALLY_ACTIONS,
  type ModuleCall,
  type ModuleEntry,
  type ModuleRow,
  type ModuleStatus,
  type ModuleTally,
  type ModulesReport,
  type ResourceChange,
  type SourceForm,
  type VersionBump,
} from "./types";
import { safeHttpUrl } from "./util";

/** Largest `modules.json` read, in bytes: terraform writes about 150 per module. */
export const MODULES_FILE_BYTES = 4 * 1024 * 1024;
/** Entries a `modules.json` may hold. */
export const MAX_MANIFEST_ENTRIES = 100_000;
/** Rows a report keeps, in module path order; the rest are only counted. */
export const MAX_MODULE_ROWS = 2_000;
/** Levels of nested module calls read from the plan's configuration. */
export const MAX_CALL_DEPTH = 32;
/** Module calls read from the plan's configuration. */
export const MAX_CALLS = 100_000;
/** Longest module key; one call name per level, joined by dots. */
export const MAX_KEY_CHARS = 1_024;
/** Longest `Version` read; a strict semver version needs far fewer. */
export const MAX_VERSION_CHARS = 256;

type Bag = Record<string, unknown>;

function isBag(value: unknown): value is Bag {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * A terraform name: a letter or underscore, then letters, digits,
 * underscores and dashes (Unicode letters and digits, as HCL allows). Never a
 * dot, so a key splits back into its names.
 */
const NAME = /^[\p{ID_Start}_][\p{ID_Continue}-]*$/u;

/** A key as terraform writes it in `modules.json` for a module call: call names joined by dots, root left out. */
export function isModuleKey(key: string): boolean {
  return key !== "" && key.length <= MAX_KEY_CHARS && key.split(".").every((name) => NAME.test(name));
}

/**
 * Where a `modules.json` key belongs, by fact rather than by its look:
 * - module: the plan's configuration has a module call at that path (`calls`,
 *   keys joined the same way); else a key of call names joined by dots that
 *   does not start with `test.`;
 * - test: any other key starting with `test.`. `terraform init` also writes
 *   an entry for the module of each `run { module { … } }` block of a test
 *   file, keyed `test.<test directory, slashes as dots>.<file name>.<run
 *   name>` (`test.tests.01_basic.setup`): not a module call path, and not
 *   always call names. A root module call may be named `test` too, which is
 *   why a call at the key's path comes first; without the plan's
 *   configuration, `calls` is empty and every `test.` key is left out;
 * - odd: any other key that is not call names joined by dots.
 * Only module keys become rows; the others are counted.
 */
export function keyKind(key: string, calls: ReadonlyMap<string, ModuleCall>): "module" | "test" | "odd" {
  if (calls.has(key)) return "module";
  if (key.startsWith("test.")) return "test";
  return isModuleKey(key) ? "module" : "odd";
}

/** `eks.kms` -> `module.eks.module.kms`. */
export function moduleAddress(key: string): string {
  return key
    .split(".")
    .map((name) => `module.${name}`)
    .join(".");
}

/* ------------------------------------------------------------------ *
 * modules.json
 * ------------------------------------------------------------------ */

export class ModulesFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModulesFileError";
  }
}

/**
 * A `modules.json`'s entries by key, the root module's (`Key: ""`) left out.
 * Every other key is kept as written, call names or not: which are modules
 * is decided against the plan's configuration (`keyKind`).
 */
export type Manifest = Map<string, ModuleEntry>;

const quoted = (text: string) => JSON.stringify(text.length > 80 ? `${text.slice(0, 80)}…` : text);

/**
 * Read a `modules.json` as `terraform init` writes it:
 * `{"Modules": [{"Key": "eks.kms", "Source": "…", "Version": "…", "Dir": "…"}]}`.
 * `name` names the file in errors. Anything else is refused, with what is
 * wrong: not JSON, no `Modules` array, an entry that is not an object, a
 * `Key`, `Source` or `Version` that is not a string, a value over its length
 * cap, or two entries for one key (terraform refuses that too). A `Key` that
 * is not call names joined by dots is kept, not refused: `terraform init`
 * writes such keys for `terraform test` runs, and keeps them until it runs
 * again (`keyKind` leaves them out of the rows). `Dir` is never read; other
 * fields are ignored. A `Version` of "" counts as none, which is how
 * terraform writes none.
 *
 * Errors quote the key they are about, and the engine's account of what is
 * not JSON, which quotes the text. With `quote: false` they say only where in
 * the file: for a caller that shows them where the file must not appear.
 */
export function parseManifest(text: string, name: string, { quote = true }: { quote?: boolean } = {}): Manifest {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new ModulesFileError(`${name} is not valid JSON${quote ? `: ${(error as Error).message}` : "."}`);
  }
  const entries = isBag(data) ? data["Modules"] : undefined;
  if (!Array.isArray(entries)) {
    throw new ModulesFileError(
      `${name} has no \`Modules\` array. Expected the .terraform/modules/modules.json that \`terraform init\` writes.`,
    );
  }
  if (entries.length > MAX_MANIFEST_ENTRIES) {
    throw new ModulesFileError(`${name} has ${entries.length} entries; at most ${MAX_MANIFEST_ENTRIES} are read.`);
  }

  const out: Manifest = new Map();
  let root = false;
  entries.forEach((entry: unknown, i) => {
    const where = `${name}: entry ${i + 1}`;
    if (!isBag(entry)) throw new ModulesFileError(`${where} is not an object.`);
    const key = entry["Key"];
    if (typeof key !== "string") throw new ModulesFileError(`${where} has no string \`Key\`.`);
    if (key === "") {
      if (root) throw new ModulesFileError(`${name} has two entries for the root module (\`Key\` "").`);
      root = true;
      return;
    }
    if (key.length > MAX_KEY_CHARS) throw new ModulesFileError(`${where}: \`Key\` is longer than ${MAX_KEY_CHARS} characters.`);
    if (out.has(key)) {
      throw new ModulesFileError(
        quote
          ? `${name} has two entries for key ${quoted(key)}; terraform writes one per module.`
          : `${where} has the \`Key\` of an earlier entry; terraform writes one per module.`,
      );
    }
    const which = quote ? `${where} (${quoted(key)})` : where;
    const source = entry["Source"];
    if (typeof source !== "string") throw new ModulesFileError(`${which} has no string \`Source\`.`);
    if (source.length > MAX_STRING) {
      throw new ModulesFileError(`${which}: \`Source\` is longer than ${MAX_STRING} characters.`);
    }
    const version = entry["Version"];
    if (version !== undefined && typeof version !== "string") {
      throw new ModulesFileError(`${which}: \`Version\` is not a string.`);
    }
    if (version !== undefined && version.length > MAX_VERSION_CHARS) {
      throw new ModulesFileError(`${which}: \`Version\` is longer than ${MAX_VERSION_CHARS} characters.`);
    }
    out.set(key, version ? { source, version } : { source });
  });
  return out;
}

/* ------------------------------------------------------------------ *
 * the plan's configuration
 * ------------------------------------------------------------------ */

export interface ConfigCalls {
  /** By key, as `modules.json` writes keys. */
  calls: Map<string, ModuleCall>;
  /** The plan has `configuration.root_module`. */
  present: boolean;
  /** Calls past `MAX_CALL_DEPTH` levels, past `MAX_CALLS` calls, or with a key over `MAX_KEY_CHARS`, were not read. */
  cut: boolean;
  /** `module_calls` entries that are not a call: a name terraform does not allow, or not an object. */
  odd: number;
}

function callOf(raw: Bag): ModuleCall {
  const out: ModuleCall = {};
  for (const [field, into] of [
    ["source", "source"],
    ["version_constraint", "constraint"],
  ] as const) {
    const value = raw[field];
    if (typeof value !== "string" || value === "") continue;
    if (value.length > MAX_STRING) out.long = true;
    else out[into] = value;
  }
  return out;
}

/**
 * Every module call in `configuration.root_module.module_calls`, nested
 * calls under each call's `module`, by key. A call with `count` or
 * `for_each` is one call, as the configuration has one block for it.
 * Walked with a stack, not recursion, as deep as `MAX_CALL_DEPTH`.
 */
export function readConfigCalls(configuration: unknown): ConfigCalls {
  const calls = new Map<string, ModuleCall>();
  const root = isBag(configuration) ? configuration["root_module"] : undefined;
  if (!isBag(root)) return { calls, present: false, cut: false, odd: 0 };
  let cut = false;
  let odd = 0;
  const stack: { module: unknown; key: string; depth: number }[] = [{ module: root, key: "", depth: 0 }];
  while (stack.length > 0) {
    const { module, key: parent, depth } = stack.pop()!;
    const block = isBag(module) ? module["module_calls"] : undefined;
    if (!isBag(block)) continue;
    for (const [name, raw] of Object.entries(block)) {
      if (!NAME.test(name) || !isBag(raw)) {
        odd += 1;
        continue;
      }
      const key = parent === "" ? name : `${parent}.${name}`;
      if (depth + 1 > MAX_CALL_DEPTH || calls.size >= MAX_CALLS || key.length > MAX_KEY_CHARS) {
        cut = true;
        continue;
      }
      calls.set(key, callOf(raw));
      stack.push({ module: raw["module"], key, depth: depth + 1 });
    }
  }
  return { calls, present: true, cut, odd };
}

/* ------------------------------------------------------------------ *
 * source addresses
 * ------------------------------------------------------------------ */

const LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
/** A registry namespace or module name. */
const REGISTRY_NAME = /^[0-9A-Za-z](?:[0-9A-Za-z_-]{0,62}[0-9A-Za-z])?$/;
/** A registry module's provider ("target system"). */
const REGISTRY_SYSTEM = /^[0-9a-z]{1,64}$/;

/** A hostname with at least one dot, and an optional port. */
function isHostname(text: string): boolean {
  const [host, port, extra] = text.split(":");
  if (extra !== undefined || host === undefined || host.length > 253) return false;
  if (port !== undefined && !/^[0-9]{1,5}$/.test(port)) return false;
  const labels = host.split(".");
  return labels.length >= 2 && labels.every((label) => LABEL.test(label));
}

export interface RegistryAddress {
  host?: string;
  namespace: string;
  name: string;
  system: string;
  subdir?: string;
}

/** `[<host>/]<namespace>/<name>/<provider>[//<subdirectory>]`, or undefined. */
export function registryAddress(source: string): RegistryAddress | undefined {
  const sub = source.indexOf("//");
  const main = sub === -1 ? source : source.slice(0, sub);
  const subdir = sub === -1 ? undefined : source.slice(sub + 2);
  if (subdir === "") return undefined;
  const parts = main.split("/");
  let host: string | undefined;
  if (parts.length === 4) {
    host = parts.shift()!;
    if (!isHostname(host)) return undefined;
  }
  if (parts.length !== 3) return undefined;
  const [namespace, name, system] = parts as [string, string, string];
  if (!REGISTRY_NAME.test(namespace) || !REGISTRY_NAME.test(name) || !REGISTRY_SYSTEM.test(system)) return undefined;
  return { ...(host !== undefined ? { host } : {}), namespace, name, system, ...(subdir !== undefined ? { subdir } : {}) };
}

/**
 * The form of a module source address, by its syntax alone, in this order:
 * - local: starts with `./` or `../`;
 * - git: starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`;
 * - registry: `<namespace>/<name>/<provider>`, optionally after a hostname
 *   (`app.terraform.io/…`) and before `//<subdirectory>`;
 * - other: anything else (http, s3, gcs, hg, other paths, …).
 */
export function sourceForm(source: string): SourceForm {
  if (source.startsWith("./") || source.startsWith("../")) return "local";
  if (source.startsWith("git::") || source.startsWith("git@") || source.startsWith("github.com/") || source.startsWith("bitbucket.org/")) {
    return "git";
  }
  return registryAddress(source) ? "registry" : "other";
}

/** The source's query string split into its arguments, or undefined without one. */
function queryOf(source: string): { head: string; args: string[] } | undefined {
  const at = source.indexOf("?");
  return at === -1 ? undefined : { head: source.slice(0, at), args: source.slice(at + 1).split("&") };
}

/**
 * The `ref` argument of a git source's query string (`…?ref=v1.2.0`), as
 * written, without decoding: only when the query has exactly one argument
 * named `ref` and its value is not empty. A git reference, never a version.
 */
export function gitRef(source: string): string | undefined {
  const query = queryOf(source);
  const refs = query ? query.args.filter((arg) => arg.startsWith("ref=")) : [];
  if (refs.length !== 1) return undefined;
  const value = refs[0]!.slice(4);
  return value === "" ? undefined : value;
}

/** Two git sources that are the same text but for their `ref` values, which differ. */
export function onlyRefDiffers(before: string, after: string): boolean {
  if (sourceForm(before) !== "git" || sourceForm(after) !== "git") return false;
  const [a, b] = [gitRef(before), gitRef(after)];
  if (a === undefined || b === undefined || a === b) return false;
  const blank = (source: string) => {
    const query = queryOf(source)!;
    return `${query.head}?${query.args.map((arg) => (arg.startsWith("ref=") ? "ref=" : arg)).join("&")}`;
  };
  return blank(before) === blank(after);
}

/** The one registry host a page link is built for. */
const PUBLIC_REGISTRY = "registry.terraform.io";

/**
 * The public registry's page for the module version `modules.json` records,
 * `https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`:
 * built from the installed entry alone (its `Source` and `Version`), only for
 * a `Source` of exactly `registry.terraform.io/<namespace>/<name>/<provider>`
 * (that host, no subdirectory) and a strict semver `Version`, its leading `v`
 * left out, each part checked against the registry's address syntax and
 * percent-encoded. No other host gets a link: its pages are not known here.
 */
export function registryUrl(installed: ModuleEntry | undefined): string | undefined {
  const version = installed?.version;
  if (installed === undefined || version === undefined || !parseSemver(version)) return undefined;
  const address = registryAddress(installed.source);
  if (!address || address.host !== PUBLIC_REGISTRY || address.subdir !== undefined) return undefined;
  const path = [address.namespace, address.name, address.system, version.startsWith("v") ? version.slice(1) : version].map(encodeURIComponent).join("/");
  return safeHttpUrl(`https://${PUBLIC_REGISTRY}/modules/${path}`);
}

/* ------------------------------------------------------------------ *
 * versions
 * ------------------------------------------------------------------ */

export interface Semver {
  major: string;
  minor: string;
  patch: string;
  pre?: string;
  build?: string;
}

const NUMBER = /^(?:0|[1-9][0-9]*)$/;
const PRE_ID = /^(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)$/;
const BUILD_ID = /^[0-9A-Za-z-]+$/;

/**
 * A strict semver 2.0.0 version, `MAJOR.MINOR.PATCH[-pre][+build]`, with an
 * optional leading `v`: numbers without leading zeros, of any length (kept
 * as text, never as a JS number). Anything else is undefined.
 */
export function parseSemver(text: string): Semver | undefined {
  if (text.length > MAX_VERSION_CHARS) return undefined;
  let rest = text.startsWith("v") ? text.slice(1) : text;
  let build: string | undefined;
  const plus = rest.indexOf("+");
  if (plus !== -1) {
    build = rest.slice(plus + 1);
    rest = rest.slice(0, plus);
    if (!build.split(".").every((id) => BUILD_ID.test(id))) return undefined;
  }
  let pre: string | undefined;
  const dash = rest.indexOf("-");
  if (dash !== -1) {
    pre = rest.slice(dash + 1);
    rest = rest.slice(0, dash);
    if (!pre.split(".").every((id) => PRE_ID.test(id))) return undefined;
  }
  const parts = rest.split(".");
  if (parts.length !== 3 || !parts.every((part) => NUMBER.test(part))) return undefined;
  const [major, minor, patch] = parts as [string, string, string];
  return { major, minor, patch, ...(pre !== undefined ? { pre } : {}), ...(build !== undefined ? { build } : {}) };
}

/** Two numbers without leading zeros, compared as text: the longer is larger. */
function compareNumbers(a: string, b: string): number {
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * The first of MAJOR, MINOR and PATCH that differs from `before` to
 * `after`, with `-down` when `after`'s is the lower; undefined unless both
 * are strict semver and one of the three differs (a pre-release, build or
 * `v` difference alone has no class).
 */
export function versionBump(before: string | undefined, after: string | undefined): VersionBump | undefined {
  if (before === undefined || after === undefined) return undefined;
  const [a, b] = [parseSemver(before), parseSemver(after)];
  if (!a || !b) return undefined;
  for (const part of ["major", "minor", "patch"] as const) {
    const order = compareNumbers(b[part], a[part]);
    if (order !== 0) return order > 0 ? part : `${part}-down`;
  }
  return undefined;
}

/* ------------------------------------------------------------------ *
 * resources changing
 * ------------------------------------------------------------------ */

const NAME_AT = /[\p{ID_Start}_][\p{ID_Continue}-]*/uy;
const DIGITS_AT = /[0-9]+/y;

/**
 * The call names of a module address: `module.a["k"].module.b[0]` gives
 * `["a", "b"]`, `""` (the root module) gives `[]`. An instance key, a number
 * or a quoted string with backslash escapes, is read and left out. Undefined
 * for anything that is not a module address.
 */
export function moduleNames(address: string): string[] | undefined {
  if (address === "") return [];
  const names: string[] = [];
  let at = 0;
  for (;;) {
    if (!address.startsWith("module.", at)) return undefined;
    at += 7;
    NAME_AT.lastIndex = at;
    const name = NAME_AT.exec(address)?.[0];
    if (name === undefined) return undefined;
    names.push(name);
    at += name.length;
    if (address[at] === "[") {
      at += 1;
      if (address[at] === '"') {
        at += 1;
        while (at < address.length && address[at] !== '"') at += address[at] === "\\" ? 2 : 1;
        if (address[at] !== '"') return undefined;
        at += 1;
      } else {
        DIGITS_AT.lastIndex = at;
        const digits = DIGITS_AT.exec(address)?.[0];
        if (digits === undefined) return undefined;
        at += digits.length;
      }
      if (address[at] !== "]") return undefined;
      at += 1;
    }
    if (at === address.length) return names;
    if (address[at] !== ".") return undefined;
    at += 1;
  }
}

export function emptyTally(): ModuleTally {
  return { create: 0, update: 0, replace: 0, delete: 0, forget: 0 };
}

export function tallyTotal(tally: ModuleTally): number {
  return MODULE_TALLY_ACTIONS.reduce((sum, action) => sum + tally[action], 0);
}

interface Node<T> {
  value?: T;
  children: Map<string, Node<T>>;
}

/**
 * Module keys as a tree of call names, so a module address is matched name
 * by name, in time linear in its length however deeply it nests.
 */
export class KeyTree<T> {
  private readonly root: Node<T> = { children: new Map() };
  readonly values = new Map<string, T>();

  constructor(keys: readonly string[], make: (key: string) => T) {
    for (const key of keys) {
      let node = this.root;
      for (const name of key.split(".")) {
        let next = node.children.get(name);
        if (!next) node.children.set(name, (next = { children: new Map() }));
        node = next;
      }
      node.value = make(key);
      this.values.set(key, node.value);
    }
  }

  /** Call `visit` with the value of every key that `names` starts with, shortest first. */
  walk(names: readonly string[], visit: (value: T) => void): void {
    let node: Node<T> | undefined = this.root;
    for (const name of names) {
      node = node.children.get(name);
      if (!node) return;
      if (node.value !== undefined) visit(node.value);
    }
  }
}

/**
 * For each key, the resources whose module address is that module's (`module.a`
 * for `a`), one of its instances (`module.a[0]`, `module.a["k"]`), or a
 * module nested in either, counted by action, name by name: `module.ab` is
 * never under `module.a`. An address that is not a module address, or of
 * `MAX_STRING` characters or more (a model may have cut it), counts nowhere.
 */
export function changingByKey(keys: readonly string[], resources: readonly ResourceChange[]): Map<string, ModuleTally> {
  const tree = new KeyTree(keys, emptyTally);
  for (const res of resources) {
    const action = res.action;
    if (!(MODULE_TALLY_ACTIONS as readonly string[]).includes(action) || res.module.length >= MAX_STRING) continue;
    const names = moduleNames(res.module);
    if (names) tree.walk(names, (tally) => (tally[action as keyof ModuleTally] += 1));
  }
  return tree.values;
}

/* ------------------------------------------------------------------ *
 * rows
 * ------------------------------------------------------------------ */

/** What a row holds before anything is derived from it. */
export interface RawModuleRow {
  key: string;
  installed?: ModuleEntry;
  call?: ModuleCall;
  base?: ModuleEntry;
}

export type SourceFrom = "configuration" | "modules.json" | "base";

/**
 * The source a row shows: the configuration's, as written; else, for a
 * module not in it, modules.json's; else, for one only in the base file, the
 * base file's. Undefined when none has one.
 */
export function shownSource(row: RawModuleRow): { text: string; from: SourceFrom } | undefined {
  if (row.call?.source) return { text: row.call.source, from: "configuration" };
  if (row.installed?.source) return { text: row.installed.source, from: "modules.json" };
  if (row.base?.source) return { text: row.base.source, from: "base" };
  return undefined;
}

/**
 * A row against the base file, comparing modules.json's `Source` and
 * `Version` with the base entry's, as text:
 * - added: in modules.json, not in base;
 * - source changed: the sources differ, unless only their `ref` does;
 * - ref changed: the sources differ only in their `ref` value (onlyRefDiffers)
 *   and the versions are the same;
 * - version changed: same source, different version (one may have none);
 * - same: same source and version;
 * - removed: only in base, and not in the plan's configuration either.
 * Undefined for a call that modules.json lacks: it has nothing to compare.
 */
export function moduleStatus(row: RawModuleRow): ModuleStatus | undefined {
  const { installed, base } = row;
  if (installed) {
    if (!base) return "added";
    if (installed.source !== base.source) {
      return onlyRefDiffers(base.source, installed.source) && installed.version === base.version ? "ref-changed" : "source-changed";
    }
    return installed.version === base.version ? "same" : "version-changed";
  }
  return base && !row.call ? "removed" : undefined;
}

function compareKeys(a: readonly string[], b: readonly string[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i]! < b[i]! ? -1 : 1;
  }
  return a.length - b.length;
}

export interface ModulesFlags {
  base: boolean;
  configuration: boolean;
  configCut: boolean;
  oddCalls: number;
  /** Entries of the `--modules` file left out by `keyKind`: test, and odd. */
  testEntries: number;
  oddEntries: number;
}

/** A row only the base file has: not a module of this plan, so counted apart. */
export const isBaseOnly = (row: RawModuleRow): boolean => !row.installed && !row.call;

/** What a model states about rows its list cut off, which only it can count. */
export interface StatedCounts {
  total: number;
  baseOnly: number;
}

/**
 * Rows in module path order (parents first, then what is nested in them,
 * names compared as text), cut to `MAX_MODULE_ROWS`, with everything derived
 * from them worked out. The same for a fresh plan (`buildModules`) and a
 * model read back (validate.ts), so neither ever takes a derived value as
 * given. `stated` is a model's own counts, which validate.ts passes only when
 * the model's list reached the cap: a list cut short can only be counted.
 */
export function finishModules(
  raw: readonly RawModuleRow[],
  flags: ModulesFlags,
  resources: readonly ResourceChange[],
  stated: StatedCounts = { total: 0, baseOnly: 0 },
): ModulesReport {
  const sorted = raw
    .map((row) => ({ row, names: row.key.split(".") }))
    .sort((a, b) => compareKeys(a.names, b.names))
    .map(({ row }) => row);
  const kept = sorted.slice(0, MAX_MODULE_ROWS);
  const tallies = changingByKey(
    kept.map((row) => row.key),
    resources,
  );
  const rows = kept.map((row): ModuleRow => {
    const shown = shownSource(row);
    const form = shown ? sourceForm(shown.text) : undefined;
    const ref = form === "git" ? gitRef(shown!.text) : undefined;
    const baseRef = flags.base && row.base && sourceForm(row.base.source) === "git" ? gitRef(row.base.source) : undefined;
    const status = flags.base ? moduleStatus(row) : undefined;
    const bump = status === "version-changed" ? versionBump(row.base!.version, row.installed!.version) : undefined;
    return {
      key: row.key,
      ...(row.installed ? { installed: { ...row.installed } } : {}),
      ...(row.call ? { call: { ...row.call } } : {}),
      ...(flags.base && row.base ? { base: { ...row.base } } : {}),
      ...(form ? { form } : {}),
      ...(ref !== undefined ? { ref } : {}),
      ...(baseRef !== undefined ? { baseRef } : {}),
      ...(status ? { status } : {}),
      ...(bump ? { bump } : {}),
      changing: tallies.get(row.key)!,
    };
  });
  const total = Math.max(sorted.length, stated.total);
  // Base-only rows among those given, and, past a model's cut, as many as it
  // states, but no more than the rows it only counts.
  const given = flags.base ? sorted.filter(isBaseOnly).length : 0;
  const baseOnly = flags.base ? Math.min(Math.max(given, stated.baseOnly), given + (total - sorted.length)) : 0;
  return {
    rows,
    total,
    ...(baseOnly > 0 ? { baseOnly } : {}),
    base: flags.base,
    configuration: flags.configuration,
    ...(flags.configCut ? { configCut: true as const } : {}),
    ...(flags.oddCalls > 0 ? { oddCalls: flags.oddCalls } : {}),
    ...(flags.testEntries > 0 ? { testEntries: flags.testEntries } : {}),
    ...(flags.oddEntries > 0 ? { oddEntries: flags.oddEntries } : {}),
  };
}

/** What `--modules` and `--base-modules` (or the action's inputs) were read into. */
export interface ModulesInput {
  manifest: Manifest;
  base?: Manifest;
}

/**
 * The Modules tab's rows for one plan: every module key of modules.json (the
 * root's left out, and the keys `keyKind` leaves out only counted), every
 * module call of the configuration that modules.json lacks, and every module
 * key only the base file has (the base file's other keys left out uncounted).
 * Each row holds what each file says about its key and nothing more: a side
 * that has none is absent, never filled in from another.
 */
export function buildModules(configuration: unknown, input: ModulesInput, resources: readonly ResourceChange[]): ModulesReport {
  const config = readConfigCalls(configuration);
  const left = { test: 0, odd: 0, module: 0 };
  const head = new Map<string, ModuleEntry>();
  for (const [key, entry] of input.manifest) {
    const kind = keyKind(key, config.calls);
    left[kind] += 1;
    if (kind === "module") head.set(key, entry);
  }
  const base = input.base && new Map([...input.base].filter(([key]) => keyKind(key, config.calls) === "module"));
  const keys = new Set<string>([...head.keys(), ...config.calls.keys(), ...(base?.keys() ?? [])]);
  const rows: RawModuleRow[] = [];
  for (const key of keys) {
    const installed = head.get(key);
    const call = config.calls.get(key);
    const was = base?.get(key);
    rows.push({ key, ...(installed ? { installed } : {}), ...(call ? { call } : {}), ...(was ? { base: was } : {}) });
  }
  return finishModules(
    rows,
    {
      base: base !== undefined,
      configuration: config.present,
      configCut: config.cut,
      oddCalls: config.odd,
      testEntries: left.test,
      oddEntries: left.odd,
    },
    resources,
  );
}
