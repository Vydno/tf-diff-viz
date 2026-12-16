import { describe, expect, it } from "vitest";
import { generateLargePlan } from "../scripts/gen-large-plan";
import { jsonBytes, jsonCount, jsonKind, pruneUnknown, shapeOf, shortType, typeText } from "../src/core/outputs";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { STRUCTURE_KEYS, UNCHANGED_NAMES } from "../src/core/render/outputs";
import { MAX_TYPE_CHARS, MAX_UNCHANGED_OUTPUTS, addCounts, emptyCounts, type AggregateReport, type JsonValue, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";

type Obj = Record<string, unknown>;

const change = (before: unknown, after: unknown, extra: Obj = {}): Obj => ({
  actions: before === null ? ["create"] : after === null ? ["delete"] : ["update"],
  before,
  after,
  after_unknown: false,
  before_sensitive: false,
  after_sensitive: false,
  ...extra,
});
const same = (value: unknown, extra: Obj = {}): Obj => ({ ...change(value, value, extra), actions: ["no-op"] });

function plan(outputs: Obj, planned: Obj = {}, prior: Obj = {}): Obj {
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: [],
    output_changes: outputs,
    planned_values: { outputs: planned },
    prior_state: { values: { outputs: prior } },
  };
}

const ws = (outputs: Obj, planned: Obj = {}, prior: Obj = {}) => parsePlan(plan(outputs, planned, prior), { label: "prod" });

function report(...workspaces: WorkspaceReport[]): AggregateReport {
  return {
    schema: workspaces[0]!.schema,
    generatedAt: "2026-12-13T00:00:00Z",
    workspaces,
    counts: workspaces.reduce((acc, w) => addCounts(acc, w.counts), emptyCounts()),
    meta: {},
  };
}

/** The Outputs panel of a workspace, as rendered. */
function panel(html: string, slug = "prod"): string {
  const start = html.indexOf(`id="${slug}--panel-outputs"`);
  if (start === -1) return "";
  // Up to the next tab's panel, or the end of the document's main element.
  const end = html.indexOf('<div class="tabpanel"', start);
  return html.slice(start, end === -1 ? html.indexOf("</main>", start) : end);
}

const render = (w: WorkspaceReport) => panel(renderHtml(report(w)), w.slug);
const rows = (html: string) => [...html.matchAll(/<tr class="or"[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[0]);
// A changed output's name links to its detail; one left alone has no detail, so its row carries the id.
const rowOf = (html: string, name: string) =>
  rows(html).find((r) => r.includes(`>${name}</a>`) || r.includes(`<span class="or-nm">${name}</span>`)) ?? "";
const rowName = (r: string) => /(?:data-od|id)="prod--output-(\w+)"/.exec(r)![1];
const text = (html: string) => html.replace(/<span class="sr">[^<]*<\/span>/g, "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
const cell = (row: string, cls: string) => text(new RegExp(`<t[dh][^>]*class="${cls}"[^>]*>([\\s\\S]*?)</t[dh]>`).exec(row)?.[1] ?? "");
const detail = (html: string, slug: string, name: string) => {
  const at = html.indexOf(`<section class="od" id="${slug}--output-${name}"`);
  return at === -1 ? "" : html.slice(at, html.indexOf("</section>", at));
};

/* ------------------------------------------------------------------ */

describe("facts about an output's value", () => {
  it("measures the size as JSON.stringify writes it, in UTF-8 bytes", () => {
    const values: JsonValue[] = [
      "",
      "plain",
      'quote " and \\ backslash',
      "tab\tnewline\n\u0001control",
      "naïve € 😀",
      "\ud800 lone surrogate",
      0,
      -0,
      1.5e300,
      12345678901234567890,
      true,
      null,
      [],
      {},
      { b: [1, { c: "ü" }], a: null },
    ];
    for (const value of values) expect(jsonBytes(value), JSON.stringify(value)).toBe(Buffer.byteLength(JSON.stringify(value), "utf8"));
  });

  it("names what JSON shows a value to be", () => {
    expect([jsonKind({}), jsonKind([]), jsonKind("x"), jsonKind(1), jsonKind(false), jsonKind(null)]).toEqual(["object", "array", "string", "number", "bool", "null"]);
    expect(jsonCount({ a: 1, b: 2 })).toBe(2);
    expect(jsonCount([1])).toBe(1);
    expect(jsonCount("x")).toBeUndefined();
    expect(shapeOf({ a: 1 })).toBe("JSON object · 1 key");
    expect(shapeOf([1, 2, 3])).toBe("JSON array · 3 items");
    expect(shapeOf("x")).toBe("JSON string");
  });

  it("writes terraform's type in configuration notation", () => {
    expect(typeText("string")).toBe("string");
    expect(typeText(["list", "string"])).toBe("list(string)");
    expect(typeText(["map", ["object", { port: "number", url: "string" }]])).toBe("map(object({ port = number, url = string }))");
    expect(typeText(["tuple", ["string", "bool"]])).toBe("tuple([string, bool])");
    expect(typeText(["object", { "has space": "string" }])).toBe('object({ "has space" = string })');
    expect(typeText(["object", {}])).toBe("object({})");
    expect(typeText("dynamic")).toBe("dynamic");
  });

  it("refuses anything that is not a type, and cuts a long one", () => {
    for (const bad of [undefined, null, 1, "strng", ["list"], ["list", "string", "x"], ["object", []], ["map", "<script>"], {}]) {
      expect(typeText(bad), JSON.stringify(bad)).toBeUndefined();
    }
    let deep: unknown = "string";
    for (let i = 0; i < 100; i++) deep = ["list", deep];
    expect(typeText(deep)).toBeUndefined();
    const wide = ["object", Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`attribute_${i}`, "string"]))];
    const cut = typeText(wide, 100)!;
    expect(cut.length).toBeLessThanOrEqual(100);
    expect(cut.endsWith("…")).toBe(true);
  });

  it("shortens a type to what holds what, leaving out objects' attributes and tuples' elements", () => {
    expect(shortType("map(object({ port = number, url = string }))")).toBe("map(object)");
    expect(shortType("list(tuple([string, object({ a = list(string) })]))")).toBe("list(tuple)");
    expect(shortType('object({ "a ) } ]" = string, "q\\"(" = number })')).toBe("object");
    expect(shortType("object({})")).toBe("object");
    expect(shortType("set(string)")).toBe("set(string)");
    expect(shortType("map(object({ port = number, ur…")).toBe("map(object…");
  });

  it("keeps only the true leaves of after_unknown", () => {
    expect(pruneUnknown(false)).toBeUndefined();
    expect(pruneUnknown(true)).toBe(true);
    expect(pruneUnknown({ a: false, b: [false, true], c: { d: false } })).toEqual({ b: [false, true] });
    expect(pruneUnknown({ a: "true", b: 1 })).toBeUndefined();
  });
});

describe("parsing outputs", () => {
  it("takes terraform's type from planned_values and prior_state", () => {
    const w = ws(
      { tags: change({ a: "1" }, { a: "2" }) },
      { tags: { sensitive: false, type: ["map", "string"], value: { a: "2" } } },
      { tags: { sensitive: false, type: ["map", "number"], value: { a: "1" } } },
    );
    expect(w.outputs[0]).toMatchObject({ type: "map(string)", priorType: "map(number)" });
  });

  it("keeps no type, value or size of a sensitive output, whoever says it is sensitive", () => {
    const w = ws(
      {
        marked: change("a", "b", { after_sensitive: true }),
        leaf: change({ k: "a" }, { k: "b" }, { after_sensitive: { k: true } }),
        planned: change("a", "b"),
      },
      { planned: { sensitive: true, type: "string" }, marked: { sensitive: true, type: "string" } },
    );
    const byName = Object.fromEntries(w.outputs.map((o) => [o.name, o]));
    for (const name of ["marked", "leaf"]) {
      expect(byName[name]).toMatchObject({ sensitive: true });
      expect(byName[name]!.before).toBeUndefined();
      expect(byName[name]!.after).toBeUndefined();
      expect(byName[name]!.type).toBeUndefined();
    }
    // A planned_values mark alone keeps the value out of the type, not out of the diff.
    expect(byName["planned"]!.type).toBeUndefined();
  });

  it("lists the outputs a plan leaves alone by name, type and size only", () => {
    const w = ws(
      { kept: same({ a: [1, 2] }), secret: same("s3cr3t", { after_sensitive: true }), later: same(null, { after_unknown: true }), moved: change("a", "b") },
      { kept: { sensitive: false, type: ["object", { a: ["list", "number"] }] } },
    );
    expect(w.outputs.map((o) => o.name)).toEqual(["moved"]);
    expect(w.unchangedOutputs).toEqual({
      total: 3,
      outputs: [
        { name: "kept", sensitive: false, type: "object({ a = list(number) })", kind: "object", count: 1, size: jsonBytes({ a: [1, 2] }) },
        { name: "later", sensitive: false },
        { name: "secret", sensitive: true },
      ],
    });
    expect(JSON.stringify(w)).not.toContain("s3cr3t");
  });

  it(`stops listing them at ${MAX_UNCHANGED_OUTPUTS}, and says how many there were`, () => {
    const outputs = Object.fromEntries(Array.from({ length: MAX_UNCHANGED_OUTPUTS + 5 }, (_, i) => [`o${String(i).padStart(5, "0")}`, same(i)]));
    const w = ws({ ...outputs, moved: change(1, 2) });
    expect(w.unchangedOutputs!.total).toBe(MAX_UNCHANGED_OUTPUTS + 5);
    expect(w.unchangedOutputs!.outputs).toHaveLength(MAX_UNCHANGED_OUTPUTS);
  });

  it("leaves unchangedOutputs out when there are none", () => {
    expect(ws({ moved: change(1, 2) }).unchangedOutputs).toBeUndefined();
  });
});

describe("a model's outputs, rebuilt", () => {
  it("keeps what the renderer reads, bounded, and drops the rest", () => {
    const w = ws({ moved: change({ a: 1 }, { a: 2 }) }, { moved: { sensitive: false, type: ["map", "number"] } });
    const model = JSON.parse(JSON.stringify(w)) as Obj;
    const outputs = model["outputs"] as Obj[];
    outputs[0]!["type"] = "x".repeat(MAX_TYPE_CHARS + 50);
    outputs[0]!["priorType"] = 42;
    outputs[0]!["afterUnknown"] = { a: true, b: "yes", c: false };
    outputs[0]!["onclick"] = "alert(1)";
    model["unchangedOutputs"] = {
      total: 1e9,
      outputs: [
        // A count belongs to objects and arrays only.
        { name: "a", sensitive: false, kind: "string", size: 12, count: 3, type: "string", extra: 1 },
        { name: "b", sensitive: true, kind: "object", size: 99, type: "map(string)" },
        { name: "c", sensitive: false, kind: "<img>", size: -1, count: 1.5 },
        { name: 5 },
        "not an output",
      ],
    };
    const rebuilt = sanitizeWorkspaceReport(model);
    const o = rebuilt.outputs[0]!;
    expect(o.type!.length).toBeLessThanOrEqual(MAX_TYPE_CHARS);
    expect(o.priorType).toBeUndefined();
    expect(o.afterUnknown).toEqual({ a: true });
    expect(Object.keys(o)).not.toContain("onclick");
    expect(rebuilt.unchangedOutputs!.outputs).toEqual([
      { name: "a", sensitive: false, type: "string", kind: "string", size: 12 },
      { name: "b", sensitive: true },
      { name: "c", sensitive: false },
    ]);
    expect(rebuilt.unchangedOutputs!.total).toBeGreaterThanOrEqual(3);
  });
});

describe("the Outputs table", () => {
  const w = ws(
    {
      tags: change({ a: "1", b: "2", c: "3", gone: "x" }, { a: "1", b: "20", c: "30", added: "y" }),
      ids: change(["a", "b"], ["a", "b", "c", "d"]),
      reordered: change(["a", "b", "c"], ["c", "b", "a", "x"]),
      endpoint: change("old", "new"),
      later: change("old", null, { after_unknown: true, actions: ["update"] }),
      secret: change("p", "q", { before_sensitive: true, after_sensitive: true }),
      fresh: change(null, { a: 1 }),
      dropped: change("bye", null),
      kept: same({ k: "v" }),
      quiet: same("x", { after_sensitive: true }),
    },
    {
      tags: { sensitive: false, type: ["map", "string"] },
      fresh: { sensitive: false, type: ["object", { a: "number" }] },
      kept: { sensitive: false, type: ["map", "string"] },
    },
  );
  const html = render(w);

  it("has a row for each changed output and each one left alone", () => {
    expect(rows(html)).toHaveLength(10);
    expect(rows(html).filter((r) => r.includes('data-noop="1"'))).toHaveLength(2);
    expect(rows(html).filter((r) => r.includes('data-sens="1"')).map(rowName)).toEqual(
      expect.arrayContaining(["secret", "quiet"]),
    );
    expect(html).toContain('data-of="changed" aria-pressed="true">Changed <span class="n">8</span>');
    expect(html).toContain('data-of="all" aria-pressed="false">All <span class="n">10</span>');
  });

  it("orders by size, largest first, with no size last; and ranks name and change for the script", () => {
    const order = rows(html).map(rowName);
    // ids and reordered are both 17 bytes: the name decides.
    expect(order.slice(0, 3)).toEqual(["tags", "ids", "reordered"]);
    expect(order.slice(-3).sort()).toEqual(["later", "quiet", "secret"]);
    const rank = (attr: string) => rows(html).map((r) => Number(new RegExp(`${attr}="(\\d+)"`).exec(r)![1]));
    for (const attr of ["data-rs", "data-rn", "data-rc"]) expect(rank(attr).slice().sort((a, b) => a - b)).toEqual([...Array(10).keys()]);
    const byName = order.slice().sort((a, b) => rank("data-rn")[order.indexOf(a)]! - rank("data-rn")[order.indexOf(b)]!);
    expect(byName).toEqual(order.slice().sort());
    // Deletes first, then updates, creates and the ones left alone.
    const byChange = order.slice().sort((a, b) => rank("data-rc")[order.indexOf(a)]! - rank("data-rc")[order.indexOf(b)]!);
    expect(byChange[0]).toBe("dropped");
    expect(byChange.slice(-2).sort()).toEqual(["kept", "quiet"]);
    expect(html).toMatch(/data-os-col="size" aria-sort="descending"/);
  });

  it("sums up each change in words", () => {
    expect(cell(rowOf(html, "tags"), "or-sum")).toBe("2 keys changed, 1 added, 1 removed");
    expect(cell(rowOf(html, "ids"), "or-sum")).toBe("2 items added at the end");
    expect(cell(rowOf(html, "reordered"), "or-sum")).toBe("2 of 3 positions differ, 1 added at the end");
    expect(cell(rowOf(html, "endpoint"), "or-sum")).toBe('"old" → "new"');
    expect(cell(rowOf(html, "later"), "or-sum")).toBe("→ (known after apply)");
    expect(cell(rowOf(html, "secret"), "or-sum")).toBe("(sensitive value)");
    expect(cell(rowOf(html, "fresh"), "or-sum")).toBe("new output");
    expect(cell(rowOf(html, "kept"), "or-sum")).toBe("no change");
  });

  it("states terraform's type where the plan has it, and what the JSON is otherwise", () => {
    const type = (name: string) => text(/<span class="or-ty">([\s\S]*?)<\/span>/.exec(rowOf(html, name))?.[1] ?? "");
    expect(type("tags")).toBe("map(string)");
    expect(type("fresh")).toBe("object");
    expect(type("ids")).toBe("JSON array · 4 items");
    expect(type("secret")).toBe("sensitive");
    expect(type("later")).toBe("JSON string → (known after apply)");
    expect(type("kept")).toBe("map(string)");
    // The detail spells the type out.
    expect(text(detail(html, "prod", "fresh"))).toContain("object({ a = number })");
  });

  it("gives a size in bytes of JSON, and says why there is none", () => {
    expect(cell(rowOf(html, "endpoint"), "or-size")).toBe(`${jsonBytes("new")} B`);
    expect(rowOf(html, "secret")).toContain("no size: sensitive");
    expect(rowOf(html, "later")).toContain("no size: known after apply");
  });

  it("links each row to its detail in the report's link format", () => {
    expect(rowOf(html, "tags")).toContain('href="#prod/outputs/prod--output-tags"');
  });
});

describe("an output's detail", () => {
  it("draws a key that differs as its row, folds one of several rows open, and lists the unchanged ones on one line", () => {
    const keys = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${String(i).padStart(2, "0")}`, `v${i}`]));
    const w = ws({
      tags: change({ ...keys, gone: "x", nested: { x: 1, y: 2 } }, { ...keys, k03: "changed", added: "y", nested: { x: 10, y: 20 } }),
    });
    const d = detail(render(w), "prod", "tags");
    const structure = d.slice(d.indexOf('class="od-v od-vs"'), d.indexOf('class="od-v od-vr"'));
    const lone = [...structure.matchAll(/<div class="dl dl-(\w+)"><span class="dl-g">([^<]*)<\/span><div class="dl-body"><span class="dl-p">([^<]+)</g)].map(
      (m) => `${m[1]}:${m[2]}${m[3]}`,
    );
    expect(lone.sort()).toEqual(["add:+added", "remove:-gone", "update:~k03"]);
    const folds = [...structure.matchAll(/<details class="nb os-k os-(\w+)" open><summary><span class="os-g">([^<]*)<\/span><span class="nb-name">([^<]*)<\/span><span class="nb-n">([^<]*)</g)].map(
      (m) => `${m[1]}:${m[2]}${m[3]} (${m[4]})`,
    );
    expect(folds).toEqual(["changed:~nested (2 changed)"]);
    const line = text(/<p class="os-un">([^<]*)<\/p>/.exec(d)![1]!);
    expect(line.startsWith("19 unchanged: k00, k01, k02, k04")).toBe(true);
    expect(line.split(", ")).toHaveLength(UNCHANGED_NAMES + 1);
    expect(line.endsWith("…")).toBe(true);
  });

  it(`draws at most ${STRUCTURE_KEYS} keys that differ, and points to Raw JSON when it draws the rest`, () => {
    const n = STRUCTURE_KEYS + 7;
    const before = Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, i]));
    const after = Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, i + 1]));
    const d = detail(render(ws({ big: change(before, after) })), "prod", "big");
    const structure = d.slice(d.indexOf('class="od-v od-vs"'), d.indexOf('class="od-v od-vr"'));
    expect(structure.match(/<div class="dl dl-update">/g)).toHaveLength(STRUCTURE_KEYS);
    expect(text(d)).toContain("# 7 more changed keys not shown: this view draws at most 100. See Raw JSON.");
  });

  it("shows Raw JSON as a line diff of the whole value, formatted with sorted keys", () => {
    const d = detail(render(ws({ tags: change({ b: "1", a: "1" }, { b: "2", a: "1" }) })), "prod", "tags");
    expect(d).toContain('class="od-v od-vr"');
    expect(text(d)).toContain('"a": "1",');
    expect(text(d)).toContain("formatted, keys sorted");
  });

  it("holds nothing of a sensitive output's value, and nothing of one left alone", () => {
    const w = ws({ secret: change("hunter2", "hunter3", { after_sensitive: true }), kept: same("untouched-value") });
    const html = renderHtml(report(w));
    expect(html).not.toContain("hunter");
    expect(html).not.toContain("untouched-value");
    expect(text(detail(html, "prod", "secret"))).toContain("the report holds nothing of its value");
    // An output left alone has no detail: its row is all the report keeps of it.
    expect(detail(html, "prod", "kept")).toBe("");
    expect(rowOf(panel(html), "kept")).toContain('id="prod--output-kept"');
  });

  it("marks what is known only after apply, and draws no line diff of a value with holes", () => {
    const w = ws({ partly: change({ a: "1", b: "2" }, { a: "1" }, { after_unknown: { b: true } }) });
    const d = text(detail(render(w), "prod", "partly"));
    expect(d).toContain("known after apply");
    expect(d).toContain("No line diff: parts of the value after apply are not known yet");
  });
});

describe("ids and names", () => {
  it("gives every output its own id, clear of the workspace's other ids", () => {
    // "a b" and "a-b" clean up alike, and the second's numbered id is a third's own.
    const w = ws({ "a.b": change(1, 2), "a-b": change(1, 3), "a b": change(1, 4), "a-b-2": change(1, 5) }, {}, {});
    const html = renderHtml(report(w));
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(rows(panel(html))).toHaveLength(4);
  });

  it("escapes every name, key and type it writes", () => {
    const evil = '<img src=x onerror="alert(1)">';
    const w = ws(
      { [evil]: change({ [evil]: evil }, { [evil]: "x" }), [`${evil}2`]: same(evil) },
      { [evil]: { sensitive: false, type: ["object", { [evil]: "string" }] } },
    );
    const html = renderHtml(report(w));
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("the large plan", () => {
  const w = parsePlan(generateLargePlan(), { label: "large" });

  it("lists 40 changed outputs and three left alone, with All on hand", () => {
    expect(w.outputs).toHaveLength(40);
    expect(w.unchangedOutputs!.outputs.map((o) => o.name)).toEqual(["account_id", "admin_token", "default_tags"]);
    const html = render(w);
    expect(rows(html)).toHaveLength(43);
  });

  it("draws its Outputs panel in under 300,000 characters", () => {
    expect(render(w).length).toBeLessThan(300_000);
  });

  it("reads a changed map's type once, not as a change of type", () => {
    const html = render(w);
    expect(text(/<span class="or-ty">([\s\S]*?)<\/span>/.exec(rowOf(html, "node_groups"))![1]!)).toBe("map(string)");
    expect(text(/<span class="or-ty">([\s\S]*?)<\/span>/.exec(rowOf(html, "service_catalog"))![1]!)).toBe("map(object)");
  });
});

/* ------------------------------------------------------------------ */

describe("types and summaries that read alike", () => {
  it("says a short type once when both sides shorten alike, and spells both out in the detail", () => {
    const w = ws(
      { obj: change({ a: "x" }, { a: "x", b: 2 }), tup: change(["a", 1], ["a", 2, true]) },
      { obj: { sensitive: false, type: ["object", { a: "string", b: "number" }] }, tup: { sensitive: false, type: ["tuple", ["string", "number", "bool"]] } },
      { obj: { sensitive: false, type: ["object", { a: "string" }] }, tup: { sensitive: false, type: ["tuple", ["string", "number"]] } },
    );
    const html = render(w);
    const short = (name: string) => text(/<span class="or-ty">([\s\S]*?)<\/span>/.exec(rowOf(html, name))![1]!);
    const full = (name: string) => text(/<span class="od-ty">([\s\S]*?)<\/span>/.exec(detail(html, "prod", name))![1]!);
    expect(short("obj")).toBe("object");
    expect(short("tup")).toBe("tuple");
    expect(full("obj")).toBe("object({ a = string }) → object({ a = string, b = number })");
    expect(full("tup")).toBe("tuple([string, number]) → tuple([string, number, bool])");
  });

  it("says an object that became null became null, in the table and in Structure alike", () => {
    const html = render(ws({ gone: change({ a: 1, b: 2 }, null, { actions: ["update"] }) }));
    const summary = cell(rowOf(html, "gone"), "or-sum");
    expect(summary).toBe("JSON object · 2 keys → JSON null");
    expect(text(/<p class="od-sum">([\s\S]*?)<\/p>/.exec(detail(html, "prod", "gone"))![1]!)).toBe(summary);
  });

  it("counts a key known only after apply as that, never as unchanged", () => {
    const html = render(ws({ partly: change({ a: "1", b: "2" }, { a: "1" }, { after_unknown: { b: true } }) }));
    expect(cell(rowOf(html, "partly"), "or-sum")).toBe("1 key known after apply");
    expect(text(detail(html, "prod", "partly"))).toContain("2 keys · 1 known after apply · 1 unchanged");
    expect(html).not.toContain("same JSON value");
  });

  it("gives no size of a value known only in part, changed or left alone", () => {
    const w = ws({ partly: change({ a: "1" }, { a: "1" }, { after_unknown: { b: true } }), later: same({ a: "1" }, { after_unknown: { b: true } }) });
    expect(w.unchangedOutputs!.outputs).toEqual([{ name: "later", sensitive: false }]);
    const html = render(w);
    expect(rowOf(html, "partly")).toContain("no size: partly known after apply");
    expect(detail(html, "prod", "partly")).not.toContain('class="od-chip"');
    expect(rowOf(html, "later")).toContain("no size: not recorded");
  });

  it("keeps nothing but the name of an output left alone that planned_values or prior_state alone marks sensitive", () => {
    const w = ws(
      { planned: same("s3cr3t-a"), prior: same("s3cr3t-b"), moved: change(1, 2) },
      { planned: { sensitive: true, type: "string" }, prior: { sensitive: false, type: "string" } },
      { prior: { sensitive: true, type: "string" } },
    );
    expect(w.unchangedOutputs!.outputs).toEqual([
      { name: "planned", sensitive: true },
      { name: "prior", sensitive: true },
    ]);
    const html = renderHtml(report(w));
    expect(html).not.toContain("s3cr3t");
    expect(rowOf(panel(html), "planned")).toContain("no size: sensitive");
  });
});

describe("a model's outputs, rebuilt, hold no more than a plan's", () => {
  const model = () => JSON.parse(JSON.stringify(ws({ moved: change("a", "b") }, { moved: { sensitive: false, type: "string" } }))) as Obj;

  it("holds no value, type or shape of an output the model marks sensitive", () => {
    const m = model();
    Object.assign((m["outputs"] as Obj[])[0]!, { sensitive: true, before: "hunter2", after: "hunter3", priorType: "string", afterUnknown: { a: true }, tooDeep: true });
    const o = sanitizeWorkspaceReport(m).outputs[0]!;
    expect(o).toEqual({ name: "moved", action: "update", before: undefined, after: undefined, sensitive: true, unknown: false });
    expect(Object.hasOwn(o, "type")).toBe(false);
    expect(renderHtml(report(sanitizeWorkspaceReport(m)))).not.toContain("hunter");
  });

  it("cuts output names to 256 characters", () => {
    const m = model();
    (m["outputs"] as Obj[])[0]!["name"] = "n".repeat(300);
    m["unchangedOutputs"] = { total: 1, outputs: [{ name: "u".repeat(300), sensitive: false }] };
    const rebuilt = sanitizeWorkspaceReport(m);
    expect(rebuilt.outputs[0]!.name).toBe(`${"n".repeat(255)}…`);
    expect(rebuilt.unchangedOutputs!.outputs[0]!.name).toBe(`${"u".repeat(255)}…`);
  });

  it("keeps at most 2,000 unchanged outputs, and counts the rest", () => {
    const m = model();
    m["unchangedOutputs"] = { total: 2_500, outputs: Array.from({ length: 2_500 }, (_, i) => ({ name: `o${i}`, sensitive: false })) };
    const rebuilt = sanitizeWorkspaceReport(m);
    expect(rebuilt.unchangedOutputs!.outputs).toHaveLength(2_000);
    expect(rebuilt.unchangedOutputs!.total).toBe(2_500);
  });

  it("marks what lies past 10,000 nodes of after_unknown unknown whole", () => {
    const out = pruneUnknown(Array.from({ length: 15_000 }, () => ({ a: true, b: false }))) as JsonValue[];
    expect(out).toHaveLength(15_000);
    expect(out[0]).toEqual({ a: true });
    expect(out[14_999]).toBe(true);
    expect(out.filter((item) => item === true)).toHaveLength(5_001);
  });
});

/** Objects nested `levels` deep around a leaf. */
function nest(levels: number, leaf: unknown): unknown {
  let value = leaf;
  for (let i = 0; i < levels; i++) value = { a: value };
  return value;
}

describe("a value nested deeper than a model keeps", () => {
  for (const levels of [65, 10_000]) {
    const parsed = () => ws({ deep: change(nest(levels, 1), nest(levels, 2)), fresh: change(null, nest(levels, 3)) });
    for (const [how, get] of [
      ["parsed", parsed],
      // A model holds null past 64 levels, so both sides would read alike.
      ["rebuilt from a model", () => sanitizeWorkspaceReport(parsed())],
    ] as const) {
      it(`is neither measured nor compared at ${levels} levels, ${how}`, () => {
        const w = get();
        expect(w.outputs.map((o) => o.tooDeep)).toEqual([true, true]);
        const html = render(w);
        expect(cell(rowOf(html, "deep"), "or-sum")).toBe("nested deeper than 64 levels: not compared");
        for (const name of ["deep", "fresh"]) {
          const row = rowOf(html, name);
          expect(row).toContain("no size: nested deeper than 64 levels");
          expect(text(/<span class="or-ty">([\s\S]*?)<\/span>/.exec(row)![1]!)).toBe("JSON object");
          const d = detail(html, "prod", name);
          expect(text(d)).toContain("The value is nested deeper than 64 levels: not compared, measured or counted.");
          expect(d).not.toContain('class="od-chip"');
          expect(d).not.toContain("od-vs");
        }
        expect(html).not.toContain("same JSON value");
      });
    }
  }
});

describe("the page's budgets for outputs", () => {
  const plan2 = (outputs: Obj, label: string) => parsePlan(plan(outputs), { label });

  it("keeps each workspace's share of the 6,000,000 characters, whatever the one before it would draw", () => {
    // 30 outputs of 500 changed rows each: far more than a page draws.
    const big: Obj = {};
    for (let i = 0; i < 30; i++) {
      const side = (c: string) =>
        Object.fromEntries(Array.from({ length: 100 }, (_, k) => [`k${k}`, Object.fromEntries(Array.from({ length: 5 }, (_, f) => [`f${f}`, `${c.repeat(80)}${k}${f}`]))]));
      big[`big${String(i).padStart(2, "0")}`] = change(side("a"), side("b"));
    }
    const small = () => plan2({ tags: change({ a: "1", b: "2" }, { a: "1", b: "3" }), ids: change([1], [1, 2]), name: change("x", "y") }, "small");
    const html = renderHtml(report(plan2(big, "big"), small()));
    const first = panel(html, "big");
    expect(text(first)).toMatch(/No detail drawn for \d+ changed outputs: this page reached its budget for outputs \(6,000,000 characters\)/);
    // Half the page, and the fixed parts of the panel around it.
    expect(first.length).toBeLessThan(3_010_000);
    // The second draws what it would draw alone.
    const second = panel(html, "small");
    expect(second).toBe(panel(renderHtml(report(small())), "small"));
    expect(second.match(/<section class="od"/g)).toHaveLength(3);
  });

  it("draws at most 20,000 Structure rows on a page, and says where it stopped", () => {
    // 41 outputs of 500 changed rows each; a key known only after apply leaves Raw JSON out.
    const outputs: Obj = {};
    for (let i = 0; i < 41; i++) {
      const side = (n: number) => Object.fromEntries(Array.from({ length: 500 }, (_, f) => [`f${f}`, n]));
      outputs[`o${String(i).padStart(2, "0")}`] = change({ k: side(1) }, { k: side(2), zz: null }, { after_unknown: { zz: true } });
    }
    const html = render(ws(outputs));
    expect(html.match(/<div class="dl dl-update">/g)).toHaveLength(20_000);
    expect(text(html)).toContain("this page reached its budget of 20,000 rows for output details");
  });

  it("draws no Raw JSON once an output's long values reach its 300 lines", () => {
    const lines = (tag: string) => Array.from({ length: 400 }, (_, i) => `${tag} line ${i}`).join("\n");
    const d = detail(render(ws({ script: change({ body: lines("a"), n: 1 }, { body: lines("b"), n: 2 }) })), "prod", "script");
    const raw = d.slice(d.indexOf('class="od-v od-vr"'));
    expect(text(raw)).toContain("No line diff: this output reached its budget for long values (300 lines, 30,000 characters) before this one.");
  });

  it("draws no Raw JSON of a value over 2,000,000 bytes as JSON", () => {
    const d = detail(render(ws({ blob: change({ a: "x".repeat(2_000_000) }, { a: "y".repeat(2_000_000) }) })), "prod", "blob");
    const raw = d.slice(d.indexOf('class="od-v od-vr"'));
    expect(text(raw)).toContain("No line diff: the value is 2.0 MB as JSON, over the 2.0 MB a line diff takes.");
  });
});
