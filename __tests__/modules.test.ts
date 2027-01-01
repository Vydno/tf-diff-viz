import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { generateLargePlan, largePlanModules } from "../scripts/gen-large-plan";
import {
  MAX_CALL_DEPTH,
  MAX_KEY_CHARS,
  MAX_MANIFEST_ENTRIES,
  MAX_MODULE_ROWS,
  MAX_VERSION_CHARS,
  MODULES_FILE_BYTES,
  ModulesFileError,
  gitRef,
  moduleAddress,
  moduleNames,
  parseManifest,
  parseSemver,
  readConfigCalls,
  registryUrl,
  sourceForm,
  versionBump,
  type ModulesInput,
} from "../src/core/modules";
import { readManifest } from "../src/core/modules-file";
import { parsePlan } from "../src/core/parse";
import { CLIENT_SCRIPT, CLIENT_SCRIPT_MODULES } from "../src/core/render/client";
import { renderHtml } from "../src/core/render/html";
import { renderCheckOutput, renderComment, renderJobSummary } from "../src/core/render/markdown";
import { BANNER_ROWS, MODULES_PAGE_CHARS, modulesPageBudget } from "../src/core/render/modules";
import { MODULES_STYLESHEET, STYLESHEET } from "../src/core/render/theme";
import { MAX_STRING, addCounts, emptyCounts, type AggregateReport, type ModuleRow, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";

type Obj = Record<string, unknown>;

const FIXTURES = join(__dirname, "..", "fixtures");
const fixture = (name: string): Obj => JSON.parse(readFileSync(join(FIXTURES, name), "utf8"));

/** A modules.json text from `[key, source, version?]` triples, with a root entry and a Dir each. */
function manifestText(entries: readonly (readonly [string, string, string?])[]): string {
  return JSON.stringify({
    Modules: [
      { Key: "", Source: "", Dir: "." },
      ...entries.map(([Key, Source, Version]) => ({ Key, Source, ...(Version !== undefined ? { Version } : {}), Dir: `/home/runner/work/secret/.terraform/modules/${Key}` })),
    ],
  });
}
const manifest = (entries: readonly (readonly [string, string, string?])[]) => parseManifest(manifestText(entries), "test");

/** A configuration with module calls, nested by `module.module_calls`. */
type Calls = Record<string, { source?: string; version_constraint?: string; count?: boolean; for_each?: boolean; calls?: Calls }>;
function configuration(calls: Calls): Obj {
  const block = (c: Calls): Obj =>
    Object.fromEntries(
      Object.entries(c).map(([name, call]) => [
        name,
        {
          ...(call.source !== undefined ? { source: call.source } : {}),
          ...(call.version_constraint !== undefined ? { version_constraint: call.version_constraint } : {}),
          ...(call.count ? { count_expression: { constant_value: 2 } } : {}),
          ...(call.for_each ? { for_each_expression: { references: ["var.x"] } } : {}),
          module: call.calls ? { module_calls: block(call.calls) } : {},
        },
      ]),
    );
  return { root_module: { module_calls: block(calls) } };
}

const resource = (address: string, action: "create" | "update" | "delete" | "replace" | "no-op" = "update"): Obj => {
  const at = address.lastIndexOf(".", address.lastIndexOf(".") - 1);
  const module = address.startsWith("module.") && at > 0 ? address.slice(0, at) : "";
  const actions = action === "replace" ? ["delete", "create"] : [action];
  return {
    address,
    ...(module ? { module_address: module } : {}),
    mode: "managed",
    type: "null_resource",
    name: "x",
    provider_name: "registry.terraform.io/hashicorp/null",
    change: {
      actions,
      before: action === "create" ? null : { v: 1 },
      after: action === "delete" ? null : { v: action === "no-op" ? 1 : 2 },
      after_unknown: {},
      before_sensitive: false,
      after_sensitive: false,
    },
  };
};

function plan(resources: Obj[], config?: Obj): Obj {
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: resources,
    ...(config ? { configuration: config } : {}),
  };
}

const NOW = () => new Date("2026-01-01T00:00:00Z");
const build = (p: Obj, modules?: ModulesInput, extra: Obj = {}) =>
  parsePlan(p, { label: "prod", now: NOW, ...(modules ? { modules } : {}), ...extra });
const rowOf = (ws: WorkspaceReport, key: string): ModuleRow => {
  const row = ws.modules!.rows.find((r) => r.key === key);
  if (!row) throw new Error(`no row ${key}`);
  return row;
};

function report(...workspaces: WorkspaceReport[]): AggregateReport {
  return {
    schema: workspaces[0]!.schema,
    generatedAt: "2026-01-01T00:00:00Z",
    workspaces,
    counts: workspaces.reduce((acc, w) => addCounts(acc, w.counts), emptyCounts()),
    meta: {},
  };
}

/** The Modules panel of a workspace, as rendered; "" when there is none. */
function panel(html: string, slug = "prod"): string {
  const start = html.indexOf(`<div class="tabpanel" role="tabpanel" id="${slug}--panel-modules"`);
  if (start === -1) return "";
  // The next panel, or the heading it has where there are no tabs.
  const length = html.slice(start + 1).search(/<h2 class="ns ns-h">|<div class="tabpanel"/);
  return html.slice(start, length === -1 ? html.indexOf("</section>", start) : start + 1 + length);
}
const render = (ws: WorkspaceReport) => renderHtml(report(ws));
/** The count on a workspace's Modules tab; undefined when there is no tab. */
function tabCount(html: string, slug = "prod"): number | undefined {
  const at = html.match(new RegExp(`id="${slug}--tab-modules"[^>]*>Modules<span class="tab-sep"> </span><span class="n">([0-9]+)</span>`));
  return at ? Number(at[1]) : undefined;
}

/* ------------------------------------------------------------------ */

describe("parseManifest", () => {
  it("reads keys, sources and versions, and never keeps the root entry or Dir", () => {
    const m = manifest([
      ["eks", "registry.terraform.io/terraform-aws-modules/eks/aws", "20.8.4"],
      ["eks.kms", "registry.terraform.io/terraform-aws-modules/kms/aws", "2.1.0"],
      ["app", "./modules/app"],
    ]);
    expect([...m.entries()]).toEqual([
      ["eks", { source: "registry.terraform.io/terraform-aws-modules/eks/aws", version: "20.8.4" }],
      ["eks.kms", { source: "registry.terraform.io/terraform-aws-modules/kms/aws", version: "2.1.0" }],
      ["app", { source: "./modules/app" }],
    ]);
    expect(JSON.stringify([...m])).not.toMatch(/Dir|runner|secret/i);
  });

  it("reads the format terraform init writes (a real local-modules init, kept as a fixture)", () => {
    const m = parseManifest(readFileSync(join(FIXTURES, "modules-multi-provider.json"), "utf8"), "fixture");
    expect([...m.keys()]).toEqual(["cdn", "dns", "dns.records", "edge_cache", "queue", "tags"]);
    expect(m.get("dns")).toEqual({ source: "registry.terraform.io/acme-fixtures/route53/aws", version: "3.1.2" });
  });

  it("treats an empty Version as none, as terraform writes for local and git modules", () => {
    const m = parseManifest(JSON.stringify({ Modules: [{ Key: "a", Source: "./a", Version: "", Dir: "a" }] }), "t");
    expect(m.get("a")).toEqual({ source: "./a" });
  });

  it("keeps hostile but valid names in a Map, without touching any prototype", () => {
    const m = manifest([
      ["__proto__", "./a"],
      ["constructor", "./b"],
      ["constructor.prototype", "./c"],
      ["hasOwnProperty", "./d", "1.0.0"],
    ]);
    expect([...m.keys()]).toEqual(["__proto__", "constructor", "constructor.prototype", "hasOwnProperty"]);
    expect(({} as Obj)["source"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "source")).toBe(false);
    // An entry's own __proto__ field is just a field nobody reads.
    const odd = parseManifest('{"Modules":[{"Key":"a","Source":"./a","__proto__":{"polluted":true},"Dir":"a"}]}', "t");
    expect(odd.get("a")).toEqual({ source: "./a" });
    expect(({} as Obj)["polluted"]).toBeUndefined();
  });

  it("accepts names terraform allows: letters of any script, digits, dashes and underscores", () => {
    const m = manifest([["модуль", "./a"], ["a-b_c9", "./b"], ["_x", "./c"]]);
    expect(m.size).toBe(3);
  });

  const bad: [string, string, RegExp][] = [
    ["not JSON", "{", /not valid JSON/],
    ["an array", "[]", /Modules/],
    ["no Modules", "{}", /Modules/],
    ["Modules not an array", '{"Modules":{}}', /Modules/],
    ["an entry that is not an object", '{"Modules":[1]}', /not an object/],
    ["a Key that is not a string", '{"Modules":[{"Key":1,"Source":"./a"}]}', /Key/],
    ["no Key", '{"Modules":[{"Source":"./a"}]}', /Key/],
    ["two entries for one key", '{"Modules":[{"Key":"a","Source":"./a"},{"Key":"a","Source":"./b"}]}', /two entries/],
    ["two root entries", '{"Modules":[{"Key":"","Source":""},{"Key":"","Source":""}]}', /two entries/],
    ["no Source", '{"Modules":[{"Key":"a"}]}', /Source/],
    ["a Source that is not a string", '{"Modules":[{"Key":"a","Source":["./a"]}]}', /Source/],
    ["a Version that is not a string", '{"Modules":[{"Key":"a","Source":"x/y/z","Version":1}]}', /Version/],
    ["a Key over the cap", JSON.stringify({ Modules: [{ Key: "a".repeat(MAX_KEY_CHARS + 1), Source: "./a" }] }), /longer than/],
    ["a Source over the cap", JSON.stringify({ Modules: [{ Key: "a", Source: "./" + "a".repeat(MAX_STRING) }] }), /longer than/],
    ["a Version over the cap", JSON.stringify({ Modules: [{ Key: "a", Source: "x/y/z", Version: "1".repeat(MAX_VERSION_CHARS + 1) }] }), /longer than/],
  ];
  it.each(bad)("refuses %s with a ModulesFileError that names the file", (_, text, message) => {
    expect(() => parseManifest(text, "the-file")).toThrow(ModulesFileError);
    expect(() => parseManifest(text, "the-file")).toThrow(message);
    expect(() => parseManifest(text, "the-file")).toThrow(/the-file/);
  });

  it("keeps a Key that is not call names, never failing on it: the rows are decided against the plan", () => {
    const keys = ["module.a[0]", "a.", "a..b", "a b", "1a", "a[0]", "test.tests.01_basic.setup", "test.tests.my-feature.v2.setup"];
    const m = parseManifest(JSON.stringify({ Modules: keys.map((Key) => ({ Key, Source: "./a", Dir: "a" })) }), "t");
    expect([...m.keys()]).toEqual(keys);
    // Still refused: a file that is not a modules.json, whatever its keys.
    expect(() => parseManifest('{"Modules":[{"Key":"a b","Source":1}]}', "t")).toThrow(/Source/);
  });

  it("refuses more entries than it reads, without reading them", () => {
    const text = `{"Modules":[${Array.from({ length: MAX_MANIFEST_ENTRIES + 1 }, () => "0").join(",")}]}`;
    expect(() => parseManifest(text, "t")).toThrow(/at most 100000/);
    expect(MAX_MANIFEST_ENTRIES).toBe(100_000);
  });

  it("caps with the numbers documented", () => {
    expect(MODULES_FILE_BYTES).toBe(4 * 1024 * 1024);
    expect(MAX_KEY_CHARS).toBe(1_024);
    expect(MAX_VERSION_CHARS).toBe(256);
    expect(MAX_MODULE_ROWS).toBe(2_000);
    expect(MAX_CALL_DEPTH).toBe(32);
  });
});

describe("readManifest (a file on disk)", () => {
  const dir = mkdtempSync(join(tmpdir(), "tf-diff-viz-modules-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("reads a file", async () => {
    const m = await readManifest(join(FIXTURES, "modules-multi-provider-base.json"), "--base-modules");
    expect(m.get("legacy_vpn")?.version).toBe("3.7.0");
  });

  it("fails with what was asked for and why: missing, a directory, too large, not JSON", async () => {
    await expect(readManifest(join(dir, "nope.json"), "--modules")).rejects.toThrow(/--modules: file not found: .*nope\.json/);
    mkdirSync(join(dir, "sub"));
    await expect(readManifest(join(dir, "sub"), "--modules")).rejects.toThrow(/is not a file/);
    const big = join(dir, "big.json");
    writeFileSync(big, Buffer.alloc(MODULES_FILE_BYTES + 1, 0x20));
    await expect(readManifest(big, 'Input "modules-json"')).rejects.toThrow(/Input "modules-json": .*4194305 bytes; a modules\.json is read only up to 4194304 bytes/);
    const bad = join(dir, "bad.json");
    writeFileSync(bad, "{nope");
    await expect(readManifest(bad, "--modules")).rejects.toThrow(ModulesFileError);
    await expect(readManifest(bad, "--modules")).rejects.toThrow(/not valid JSON/);
  });

  it("reads a file of exactly the cap", async () => {
    const at = join(dir, "at.json");
    const text = manifestText([["a", "./a"]]);
    writeFileSync(at, text + " ".repeat(MODULES_FILE_BYTES - Buffer.byteLength(text)));
    expect((await readManifest(at, "--modules")).get("a")).toEqual({ source: "./a" });
  });
});

describe("readConfigCalls", () => {
  it("lists every call by key, nested ones joined by dots, one entry for a count or for_each call", () => {
    const calls = readConfigCalls(
      configuration({
        eks: { source: "terraform-aws-modules/eks/aws", version_constraint: "~> 20.0", for_each: true, calls: { kms: { source: "terraform-aws-modules/kms/aws", version_constraint: "2.1.0" } } },
        app: { source: "./app", count: true },
      }),
    );
    expect(calls.present).toBe(true);
    expect(new Map(calls.calls)).toEqual(
      new Map([
        ["eks", { source: "terraform-aws-modules/eks/aws", constraint: "~> 20.0" }],
        ["eks.kms", { source: "terraform-aws-modules/kms/aws", constraint: "2.1.0" }],
        ["app", { source: "./app" }],
      ]),
    );
    expect(calls.cut).toBe(false);
  });

  it("says there is no configuration when the plan has none", () => {
    expect(readConfigCalls(undefined).present).toBe(false);
    expect(readConfigCalls("x").present).toBe(false);
    expect(readConfigCalls({}).present).toBe(false);
  });

  it("stops at the depth cap and says so", () => {
    let calls: Calls = { leaf: { source: "./x" } };
    for (let i = 0; i < MAX_CALL_DEPTH + 8; i++) calls = { [`m${i}`]: { source: "./x", calls } };
    const read = readConfigCalls(configuration(calls));
    expect(read.cut).toBe(true);
    expect(Math.max(...[...read.calls.keys()].map((k) => k.split(".").length))).toBe(MAX_CALL_DEPTH);
  });

  it("counts, and leaves out, calls that are not objects or have names terraform does not allow", () => {
    const read = readConfigCalls({ root_module: { module_calls: { "bad name": { source: "./x" }, ok: { source: "./y" }, worse: 1, "": {} } } });
    expect([...read.calls.keys()]).toEqual(["ok"]);
    expect(read.odd).toBe(3);
  });

  it("drops a source or constraint over the length cap and marks the call", () => {
    const read = readConfigCalls(configuration({ a: { source: "./" + "x".repeat(MAX_STRING), version_constraint: ">= 1" } }));
    expect(read.calls.get("a")).toEqual({ constraint: ">= 1", long: true });
  });

  it("is safe with hostile call names", () => {
    const read = readConfigCalls(JSON.parse('{"root_module":{"module_calls":{"__proto__":{"source":"./p","module":{"module_calls":{"constructor":{"source":"./c"}}}}}}}'));
    expect([...read.calls.keys()]).toEqual(["__proto__", "__proto__.constructor"]);
    expect(({} as Obj)["source"]).toBeUndefined();
  });
});

describe("source forms, by syntax only", () => {
  const table: [string, string][] = [
    ["./modules/app", "local"],
    ["../shared/tags", "local"],
    ["./", "local"],
    [".", "other"],
    ["/abs/path", "other"],
    ["modules/app", "other"],
    ["git::https://example.com/vpc.git", "git"],
    ["git::https://example.com/network.git//modules/vpc?ref=v1.2.0", "git"],
    ["git::ssh://username@example.com/storage.git", "git"],
    ["git@github.com:hashicorp/example.git", "git"],
    ["github.com/hashicorp/example", "git"],
    ["github.com/hashicorp/example?ref=v1.0.0", "git"],
    ["bitbucket.org/hashicorp/terraform-consul-aws", "git"],
    ["hashicorp/consul/aws", "registry"],
    ["terraform-aws-modules/vpc/aws", "registry"],
    ["terraform-aws-modules/iam/aws//modules/iam-assumable-role", "registry"],
    ["registry.terraform.io/hashicorp/consul/aws", "registry"],
    ["app.terraform.io/example-corp/k8s-cluster/azurerm", "registry"],
    ["registry.example.com:8443/a/b/c", "registry"],
    // A hostname needs a dot, so this is not one and the source is four parts.
    ["localhost:8080/a/b/c", "other"],
    ["hashicorp/consul", "other"],
    ["hashicorp/consul/aws/extra", "other"],
    ["hashicorp/consul/AWS", "other"],
    ["hashicorp/-consul/aws", "other"],
    ["hashicorp/consul/aws?ref=1", "other"],
    ["https://example.com/vpc-module.zip", "other"],
    ["s3::https://s3-eu-west-1.amazonaws.com/examplecorp-terraform-modules/vpc.zip", "other"],
    ["gcs::https://www.googleapis.com/storage/v1/modules/foomodule.zip", "other"],
    ["hg::http://example.com/vpc.hg", "other"],
    ["", "other"],
  ];
  it.each(table)("%s is %s", (source, form) => {
    expect(sourceForm(source)).toBe(form);
  });
});

describe("git ref", () => {
  const table: [string, string | undefined][] = [
    ["git::https://example.com/vpc.git?ref=v1.2.0", "v1.2.0"],
    ["git::https://example.com/network.git//modules/vpc?ref=v1.2.0", "v1.2.0"],
    ["git::https://example.com/vpc.git?depth=1&ref=main", "main"],
    ["git::https://example.com/vpc.git?ref=51d462976d84fdea54b47d80dcabbf680badcdb8", "51d462976d84fdea54b47d80dcabbf680badcdb8"],
    ["github.com/hashicorp/example?ref=release/1.x", "release/1.x"],
    ["git::https://example.com/vpc.git", undefined],
    ["git::https://example.com/vpc.git?ref=", undefined],
    ["git::https://example.com/vpc.git?ref=a&ref=b", undefined],
    ["git::https://example.com/vpc.git?reference=v1", undefined],
    ["git::https://example.com/vpc.git?sshkey=x", undefined],
  ];
  it.each(table)("%s → %s", (source, ref) => {
    expect(gitRef(source)).toBe(ref);
  });

  it("is a ref on a git row only, never its version", () => {
    const ws = build(
      plan([], configuration({ g: { source: "git::https://e.com/x.git?ref=v2.0.0" }, r: { source: "./r?ref=v1" } })),
      { manifest: manifest([["g", "git::https://e.com/x.git?ref=v2.0.0"], ["r", "./r?ref=v1"]]), base: manifest([["g", "git::https://e.com/x.git?ref=v1.0.0"], ["r", "./r?ref=v1"]]) },
    );
    const g = rowOf(ws, "g");
    expect(g).toMatchObject({ form: "git", ref: "v2.0.0", baseRef: "v1.0.0", status: "ref-changed" });
    expect(g.installed?.version).toBeUndefined();
    expect(g.bump).toBeUndefined();
    expect(rowOf(ws, "r").ref).toBeUndefined();
  });
});

describe("semver", () => {
  it("parses strict MAJOR.MINOR.PATCH with an optional v, pre-release and build", () => {
    expect(parseSemver("1.2.3")).toMatchObject({ major: "1", minor: "2", patch: "3" });
    expect(parseSemver("v1.2.3")).toMatchObject({ major: "1", minor: "2", patch: "3" });
    expect(parseSemver("1.2.3-rc.1")).toMatchObject({ pre: "rc.1" });
    expect(parseSemver("1.2.3+build.5")).toMatchObject({ build: "build.5" });
    expect(parseSemver("1.2.3-alpha.0+exp.sha.5114f85")).toMatchObject({ pre: "alpha.0", build: "exp.sha.5114f85" });
    expect(parseSemver("0.0.0")).toBeDefined();
    expect(parseSemver("123456789012345678901234567890.0.0")?.major).toBe("123456789012345678901234567890");
  });

  it.each(["1.2", "1", "1.2.3.4", "01.2.3", "1.02.3", "1.2.03", "1.2.3-01", "1.2.3-", "1.2.3+", "1.2.3-a..b", "V1.2.3", "vv1.2.3", " 1.2.3", "1.2.3 ", "latest", "main", "~> 1.2", "", "1.2.x", "-1.2.3", "1.2.3-ä"])(
    "%j is not strict semver",
    (text) => {
      expect(parseSemver(text)).toBeUndefined();
    },
  );

  const bumps: [string | undefined, string | undefined, string | undefined][] = [
    ["19.21.0", "20.8.4", "major"],
    ["5.7.0", "5.8.1", "minor"],
    ["6.5.2", "6.5.4", "patch"],
    ["2.0.0", "1.9.9", "major-down"],
    ["1.3.0", "1.2.9", "minor-down"],
    ["1.2.4", "1.2.3", "patch-down"],
    ["9.0.0", "10.0.0", "major"],
    ["10.0.0", "9.0.0", "major-down"],
    ["v1.2.3", "1.3.0", "minor"],
    ["99999999999999999999.0.0", "100000000000000000000.0.0", "major"],
    ["1.2.3", "1.2.3", undefined],
    ["1.2.3-rc.1", "1.2.3", undefined],
    ["1.2.3+a", "1.2.3+b", undefined],
    ["1.2.3", "main", undefined],
    ["main", "v2", undefined],
    ["1.2", "2.0", undefined],
    ["01.0.0", "2.0.0", undefined],
    [undefined, "1.0.0", undefined],
    ["1.0.0", undefined, undefined],
  ];
  it.each(bumps)("%s → %s is %s", (before, after, bump) => {
    expect(versionBump(before, after)).toBe(bump);
  });
});

describe("module addresses and resources changing", () => {
  it("reads call names out of an address, instance keys left out", () => {
    expect(moduleNames("module.a")).toEqual(["a"]);
    expect(moduleNames('module.a["k"].module.b[0]')).toEqual(["a", "b"]);
    expect(moduleNames('module.a["x.y\\"]z"].module.b')).toEqual(["a", "b"]);
    expect(moduleNames("")).toEqual([]);
    expect(moduleNames("module.")).toBeUndefined();
    expect(moduleNames("module.a.b")).toBeUndefined();
    expect(moduleNames("aws_s3_bucket.x")).toBeUndefined();
    expect(moduleAddress("eks.kms")).toBe("module.eks.module.kms");
  });

  const resources = [
    resource("module.a.null_resource.x", "create"),
    resource("module.a.null_resource.y", "update"),
    resource("module.ab.null_resource.x", "delete"),
    resource("module.a[0].null_resource.z", "replace"),
    resource('module.a["k"].null_resource.z', "update"),
    resource("module.a.module.b.null_resource.x", "delete"),
    resource('module.a["k"].module.b[1].null_resource.x', "create"),
    resource("module.a.null_resource.same", "no-op"),
    resource("null_resource.root", "create"),
  ];
  const ws = build(plan(resources, configuration({ a: { source: "./a", calls: { b: { source: "./b" } } }, ab: { source: "./ab" }, c: { source: "./c" } })), {
    manifest: manifest([["a", "./a"], ["a.b", "./b"], ["ab", "./ab"], ["c", "./c"]]),
  });

  it("counts a module, its instances and everything nested, segment by segment", () => {
    expect(rowOf(ws, "a").changing).toEqual({ create: 2, update: 2, replace: 1, delete: 1, forget: 0 });
    expect(rowOf(ws, "a.b").changing).toEqual({ create: 1, update: 0, replace: 0, delete: 1, forget: 0 });
    // module.ab is not inside module.a.
    expect(rowOf(ws, "ab").changing).toEqual({ create: 0, update: 0, replace: 0, delete: 1, forget: 0 });
    expect(rowOf(ws, "c").changing).toEqual({ create: 0, update: 0, replace: 0, delete: 0, forget: 0 });
  });

  it("says the counts cover only the listed resources when the list was cut", () => {
    const cut = build(plan(resources, configuration({ a: { source: "./a" } })), { manifest: manifest([["a", "./a"]]) }, { maxResources: 2 });
    expect(cut.resourcesTruncated).toBeDefined();
    const html = panel(render(cut));
    expect(html).toContain(`(of the ${cut.resourcesTruncated!.shown} resources this report lists; the plan changes ${cut.resourcesTruncated!.total})`);
  });
});

describe("join and statuses", () => {
  const config = configuration({
    same: { source: "hashicorp/same/aws", version_constraint: "~> 1.0" },
    up: { source: "hashicorp/up/aws", version_constraint: "~> 2.0" },
    moved: { source: "hashicorp/moved/aws" },
    git: { source: "git::https://e.com/x.git?ref=v2" },
    local: { source: "./local" },
    fresh: { source: "./fresh" },
    uninstalled: { source: "./uninstalled" },
    "base-only-in-config": { source: "./b" },
    parent: { source: "./p", calls: { child: { source: "./c" } } },
  });
  const head = manifest([
    ["same", "registry.terraform.io/hashicorp/same/aws", "1.0.0"],
    ["up", "registry.terraform.io/hashicorp/up/aws", "2.0.0"],
    ["moved", "registry.terraform.io/hashicorp/moved/aws", "1.0.0"],
    ["git", "git::https://e.com/x.git?ref=v2"],
    ["local", "./local"],
    ["fresh", "./fresh"],
    ["parent", "./p"],
    ["parent.child", "./c"],
    ["stale", "./stale"],
  ]);
  const base = manifest([
    ["same", "registry.terraform.io/hashicorp/same/aws", "1.0.0"],
    ["up", "registry.terraform.io/hashicorp/up/aws", "1.4.0"],
    ["moved", "registry.terraform.io/acme/moved/aws", "1.0.0"],
    ["git", "git::https://e.com/x.git?ref=v1"],
    ["local", "./local"],
    ["gone", "registry.terraform.io/hashicorp/gone/aws", "3.0.0"],
    ["base-only-in-config", "./b"],
    ["parent", "./p"],
    ["parent.child", "./c"],
  ]);
  const ws = build(plan([], config), { manifest: head, base });

  it("joins modules.json and the configuration by key, listing what is on either side", () => {
    expect(ws.modules!.rows.map((r) => r.key)).toEqual([
      "base-only-in-config",
      "fresh",
      "git",
      "gone",
      "local",
      "moved",
      "parent",
      "parent.child",
      "same",
      "stale",
      "uninstalled",
      "up",
    ]);
    expect(rowOf(ws, "stale")).toMatchObject({ installed: { source: "./stale" }, form: "local" });
    expect(rowOf(ws, "stale").call).toBeUndefined();
    expect(rowOf(ws, "uninstalled")).toMatchObject({ call: { source: "./uninstalled" } });
    expect(rowOf(ws, "uninstalled").installed).toBeUndefined();
    expect(rowOf(ws, "same").call).toEqual({ source: "hashicorp/same/aws", constraint: "~> 1.0" });
    expect(ws.modules).toMatchObject({ total: 12, base: true, configuration: true });
  });

  it("compares with the base: same, version, source, ref, added, removed", () => {
    expect(rowOf(ws, "same").status).toBe("same");
    expect(rowOf(ws, "up")).toMatchObject({ status: "version-changed", bump: "major" });
    expect(rowOf(ws, "moved").status).toBe("source-changed");
    expect(rowOf(ws, "git").status).toBe("ref-changed");
    expect(rowOf(ws, "local").status).toBe("same");
    expect(rowOf(ws, "fresh").status).toBe("added");
    expect(rowOf(ws, "stale").status).toBe("added");
    expect(rowOf(ws, "gone").status).toBe("removed");
    // Still called by the configuration, so not removed: just not installed here.
    expect(rowOf(ws, "base-only-in-config").status).toBeUndefined();
    expect(rowOf(ws, "uninstalled").status).toBeUndefined();
  });

  it("has no statuses and no base column without a base file", () => {
    const alone = build(plan([], config), { manifest: head });
    expect(alone.modules!.base).toBe(false);
    expect(alone.modules!.rows.every((r) => r.status === undefined && r.bump === undefined && r.base === undefined)).toBe(true);
    const html = panel(render(alone));
    expect(html).not.toContain("On base");
    expect(html).not.toContain("mt-major");
    expect(html).not.toContain('data-mf-f="changed"');
  });

  it("lists modules.json alone when the plan has no configuration, and says so", () => {
    const bare = build(plan([]), { manifest: head });
    expect(bare.modules!.configuration).toBe(false);
    expect(bare.modules!.rows.map((r) => r.key)).toEqual([...head.keys()].sort());
    expect(panel(render(bare))).toContain("The plan has no configuration block");
  });

  it("caps the rows and counts the rest", () => {
    const many = manifest(Array.from({ length: MAX_MODULE_ROWS + 500 }, (_, i) => [`m${String(i).padStart(5, "0")}`, "./m"] as const));
    const ws2 = build(plan([]), { manifest: many });
    expect(ws2.modules!.rows).toHaveLength(2_000);
    expect(ws2.modules!.total).toBe(2_500);
    expect(panel(render(ws2))).toContain("Showing 2,000 of 2,500 rows, in module path order; the rest are only counted.");
  });

  it("lists parents before their children", () => {
    const tree = build(plan([], configuration({ b: { source: "./b" }, a: { source: "./a", calls: { z: { source: "./z" } } }, "a-b": { source: "./x" } })), {
      manifest: manifest([["a.z", "./z"], ["b", "./b"], ["a", "./a"], ["a-b", "./x"]]),
    });
    expect(tree.modules!.rows.map((r) => r.key)).toEqual(["a", "a.z", "a-b", "b"]);
  });
});

describe("entries that are not module calls: terraform test runs, and keys that are not call names", () => {
  // Keys terraform init (1.17.2) wrote for `run { module { source = … } }`
  // blocks of main.tftest.hcl, tests/my-feature.v2.tftest.hcl and
  // tests/01_basic.tftest.hcl: `test.<directory, / as .>.<file>.<run>`.
  const TEST_KEYS = ["test.main.init_stuff", "test.tests.my-feature.v2.setup", "test.tests.01_basic.setup"] as const;
  const config = configuration({ main: { source: "./modules/m" }, app: { source: "./modules/app" } });
  const head = () => manifest([["main", "./modules/m"], ["app", "./modules/app"], ...TEST_KEYS.map((key) => [key, "./modules/m"] as const)]);
  const NOTE_3 = '<div class="banner">3 <code>modules.json</code> entries with <code>test.…</code> keys left out (written for <code>terraform test</code> runs).</div>';
  const realPlan = () => fixture("plan-terraform-test.json");
  const realManifest = () => parseManifest(readFileSync(join(FIXTURES, "modules-terraform-test.json"), "utf8"), "fixture");

  it("leaves out the three real test keys, counts them, and makes up no address for them", () => {
    const ws = build(plan([resource("module.main.null_resource.x")], config), { manifest: head() });
    expect(ws.modules!.rows.map((r) => r.key)).toEqual(["app", "main"]);
    expect(ws.modules).toMatchObject({ total: 2, testEntries: 3 });
    expect(ws.modules!.oddEntries).toBeUndefined();
    expect(JSON.stringify(ws.modules)).not.toMatch(/01_basic|my-feature|init_stuff/);
    const html = render(ws);
    const p = panel(html);
    expect(p).not.toContain("module.test");
    expect(p).toContain(NOTE_3);
    expect(p).toContain("<h2>Modules (2)</h2>");
    expect(p).toContain('<p class="mt-sum"><b>2</b> modules: 2 local</p>');
    expect(tabCount(html)).toBe(2);
    expect(p).toMatch(/data-mf-f="all"[^>]*>All<span class="n">2<\/span>/);
  });

  it("does not fail the run on test.tests.01_basic.setup, read from disk as the CLI reads it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tf-diff-viz-modules-test-"));
    try {
      const file = join(dir, "modules.json");
      writeFileSync(file, manifestText([["main", "./modules/m"], ["test.tests.01_basic.setup", "./modules/m"]]));
      const read = await readManifest(file, "--modules");
      const ws = build(plan([], config), { manifest: read });
      expect(ws.modules!.rows.map((r) => r.key)).toEqual(["app", "main"]);
      expect(ws.modules!.testEntries).toBe(1);
      expect(panel(render(ws))).toContain(
        '<div class="banner">1 <code>modules.json</code> entry with a <code>test.…</code> key left out (written for <code>terraform test</code> runs).</div>',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lists a root module call genuinely named test and its nested calls, from a real terraform init", () => {
    // main.tf calls module "test" (./modules/t, which calls main and init_stuff);
    // tests/01_basic.tftest.hcl runs ./modules/t too, so init wrote its nested calls under the run.
    const ws = build(realPlan(), { manifest: realManifest() });
    expect(ws.modules!.rows.map((r) => r.key)).toEqual(["main", "test", "test.init_stuff", "test.main"]);
    expect(ws.modules).toMatchObject({ total: 4, testEntries: 5, configuration: true });
    expect(rowOf(ws, "test.main")).toMatchObject({ installed: { source: "../m" }, call: { source: "../m" }, changing: { create: 1 } });
    expect(rowOf(ws, "test").changing.create).toBe(2);
    const p = panel(render(ws));
    expect(p).toContain('<span class="mr-own">module.main</span>');
    expect(p).toMatch(/<span class="mr-anc">module\.test\.<\/span><span class="mr-own">module\.init_stuff<\/span>/);
    expect(p).not.toMatch(/module\.tests|01_basic|my-feature|module\.test\.module\.main\.module\.init_stuff/);
    expect(p).toContain('<div class="banner">5 <code>modules.json</code> entries with <code>test.…</code> keys left out (written for <code>terraform test</code> runs).</div>');
  });

  it("leaves out every test. key when the plan has no configuration block, and says why", () => {
    const ws = build({ ...realPlan(), configuration: undefined }, { manifest: realManifest() });
    // `test` alone is call names, and not a test key.
    expect(ws.modules!.rows.map((r) => r.key)).toEqual(["main", "test"]);
    expect(ws.modules).toMatchObject({ total: 2, testEntries: 7, configuration: false });
    const p = panel(render(ws));
    expect(p).toContain(
      "Without the plan&#39;s configuration, entries whose key starts with <code>test.</code> are left out: <code>terraform init</code> writes those for <code>terraform test</code> runs, and a module call named <code>test</code> cannot be told from them.",
    );
    expect(p).toContain('<div class="banner">7 <code>modules.json</code> entries with <code>test.…</code> keys left out (written for <code>terraform test</code> runs).</div>');
  });

  it("leaves out and counts keys that are not module call names, escaped in no row", () => {
    const odd = ["module.a[0]", "a b", "1a", '<img src=x onerror="alert(1)">'];
    const ws = build(plan([], configuration({ a: { source: "./a" } })), { manifest: manifest([["a", "./a"], ...odd.map((key) => [key, "./x"] as const)]) });
    expect(ws.modules!.rows.map((r) => r.key)).toEqual(["a"]);
    expect(ws.modules).toMatchObject({ total: 1, oddEntries: 4 });
    expect(ws.modules!.testEntries).toBeUndefined();
    const html = render(ws);
    expect(html).not.toMatch(/onerror|module\.1a|a b/);
    expect(panel(html)).toContain('<div class="banner">4 <code>modules.json</code> entries left out: their keys are not module call names joined by dots.</div>');
    const one = build(plan([]), { manifest: manifest([["a", "./a"], ["a.", "./x"]]) });
    expect(panel(render(one))).toContain('<div class="banner">1 <code>modules.json</code> entry left out: its key is not module call names joined by dots.</div>');
  });

  it("says nothing of entries left out when there are none", () => {
    const p = panel(render(build(plan([], config), { manifest: manifest([["main", "./modules/m"]]) })));
    expect(p).not.toMatch(/left out \(|left out: (its|their) key/);
  });

  it("leaves the base file's test and odd keys out without a count, never as removed", () => {
    const ws = build(plan([], config), {
      manifest: manifest([["main", "./modules/m"], ["app", "./modules/app"]]),
      base: manifest([["main", "./modules/m"], ["app", "./modules/app"], ...TEST_KEYS.map((key) => [key, "./modules/m"] as const), ["a b", "./x"]]),
    });
    expect(ws.modules!.rows.map((r) => [r.key, r.status])).toEqual([
      ["app", "same"],
      ["main", "same"],
    ]);
    expect(ws.modules!.testEntries).toBeUndefined();
    expect(ws.modules!.oddEntries).toBeUndefined();
    expect(ws.modules!.baseOnly).toBeUndefined();
    const html = render(ws);
    const p = panel(html);
    expect(p).toContain('<p class="mt-sum"><b>2</b> modules: 2 local · <b>0</b> changed vs base, 0 major version changes</p>');
    expect(p).not.toContain("mb-removed");
    expect(p).toMatch(/data-mf-f="changed"[^>]*>Changed vs base<span class="n">0<\/span>/);
    expect(tabCount(html)).toBe(2);
    // A base key under a root call named test is an ordinary row.
    const named = build(plan([], configuration({ test: { source: "./t", calls: { main: { source: "../m" } } } })), {
      manifest: manifest([["test", "./t"]]),
      base: manifest([["test", "./t"], ["test.main", "../m"], ["test.tests.01_basic.setup", "./t"]]),
    });
    expect(named.modules!.rows.map((r) => r.key)).toEqual(["test", "test.main"]);
    expect(rowOf(named, "test.main")).toMatchObject({ call: { source: "../m" }, base: { source: "../m" } });
    expect(rowOf(named, "test.main").status).toBeUndefined();
  });

  it("round-trips the counts through a model, and reads hostile counts as none", () => {
    const ws = build(realPlan(), { manifest: realManifest() });
    const back = sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws)));
    expect(back.modules).toEqual(ws.modules);
    expect(back.modules!.testEntries).toBe(5);
    for (const hostile of [-1, 1.5, "3", 1e300, MAX_MANIFEST_ENTRIES + 1, 2 ** 53, null, true, {}, [], "<b>x</b>"]) {
      const model = JSON.parse(JSON.stringify(ws));
      model.modules.testEntries = hostile;
      model.modules.oddEntries = hostile;
      const rebuilt = sanitizeWorkspaceReport(model).modules!;
      expect(rebuilt.testEntries, JSON.stringify(hostile)).toBeUndefined();
      expect(rebuilt.oddEntries, JSON.stringify(hostile)).toBeUndefined();
      expect(panel(renderHtml(report(sanitizeWorkspaceReport(model))))).not.toMatch(/left out \(|<b>x<\/b>/);
    }
    const max = JSON.parse(JSON.stringify(ws));
    max.modules.oddEntries = MAX_MANIFEST_ENTRIES;
    expect(sanitizeWorkspaceReport(max).modules!.oddEntries).toBe(MAX_MANIFEST_ENTRIES);
  });

  it("drops a model's row keyed test. that no configuration call backs, as a fresh plan never writes one", () => {
    const model = JSON.parse(JSON.stringify(build(plan([]))));
    model.modules = {
      rows: [
        { key: "test.main.init_stuff", installed: { source: "./m" } },
        { key: "test.main", installed: { source: "../m" }, call: { source: "../m" } },
        { key: "test", installed: { source: "./t" } },
      ],
      total: 3,
      base: false,
      configuration: true,
    };
    expect(sanitizeWorkspaceReport(model).modules!.rows.map((r) => r.key)).toEqual(["test", "test.main"]);
  });
});

describe("the Modules tab", () => {
  const fx = () => build(fixture("plan-multi-provider.json"), {
    manifest: parseManifest(readFileSync(join(FIXTURES, "modules-multi-provider.json"), "utf8"), "m"),
    base: parseManifest(readFileSync(join(FIXTURES, "modules-multi-provider-base.json"), "utf8"), "b"),
  });

  it("is absent, byte for byte, without a modules.json", () => {
    const p = fixture("plan-multi-provider.json");
    const without = build(p);
    expect("modules" in without).toBe(false);
    expect(JSON.stringify(without)).not.toContain('"modules"');
    const html = render(without);
    expect(html).not.toContain('data-tab="modules"');
    expect(html).not.toContain("mt-");
    expect(html).toContain(`<style>${STYLESHEET}</style>`);
    expect(html).toContain(`<script>${CLIENT_SCRIPT}</script>`);
    expect(html).not.toContain(MODULES_STYLESHEET.slice(0, 200));
  });

  it("does not appear from the plan's module calls alone, nor with no module at all", () => {
    expect(render(build(fixture("plan-multi-provider.json")))).not.toContain("Modules<span");
    const empty = build(plan([]), { manifest: manifest([]) });
    expect(empty.modules!.total).toBe(0);
    const html = render(empty);
    expect(html).not.toContain('data-tab="modules"');
    expect(html).toContain(`<style>${STYLESHEET}</style>`);
  });

  it("brings its own rules and script only with the tab, still one of each under the policy", () => {
    const html = render(fx());
    expect(html).toContain(`<style>${STYLESHEET}${MODULES_STYLESHEET}</style>`);
    expect(html).toContain(`<script>${CLIENT_SCRIPT_MODULES}</script>`);
    expect(html.match(/<style>/g)).toHaveLength(1);
    expect(html.match(/<script>/g)).toHaveLength(1);
    expect(CLIENT_SCRIPT_MODULES.startsWith(CLIENT_SCRIPT.slice(0, CLIENT_SCRIPT.indexOf("wireDrift(sections[d]);")))).toBe(true);
    expect(CLIENT_SCRIPT_MODULES).toContain("function wireModules(section)");
    expect(CLIENT_SCRIPT).not.toContain("wireModules");
  });

  it("leaves every other panel and all markdown as they were", () => {
    const withModules = fx();
    const without = build(fixture("plan-multi-provider.json"));
    const strip = (html: string) =>
      html
        .replace(/<style>[^]*?<\/style>/, "")
        .replace(/<script>[^]*?<\/script>/, "")
        .replace(/Content-Security-Policy" content="[^"]*"/, "")
        .replace(/<button type="button" class="tab" role="tab" id="prod--tab-modules"[^]*?<\/button>/, "")
        .replace(panel(render(withModules)), "");
    const a = render(withModules);
    expect(panel(a)).not.toBe("");
    expect(strip(a)).toBe(strip(render(without)));
    expect(renderComment(report(withModules)).body).toBe(renderComment(report(without)).body);
    expect(renderJobSummary(report(withModules))).toBe(renderJobSummary(report(without)));
    expect(renderCheckOutput(withModules)).toEqual(renderCheckOutput(without));
  });

  it("is a real table with headers, a label and the tree read out", () => {
    const html = panel(render(fx()));
    expect(html).toContain('<table class="mt-table">');
    expect(html).toMatch(/<caption class="sr">Modules of prod<\/caption>/);
    for (const head of ["Module", "Source", "Constraint", "Version", "On base", "Resources changing"]) expect(html).toContain(`<th scope="col">${head}</th>`);
    expect(html.match(/<th scope="row"/g)).toHaveLength(fx().modules!.rows.length);
    // The nested row reads its whole address; the tree only hides the parent part visually.
    expect(html).toMatch(/<span class="mr-anc">module\.dns\.<\/span><span class="mr-own">module\.records<\/span>/);
    expect(html).toContain('<div class="mt-scroll" role="region" tabindex="0" aria-label="Modules of prod">');
  });

  it("gives each row its filter tokens and each filter its count", () => {
    const ws = fx();
    const html = panel(render(ws));
    expect(html).toMatch(/data-mf-f="all"[^>]*>All<span class="n">7<\/span>/);
    expect(html).toMatch(/data-mf-f="changed"[^>]*>Changed vs base<span class="n">5<\/span>/);
    expect(html).toMatch(/data-mf-f="major"[^>]*>Major<span class="n">1<\/span>/);
    expect(html).toMatch(/data-mf-f="unversioned"[^>]*>No version<span class="n">4<\/span>/);
    expect(html).not.toMatch(/not versioned/i);
    expect(html).toMatch(/data-mv="tree" aria-pressed="true"/);
  });

  it("shows the major-version banner only for a major change against a base", () => {
    const html = panel(render(fx()));
    expect(html).toContain('<div class="banner danger mt-major">');
    expect(html).toContain("<strong>Major version change</strong>");
    expect(html).toMatch(/module\.dns<\/code>.*2\.4\.0.*3\.1\.2.*major/);
    // Open in Changes lands on the module's group in the Changes tab.
    expect(html).toContain('href="#prod/changes/prod--group-module.dns"');
    const minor = build(plan([], configuration({ a: { source: "hashicorp/a/aws" } })), {
      manifest: manifest([["a", "hashicorp/a/aws", "1.3.0"]]),
      base: manifest([["a", "hashicorp/a/aws", "1.2.0"]]),
    });
    expect(panel(render(minor))).not.toContain("mt-major");
    const down = build(plan([], configuration({ a: { source: "hashicorp/a/aws" } })), {
      manifest: manifest([["a", "hashicorp/a/aws", "1.0.0"]]),
      base: manifest([["a", "hashicorp/a/aws", "2.0.0"]]),
    });
    // A major version change down is one too, and says so.
    expect(panel(render(down))).toContain("mt-major");
    expect(panel(render(down))).toContain('<span class="mb mb-major-down">major down</span>');
    const unparsed = build(plan([], configuration({ a: { source: "hashicorp/a/aws" } })), {
      manifest: manifest([["a", "hashicorp/a/aws", "2.0"]]),
      base: manifest([["a", "hashicorp/a/aws", "1.0"]]),
    });
    expect(rowOf(unparsed, "a")).toMatchObject({ status: "version-changed" });
    expect(rowOf(unparsed, "a").bump).toBeUndefined();
    expect(panel(render(unparsed))).not.toContain("mt-major");
    // Without a base, nothing is compared, so there is no banner.
    const alone = build(plan([], configuration({ a: { source: "hashicorp/a/aws" } })), { manifest: manifest([["a", "hashicorp/a/aws", "9.0.0"]]) });
    expect(panel(render(alone))).not.toContain("mt-major");
  });

  it("counts the plan's modules in the tab, heading and summary, and the rows only in base apart", () => {
    const html = render(fx());
    const p = panel(html);
    expect(tabCount(html)).toBe(6);
    expect(p).toContain("<h2>Modules (6)</h2>");
    expect(p).toContain('<p class="mt-sum"><b>6</b> modules: 2 registry · 1 git · 3 local, and 1 only in base · <b>5</b> changed vs base, 1 major version change</p>');
    // All lists the row only in base too, as removed, and so does Changed vs base.
    expect(p).toMatch(/data-mf-f="all"[^>]*>All<span class="n">7<\/span>/);
    expect(p).toMatch(/<tr class="mr" data-mf="changed"><th scope="row" class="mr-mod"><span class="mr-addr"><span class="mr-anc"><\/span><span class="mr-own">module\.legacy_vpn<\/span><\/span><span class="mr-note">only in the base modules\.json<\/span><\/th>/);
    expect(rowOf(fx(), "legacy_vpn").status).toBe("removed");
    expect(fx().modules).toMatchObject({ total: 7, baseOnly: 1 });
  });

  it("still has the tab when its only rows are only in base, counting 0 modules", () => {
    const ws = build(plan([]), { manifest: manifest([]), base: manifest([["gone", "registry.terraform.io/acme/gone/aws", "1.0.0"]]) });
    expect(ws.modules).toMatchObject({ total: 1, baseOnly: 1 });
    const html = render(ws);
    const p = panel(html);
    expect(tabCount(html)).toBe(0);
    expect(p).toContain("<h2>Modules (0)</h2>");
    expect(p).toContain('<p class="mt-sum"><b>0</b> modules, and 1 only in base · <b>1</b> changed vs base, 0 major version changes</p>');
    expect(p).toMatch(/data-mf-f="all"[^>]*>All<span class="n">1<\/span>/);
    expect(p).toMatch(/data-mf-f="changed"[^>]*>Changed vs base<span class="n">1<\/span>/);
    expect(p).toContain('<span class="mb mb-removed">removed</span>');
  });

  it("counts the rows only in base past the cut of a long list, and believes a model only within bounds", () => {
    const heads = Array.from({ length: MAX_MODULE_ROWS + 500 }, (_, i) => [`m${String(i).padStart(5, "0")}`, "./m"] as const);
    const ws = build(plan([]), { manifest: manifest(heads), base: manifest([...heads, ...Array.from({ length: 10 }, (_, i) => [`z${i}`, "./z"] as const)]) });
    expect(ws.modules).toMatchObject({ total: 2_510, baseOnly: 10 });
    expect(ws.modules!.rows).toHaveLength(MAX_MODULE_ROWS);
    const html = render(ws);
    expect(tabCount(html)).toBe(2_500);
    expect(panel(html)).toContain('<p class="mt-sum"><b>2,500</b> modules; of the 2,000 listed: 2,000 local, and 10 only in base · <b>0</b> changed vs base, 0 major version changes</p>');
    expect(panel(html)).toContain("Showing 2,000 of 2,510 rows, in module path order; the rest are only counted.");
    expect(sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws))).modules).toEqual(ws.modules);
    const claim = (baseOnly: unknown, model = JSON.parse(JSON.stringify(ws))) => {
      model.modules.baseOnly = baseOnly;
      return sanitizeWorkspaceReport(model).modules!.baseOnly;
    };
    // No more than the rows the model only counts.
    expect(claim(1e9)).toBe(510);
    expect(claim(-5)).toBeUndefined();
    expect(claim("10")).toBeUndefined();
    // A list not cut is counted, whatever the model says.
    const short = JSON.parse(JSON.stringify(fx()));
    expect(claim(5, short)).toBe(1);
  });

  it("says a module has no version in modules.json, a git one pinned by ref included, under No version", () => {
    const source = "git::https://git.example.com/acme/tf-cdn.git?ref=v1.2.0";
    const ws = build(plan([], configuration({ cdn: { source } })), { manifest: manifest([["cdn", source]]) });
    const p = panel(render(ws));
    expect(p).toContain('<td class="mr-v"><span class="mr-none">no version in modules.json</span></td>');
    expect(p).toContain('<span class="mr-ref">ref <code>v1.2.0</code></span>');
    expect(p).toMatch(/data-mf-f="unversioned"[^>]*>No version<span class="n">1<\/span>/);
    expect(p).toContain(
      "<b>Version:</b> <code>modules.json</code>&#39;s <code>Version</code> for the key, as written, or no version in modules.json when its entry has none. No version lists those modules; a git source&#39;s <code>ref</code> is not a <code>Version</code>.",
    );
    expect(p).not.toMatch(/not versioned/i);
  });

  it("names at most BANNER_ROWS majors in the banner", () => {
    const keys = Array.from({ length: BANNER_ROWS + 2 }, (_, i) => `m${i}`);
    const ws = build(plan([]), {
      manifest: manifest(keys.map((k) => [k, `hashicorp/${k}/aws`, "2.0.0"] as const)),
      base: manifest(keys.map((k) => [k, `hashicorp/${k}/aws`, "1.0.0"] as const)),
    });
    const html = panel(render(ws));
    expect(html).toContain("7 major version changes");
    expect(html.match(/<li><code class="mt-addr">/g)).toHaveLength(5);
    expect(html).toContain("2 more in the table, marked major.");
  });
});

describe("registry links", () => {
  const entry = (source: string, version?: string) => ({ source, ...(version !== undefined ? { version } : {}) });

  it("are built from modules.json's own Source and Version, only on registry.terraform.io", () => {
    expect(registryUrl(entry("registry.terraform.io/hashicorp/consul/aws", "0.1.0"))).toBe("https://registry.terraform.io/modules/hashicorp/consul/aws/0.1.0");
    expect(registryUrl(entry("registry.terraform.io/terraform-aws-modules/eks/aws", "20.8.4-rc.1"))).toBe(
      "https://registry.terraform.io/modules/terraform-aws-modules/eks/aws/20.8.4-rc.1",
    );
    // The registry's version URLs carry no v.
    expect(registryUrl(entry("registry.terraform.io/hashicorp/consul/aws", "v1.2.3"))).toBe("https://registry.terraform.io/modules/hashicorp/consul/aws/1.2.3");
    expect(registryUrl(undefined)).toBeUndefined();
    for (const source of [
      // OpenTofu writes its own registry's host; its pages are not made up here.
      "registry.opentofu.org/hashicorp/consul/aws",
      // A host-less source is how the configuration writes it, never modules.json.
      "hashicorp/consul/aws",
      "app.terraform.io/acme/vpc/aws",
      "registry.terraform.io:443/hashicorp/consul/aws",
      "Registry.Terraform.io/hashicorp/consul/aws",
      "registry.terraform.io.evil.example/hashicorp/consul/aws",
      "evil.example/registry.terraform.io/consul/aws",
      "registry.terraform.io/hashicorp/consul/aws//modules/x",
      "registry.terraform.io/hashicorp/consul/aws/extra",
      "registry.terraform.io/hashicorp/consul",
      "registry.terraform.io/hashicorp/con sul/aws",
      'registry.terraform.io/hashicorp/c"onsul/aws',
      "registry.terraform.io/hashicorp/consul/AWS",
      "registry.terraform.io/hashicorp/consul/aws?x=1",
      "registry.terraform.io/../consul/aws",
      "git::https://registry.terraform.io/x.git",
      "./registry.terraform.io/a/b",
      "javascript:alert(1)//a/b",
    ]) {
      expect(registryUrl(entry(source, "1.0.0")), source).toBeUndefined();
    }
    for (const version of ["1.0", "latest", "1.0.0/../../x", "1.0.0?x", "", "01.0.0", undefined]) {
      expect(registryUrl(entry("registry.terraform.io/hashicorp/consul/aws", version)), String(version)).toBeUndefined();
    }
  });

  /** The banner of a major change from 1.0.0 to 2.0.0, with the configuration's and modules.json's sources given apart. */
  const banner = (installed: string, call: string | undefined) =>
    panel(
      render(
        build(plan([], call === undefined ? undefined : configuration({ a: { source: call } })), {
          manifest: manifest([["a", installed, "2.0.0"]]),
          base: manifest([["a", installed, "1.0.0"]]),
        }),
      ),
    );

  it("appear in the banner for a source terraform wrote, escaped, and follow modules.json over the configuration", () => {
    const terraform = banner("registry.terraform.io/hashicorp/consul/aws", "hashicorp/consul/aws");
    expect(terraform).toContain("mt-major");
    expect(terraform).toContain('<a class="icon-btn" href="https://registry.terraform.io/modules/hashicorp/consul/aws/2.0.0" rel="noopener noreferrer">Registry page');
    // The configuration names one module, modules.json another: the link is to what was installed.
    const other = banner("registry.terraform.io/acme/other/aws", "hashicorp/consul/aws");
    expect(other).toContain('href="https://registry.terraform.io/modules/acme/other/aws/2.0.0"');
    expect(other).not.toContain("hashicorp/consul/aws/2.0.0");
    // No configuration block: the link comes from modules.json all the same.
    expect(banner("registry.terraform.io/hashicorp/consul/aws", undefined)).toContain('href="https://registry.terraform.io/modules/hashicorp/consul/aws/2.0.0"');
  });

  it("are not drawn for OpenTofu's registry, another host, a subdirectory or a host-less Source", () => {
    for (const installed of [
      "registry.opentofu.org/hashicorp/consul/aws",
      "app.terraform.io/acme/vpc/aws",
      "registry.terraform.io/hashicorp/consul/aws//modules/x",
      "hashicorp/consul/aws",
    ]) {
      const html = banner(installed, "hashicorp/consul/aws");
      expect(html, installed).toContain("mt-major");
      expect(html, installed).not.toContain('href="https://registry');
      expect(html, installed).not.toContain("Registry page<");
    }
  });
});

describe("validate: a model's Modules block, rebuilt", () => {
  const original = () => {
    const { manifest: m, base: b } = largePlanModules();
    return build(generateLargePlan(), { manifest: parseManifest(JSON.stringify(m), "m"), base: parseManifest(JSON.stringify(b), "b") });
  };

  it("round-trips a fresh model unchanged", () => {
    const ws = original();
    const back = sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws)));
    expect(back.modules).toEqual(ws.modules);
    expect(renderHtml(report(back))).toBe(renderHtml(report(ws)));
  });

  it("works out every status, class, form, ref and count again, never taken as stated", () => {
    const ws = original();
    const model = JSON.parse(JSON.stringify(ws));
    const eks = model.modules.rows.find((r: Obj) => r["key"] === "eks");
    Object.assign(eks, { status: "same", bump: "patch", form: "local", ref: "v9", changing: { create: 0, update: 0, replace: 0, delete: 0, forget: 0 } });
    const net = model.modules.rows.find((r: Obj) => r["key"] === "network");
    Object.assign(net, { status: "same", bump: undefined });
    const back = sanitizeWorkspaceReport(model);
    expect(back.modules!.rows.find((r) => r.key === "eks")).toEqual(ws.modules!.rows.find((r) => r.key === "eks"));
    expect(back.modules!.rows.find((r) => r.key === "eks")).toMatchObject({ status: "version-changed", bump: "major", form: "registry" });
    expect(back.modules!.rows.find((r) => r.key === "eks")!.changing.update).toBeGreaterThan(0);
    expect(back.modules!.rows.find((r) => r.key === "network")).toMatchObject({ status: "version-changed", bump: "minor" });
  });

  it("drops stored links, Dir and any field it does not know", () => {
    const ws = original();
    const model = JSON.parse(JSON.stringify(ws));
    model.modules.rows[0].url = "javascript:alert(1)";
    model.modules.rows[0].registryUrl = "https://evil.example/";
    model.modules.rows[0].installed.Dir = "/home/runner/work/secret";
    model.modules.rows[0].installed.dir = "/home/runner/work/secret";
    model.modules.url = "https://evil.example/";
    const back = sanitizeWorkspaceReport(model);
    const text = JSON.stringify(back.modules);
    expect(text).not.toMatch(/evil|javascript|secret|"Dir"|"dir"|"url"/);
    expect(renderHtml(report(back))).not.toMatch(/evil\.example|javascript:alert/);
  });

  it("drops rows the report action could not have written, and caps the rest", () => {
    const rows = [
      { key: "module.x[0]", installed: { source: "./x" } },
      { key: "a.", installed: { source: "./x" } },
      { key: "a b", installed: { source: "./x" } },
      { key: "ok", installed: { source: "./ok" } },
      { key: "ok", installed: { source: "./dup" } },
      { key: "num", installed: { source: 1 } },
      { key: "long", installed: { source: "x".repeat(MAX_STRING + 1) } },
      { key: "ver", installed: { source: "a/b/c", version: "1".repeat(MAX_VERSION_CHARS + 1) } },
      { key: "nothing" },
      { key: "__proto__", installed: { source: "./p" } },
      ...Array.from({ length: MAX_MODULE_ROWS * 100 }, (_, i) => ({ key: `z${i}`, installed: { source: "./z" } })),
    ];
    const model = JSON.parse(JSON.stringify(build(plan([]))));
    model.modules = { rows, total: 3, base: false, configuration: false };
    const back = sanitizeWorkspaceReport(model);
    expect(back.modules!.rows.slice(0, 2).map((r) => r.key)).toEqual(["__proto__", "ok"]);
    expect(back.modules!.rows.find((r) => r.key === "ok")!.installed).toEqual({ source: "./ok" });
    expect(back.modules!.rows.length).toBeLessThanOrEqual(MAX_MODULE_ROWS);
    expect(back.modules!.total).toBe(rows.length);
    expect(({} as Obj)["source"]).toBeUndefined();
  });

  it("believes a model's total only for a list as long as the cap", () => {
    const model = JSON.parse(JSON.stringify(build(plan([]))));
    model.modules = { rows: [{ key: "a", installed: { source: "./a" } }], total: 999, base: false, configuration: false };
    expect(sanitizeWorkspaceReport(model).modules!.total).toBe(1);
    const many = build(plan([]), { manifest: manifest(Array.from({ length: MAX_MODULE_ROWS + 7 }, (_, i) => [`m${i}`, "./m"] as const)) });
    expect(many.modules!.total).toBe(2_007);
    expect(sanitizeWorkspaceReport(JSON.parse(JSON.stringify(many))).modules).toEqual(many.modules);
  });

  it("drops a base side when the model says there is no base", () => {
    const model = JSON.parse(JSON.stringify(build(plan([]))));
    model.modules = { rows: [{ key: "a", installed: { source: "x/y/z", version: "2.0.0" }, base: { source: "x/y/z", version: "1.0.0" }, status: "version-changed", bump: "major" }], total: 1, base: false, configuration: true };
    const row = sanitizeWorkspaceReport(model).modules!.rows[0]!;
    expect(row.base).toBeUndefined();
    expect(row.status).toBeUndefined();
    expect(row.bump).toBeUndefined();
  });

  it("is absent from a model that has none", () => {
    expect("modules" in sanitizeWorkspaceReport(JSON.parse(JSON.stringify(build(plan([])))))).toBe(false);
    const model = JSON.parse(JSON.stringify(build(plan([]))));
    model.modules = "x";
    expect("modules" in sanitizeWorkspaceReport(model)).toBe(false);
  });
});

describe("page budget", () => {
  it("has its own, shared fairly between workspaces", () => {
    expect(MODULES_PAGE_CHARS).toBe(4_000_000);
    expect(modulesPageBudget(1)).toMatchObject({ chars: 4_000_000 });
    expect(modulesPageBudget(4)).toMatchObject({ chars: 4_000_000 });
  });

  it("keeps 2,000 rows with long sources bounded, and says what it did not draw", () => {
    const long = (i: number) => `git::https://example.com/${"x".repeat(MAX_STRING - 40)}${i}.git?ref=v1`;
    const keys = Array.from({ length: MAX_MODULE_ROWS }, (_, i) => `m${String(i).padStart(4, "0")}`);
    const started = performance.now();
    const ws = build(plan([], configuration(Object.fromEntries(keys.map((k, i) => [k, { source: long(i), version_constraint: "~> " + "9".repeat(200) }])))), {
      manifest: manifest(keys.map((k, i) => [k, long(i)] as const)),
      base: manifest(keys.map((k, i) => [k, long(i + 1)] as const)),
    });
    const html = render(ws);
    const elapsed = performance.now() - started;
    const p = panel(html);
    expect(p.length).toBeLessThan(MODULES_PAGE_CHARS + 200_000);
    expect(p).toMatch(/more module rows? not drawn/);
    expect(elapsed).toBeLessThan(5_000);
  });

  it("splits between two workspaces with modules", () => {
    const keys = Array.from({ length: MAX_MODULE_ROWS }, (_, i) => `m${i}`);
    const make = (label: string) =>
      parsePlan(plan([]), { label, now: NOW, modules: { manifest: manifest(keys.map((k) => [k, `git::https://example.com/${"y".repeat(3_000)}${k}.git`] as const)) } });
    const html = renderHtml(report(make("a"), make("b")));
    const [a, b] = [panel(html, "a"), panel(html, "b")];
    expect(a.length + b.length).toBeLessThan(MODULES_PAGE_CHARS + 400_000);
    expect(a.length).toBeGreaterThan(MODULES_PAGE_CHARS / 2 - 400_000);
    expect(b.length).toBeGreaterThan(MODULES_PAGE_CHARS / 2 - 400_000);
  });
});

