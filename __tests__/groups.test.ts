import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { growth } from "./scaling"; // before src/: see there
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { CLIENT_SOURCE } from "../src/core/render/client";
import {
  MODULE_OPEN_LIMIT,
  TYPE_OPEN_LIMIT,
  hintText,
  layoutChanges,
  mostChanged,
  topLevelPaths,
  type Placed,
} from "../src/core/render/groups";
import { addCounts, emptyCounts, type AggregateReport, type AttrChange, type ChangeAction, type ResourceChange, type WorkspaceReport } from "../src/core/types";
import { generateLargePlan } from "../scripts/gen-large-plan";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

function aggregate(workspaces: WorkspaceReport[]): AggregateReport {
  return {
    schema: 1,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta: {},
  };
}

function attr(path: string, extra: Partial<AttrChange> = {}): AttrChange {
  return {
    path,
    segments: path.split("."),
    kind: "update",
    before: "a",
    after: "b",
    beforeSensitive: false,
    afterSensitive: false,
    unknown: false,
    forcesReplacement: false,
    ...extra,
  };
}

function res(address: string, action: ChangeAction, paths: string[] = ["tags"]): ResourceChange {
  const parts = address.split(".");
  const dataless = parts.filter((p, i) => !(parts[i - 1] === "module" || p === "module"));
  const module = parts
    .map((p, i) => (p === "module" ? `module.${parts[i + 1]}` : ""))
    .filter(Boolean)
    .join(".");
  return {
    address,
    module,
    type: dataless[0] ?? "",
    name: dataless[1] ?? "",
    mode: "managed",
    provider: "aws",
    action,
    createBeforeDestroy: false,
    attrs: paths.map((p) => attr(p)),
    unchangedCount: 0,
    forcesReplacementPaths: [],
    attrsTruncated: false,
  };
}

function placed(resources: ResourceChange[]): Placed[] {
  return resources.map((r, index) => ({ res: r, anchor: `a-${index}`, index, open: false }));
}

const claim = (() => {
  const taken = new Set<string>();
  return (base: string) => {
    let id = base;
    for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
    taken.add(id);
    return id;
  };
})();

const large = () => parsePlan(generateLargePlan(), { label: "large" });

/* ------------------------------------------------------------------ *
 * module › type layout
 * ------------------------------------------------------------------ */

describe("layoutChanges", () => {
  // Names every locale sorts alike: Lithuanian, say, puts "y" before "x".
  it("nests resources module › type, root first, both sorted by name", () => {
    const groups = layoutChanges(
      placed([
        res("module.b.aws_x.one", "update"),
        res("aws_z.root", "update"),
        res("module.a.aws_c.two", "update"),
        res("module.a.aws_a.three", "create"),
        res("aws_b.root", "update"),
      ]),
      claim,
    );
    expect(groups.map((g) => g.module)).toEqual(["", "module.a", "module.b"]);
    expect(groups[0]!.types.map((t) => t.type)).toEqual(["aws_b", "aws_z"]);
    expect(groups[1]!.types.map((t) => t.type)).toEqual(["aws_a", "aws_c"]);
    expect(groups[1]!.size).toBe(2);
    expect(groups[1]!.tally).toMatchObject({ create: 1, update: 1, delete: 0 });
  });

  it("opens every module up to the limit, then only modules that destroy or replace", () => {
    const small = Array.from({ length: MODULE_OPEN_LIMIT }, (_, i) => res(`module.m${i % 4}.aws_x.r${i}`, "update"));
    expect(layoutChanges(placed(small), claim).every((g) => g.open)).toBe(true);

    const big = [...small, res("module.m9.aws_x.gone", "delete"), res("module.m8.aws_y.swap", "replace")];
    const groups = layoutChanges(placed(big), claim);
    expect(groups.filter((g) => g.open).map((g) => g.module)).toEqual(["module.m8", "module.m9"]);
  });

  it("opens a type group when it is small or destroys or replaces", () => {
    const resources = [
      ...Array.from({ length: TYPE_OPEN_LIMIT }, (_, i) => res(`aws_small.r${i}`, "update")),
      ...Array.from({ length: TYPE_OPEN_LIMIT + 1 }, (_, i) => res(`aws_big.r${i}`, "update")),
      ...Array.from({ length: TYPE_OPEN_LIMIT + 1 }, (_, i) => res(`aws_risky.r${i}`, i === 3 ? "delete" : "update")),
    ];
    const types = layoutChanges(placed(resources), claim)[0]!.types;
    expect(Object.fromEntries(types.map((t) => [t.type, t.open]))).toEqual({ aws_big: false, aws_risky: true, aws_small: true });
  });

  it("hints the two most changed attribute paths, and an all-module hint for a shared type", () => {
    const resources = [
      res("module.a.helm_release.x", "update", ["values", "version"]),
      res("module.a.helm_release.y", "update", ["values"]),
      res("module.a.helm_release.z", "update", ["values", "version", "chart"]),
      res("module.b.helm_release.w", "update", ["chart"]),
      res("module.b.helm_release.v", "update", ["chart"]),
    ];
    const [a, b] = layoutChanges(placed(resources), claim);
    expect(a!.types[0]!.hint).toBe("most changed: values (3), version (2)");
    expect(b!.types[0]!.hint).toBe("most changed: chart (2)");
    expect(a!.types[0]!.typeHint).toBe("most changed: chart (3), values (3)");
  });

  it("stays linear when many module instances share one type", () => {
    // module.acct["aN"].aws_iam_role.r for_each instances: each group hints
    // only its own resource, and the type's all-module hint is worked out once.
    const n = 4000;
    const resources = Array.from({ length: n }, (_, i) => res(`module.acct_a${i}.aws_iam_role.r`, "update", ["tags", "path"]));
    const calls: number[] = [];
    const groups = layoutChanges(placed(resources), claim, (list) => {
      calls.push(list.length);
      return hintText(mostChanged(list));
    });
    expect(groups).toHaveLength(n);
    expect(calls.filter((len) => len === n)).toHaveLength(1);
    expect(calls.filter((len) => len === 1)).toHaveLength(n);
    expect(calls.reduce((a, b) => a + b, 0)).toBe(2 * n);
    // The all-module hint rides on the first group of the type only.
    expect(groups.filter((g) => g.types[0]!.typeHint !== undefined)).toHaveLength(1);
    expect(groups[0]!.types[0]!.typeHint).toBe(`most changed: path (${n}), tags (${n})`);
  });

  it("renders many module instances of one type with work linear in their number", () => {
    const prepare = (n: number) => {
      const plan = {
        format_version: "1.2",
        resource_changes: Array.from({ length: n }, (_, i) => ({
          address: `module.acct["a${i}"].aws_iam_role.r`,
          module_address: `module.acct["a${i}"]`,
          mode: "managed",
          type: "aws_iam_role",
          name: "r",
          provider_name: "registry.terraform.io/hashicorp/aws",
          change: { actions: ["update"], before: { path: "/" }, after: { path: "/x/" }, after_unknown: {} },
        })),
      };
      const ws = parsePlan(plan, { label: "acct", maxResources: n });
      expect(ws.resources).toHaveLength(n);
      const report = aggregate([ws]);
      return () => renderHtml(report);
    };
    // A page of 4,000 instances runs about eight times the code a page of 500
    // does (a ratio near 1). Working out the type's hint over every instance
    // for each of them gives over 7 here.
    const { ratio } = growth(prepare, 500, 8);
    expect(ratio).toBeLessThan(1.5);
  }, 60_000);

  it("gives no hint when nothing repeats or there is a single resource", () => {
    expect(hintText(mostChanged([res("aws_x.a", "update", ["tags"])]))).toBe("");
    expect(hintText([])).toBe("");
  });

  it("chips each top-level path once, those forcing the replacement first", () => {
    const r = res("aws_x.a", "replace", ["tags.Name", "tags.Env", "ami", "user_data"]);
    r.attrs[2]!.forcesReplacement = true;
    expect(topLevelPaths(r)).toEqual([
      { path: "ami", forces: true },
      { path: "tags", forces: false },
      { path: "user_data", forces: false },
    ]);
  });
});

/* ------------------------------------------------------------------ *
 * rendered Changes tab
 * ------------------------------------------------------------------ */

/** The Changes panel of the first workspace. */
function changesPanel(html: string): string {
  const start = html.indexOf('data-panel="changes"');
  return html.slice(start, html.indexOf('role="tabpanel"', start + 1));
}

describe("Changes tab", () => {
  const mixed = () => parsePlan(fixture("plan-mixed.json"), { label: "dev" });

  it("renders module and type groups as details, with resource rows inside types", () => {
    const panel = changesPanel(renderHtml(aggregate([mixed()])));
    const mods = panel.match(/<details class="grp grp-mod"/g)?.length ?? 0;
    const types = panel.match(/<details class="grp grp-type"/g)?.length ?? 0;
    expect(mods).toBeGreaterThan(1);
    expect(types).toBeGreaterThanOrEqual(mods);
    // Every resource sits inside a type group body, never directly in a module.
    const outsideType = panel.split('<details class="grp grp-type"').slice(0, 1).join("");
    expect(outsideType).not.toContain('<details class="res ');
    expect(panel).toContain('<span class="grp-name">root module</span>');
  });

  it("shows only non-zero mini counts, with words for screen readers", () => {
    const panel = changesPanel(renderHtml(aggregate([mixed()])));
    const minis = [...panel.matchAll(/<span class="mini">([\s\S]*?)<\/span><\/span>(?=<span class="hint"|<span class="rv-n|<\/summary>)/g)];
    expect(minis.length).toBeGreaterThan(0);
    expect(panel).not.toMatch(/class="c-[a-z]+">[+~±-]0</);
    expect(panel).toMatch(/<span class="sr"> to (add|change|replace|destroy)<\/span>/);
  });

  it("dims the module prefix of an address", () => {
    const panel = changesPanel(renderHtml(aggregate([mixed()])));
    expect(panel).toMatch(/<span class="addr-mod">module\.[^<]+\.<\/span><span class="addr-own">/);
  });

  it("keeps the toolbar's Group by and Expand to controls, Module › type pressed", () => {
    const panel = changesPanel(renderHtml(aggregate([mixed()])));
    const modes = [...panel.matchAll(/data-group="([^"]+)" aria-pressed="(true|false)"/g)].map((m) => `${m[1]}:${m[2]}`);
    expect(modes).toEqual(["module:true", "type:false", "action:false", "flat:false"]);
    const levels = [...panel.matchAll(/data-level="([^"]+)"/g)].map((m) => m[1]);
    expect(levels).toEqual(["modules", "types", "resources", "attributes"]);
  });

  it("gives group ids that never collide with a resource anchor", () => {
    const html = renderHtml(aggregate([mixed(), large()]));
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps resource anchors in the module order earlier reports used", () => {
    // Types reorder cards inside a module; anchors must not follow.
    const ws = parsePlan(
      {
        format_version: "1.2",
        resource_changes: ["aws_z.a", "aws_a.a"].map((address) => ({
          address,
          mode: "managed",
          type: address.split(".")[0],
          name: "a",
          provider_name: "registry.terraform.io/hashicorp/aws",
          change: { actions: ["update"], before: { n: 1 }, after: { n: 2 }, after_unknown: {}, before_sensitive: {}, after_sensitive: {} },
        })),
      },
      { label: "w" },
    );
    const html = renderHtml(aggregate([ws]));
    const rows = [...html.matchAll(/<details class="res [^"]*" id="([^"]+)"/g)].map((m) => m[1]);
    // Rendered by type (aws_a first) but anchored as listed.
    expect(rows).toEqual(["w--aws_a.a", "w--aws_z.a"]);
    expect(html.indexOf('id="w--aws_a.a"')).toBeLessThan(html.indexOf('id="w--aws_z.a"'));
  });
});

/* ------------------------------------------------------------------ *
 * the large synthetic plan: default open state and banner
 * ------------------------------------------------------------------ */

describe("large plan", () => {
  const ws = large();
  const html = renderHtml(aggregate([ws]));
  const panel = changesPanel(html);

  it("is the size the preview needs", () => {
    expect(ws.resources.length).toBeGreaterThanOrEqual(280);
    expect(new Set(ws.resources.map((r) => r.module)).size).toBe(7);
    expect(ws.outputs.length).toBe(40);
    expect(ws.drift.length).toBeGreaterThan(0);
    expect((ws.dataReads ?? []).length).toBeGreaterThan(0);
    expect(ws.counts.delete).toBeGreaterThan(0);
    expect(ws.counts.replace).toBeGreaterThan(0);
    // Same seed, same plan.
    expect(JSON.stringify(generateLargePlan())).toBe(JSON.stringify(generateLargePlan()));
    expect(JSON.stringify(generateLargePlan({ scale: 7 })).length).toBeGreaterThan(JSON.stringify(generateLargePlan()).length * 5);
  });

  it("opens only modules that destroy or replace once over the module limit", () => {
    expect(ws.resources.length).toBeGreaterThan(MODULE_OPEN_LIMIT);
    const modules = [...panel.matchAll(/<details class="grp grp-mod" id="large--group-([^"]+)"( open)?>/g)].map(
      ([, id, open]) => [id === "root" ? "" : (id ?? ""), Boolean(open)] as const,
    );
    const risky = new Set(ws.resources.filter((r) => r.action === "delete" || r.action === "replace").map((r) => r.module));
    expect(modules.length).toBe(7);
    expect(modules.filter(([, open]) => !open).length).toBeGreaterThan(0);
    for (const [module, open] of modules) expect(open).toBe(risky.has(module));
  });

  it("opens no resource card when destroys and replaces exceed the auto-expand cap", () => {
    expect(ws.counts.delete + ws.counts.replace).toBeGreaterThan(10);
    expect(panel).not.toMatch(/<details class="res [^>]* open>/);
  });

  it("links the first three risky addresses in the banner and folds the rest", () => {
    const banner = /<div class="banner danger risk">[\s\S]*?<\/button><\/div>/.exec(html)?.[0] ?? "";
    const risky = ws.counts.delete + ws.counts.replace;
    expect(banner.match(/class="risk-link js-jump"/g)?.length).toBe(3);
    expect(banner).toContain(`+${risky - 3} more`);
    expect(banner).toContain(`Show only these ${risky}`);
    // Each link targets a card that exists.
    for (const [, hash] of banner.matchAll(/href="#[^/]+\/changes\/([^"]+)"/g)) {
      expect(html).toContain(`id="${decodeURIComponent(hash ?? "")}"`);
    }
  });

  it("outlines every module and type, with risk markers", () => {
    const outline = /<nav class="outline"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
    expect(outline.match(/class="ol-mod"/g)?.length).toBe(7);
    expect(outline.match(/class="ol-link"/g)?.length).toBe(
      (panel.match(/class="grp grp-mod"/g)?.length ?? 0) + (panel.match(/class="grp grp-type"/g)?.length ?? 0),
    );
    expect(outline).toMatch(/class="ol-mark c-delete"/);
    expect(outline).toMatch(/class="ol-mark c-replace"/);
    for (const [, target] of outline.matchAll(/data-target="([^"]+)"/g)) expect(panel).toContain(`id="${target}"`);
  });
});

/* ------------------------------------------------------------------ *
 * rendered counts agree
 * ------------------------------------------------------------------ */

type ActionCounts = Record<string, number>;

/** Pieces of `text` that start where `marker` does, in order. */
function chunks(text: string, marker: string): string[] {
  return text.split(marker).slice(1);
}

/** Badge and per-action mini counts from a group's own summary line. */
function summaryOf(group: string): { badge: number; mini: ActionCounts } {
  const summary = /^[^>]*><summary class="grp-sum">([\s\S]*?)<\/summary>/.exec(group)?.[1] ?? "";
  const mini: ActionCounts = {};
  for (const [, action, n] of summary.matchAll(/<span class="c-(\w+)">[^<\d]*(\d+)<span class="sr">/g)) {
    mini[action ?? ""] = Number(n);
  }
  return { badge: Number(/<span class="badge">(\d+)</.exec(summary)?.[1] ?? NaN), mini };
}

function cardActions(html: string): ActionCounts {
  const out: ActionCounts = {};
  for (const [, action] of html.matchAll(/<details class="res [^"]*" id="[^"]*" data-action="(\w+)"/g)) {
    out[action ?? ""] = (out[action ?? ""] ?? 0) + 1;
  }
  return out;
}

const sum = (values: Iterable<number>) => [...values].reduce((a, b) => a + b, 0);

describe("rendered counts agree", () => {
  it.each([
    ["plan-mixed fixture", () => parsePlan(fixture("plan-mixed.json"), { label: "dev" })],
    ["generated large plan", large],
  ])("%s", (_name, build) => {
    const ws = build();
    const html = renderHtml(aggregate([ws]));
    const panel = changesPanel(html);
    const modules = chunks(panel, '<details class="grp grp-mod"');
    expect(modules.length).toBeGreaterThan(1);

    const tab = Number(/data-tab="changes"[^>]*>[\s\S]*?<span class="n">(\d+)<\/span>/.exec(html)?.[1]);
    const cards = cardActions(panel);
    const cardTotal = sum(Object.values(cards));
    let moduleBadges = 0;
    let typeBadges = 0;
    for (const module of modules) {
      const { badge, mini } = summaryOf(module);
      const types = chunks(module, '<details class="grp grp-type"');
      const typeSum = sum(types.map((type) => summaryOf(type).badge));
      expect(badge).toBe(typeSum);
      expect(mini).toEqual(cardActions(module));
      for (const type of types) {
        const own = summaryOf(type);
        expect(own.mini).toEqual(cardActions(type));
        expect(own.badge).toBe(sum(Object.values(cardActions(type))));
      }
      moduleBadges += badge;
      typeBadges += typeSum;
    }

    const outline = /<nav class="outline"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
    const leaves = [...outline.matchAll(/<ul class="ol-types"[^>]*>([\s\S]*?)<\/ul>/g)].flatMap(([, list]) =>
      [...(list ?? "").matchAll(/<span class="ol-n">(\d+)</g)].map(([, n]) => Number(n)),
    );

    expect(cardTotal).toBe(ws.resources.length);
    expect(tab).toBe(cardTotal);
    expect(moduleBadges).toBe(cardTotal);
    expect(typeBadges).toBe(cardTotal);
    expect(leaves).toHaveLength(chunks(panel, '<details class="grp grp-type"').length);
    expect(sum(leaves)).toBe(cardTotal);

    // The counts under the title that filter Changes: one per action it lists.
    const chips: ActionCounts = {};
    for (const [, action, n] of html.matchAll(/<div class="stat stat-\w+" data-filter="(\w+)"><span class="glyph">[^<]*<\/span><b>(\d+)</g)) {
      chips[action ?? ""] = Number(n);
    }
    expect(chips).toEqual(cards);

    // Review progress: the head and the Review box count every card, and
    // the box every module group.
    const reviewTotals = [...html.matchAll(/<span class="rv-count"><b class="rv-d">0<\/b> of (\d+) reviewed<\/span>/g)].map(([, n]) => Number(n));
    expect(reviewTotals).toEqual([cardTotal, cardTotal]);
    expect(Number(/<p class="rv-mods">0 of (\d+) module/.exec(html)?.[1])).toBe(modules.length);
    expect(panel.match(/ data-rv="/g)).toHaveLength(cardTotal);
  });
});

/* ------------------------------------------------------------------ *
 * pure client functions
 * ------------------------------------------------------------------ */

function clientFunction<T>(name: string, ...deps: string[]): T {
  const take = (fn: string) =>
    new RegExp(`\\n {2}function ${fn}\\([^)]*\\) \\{[\\s\\S]*?\\n {2}\\}\\n`).exec(CLIENT_SOURCE)?.[0] ?? "";
  const vars = (/\n {2}var ACTION_ORDER = [^\n]+\n/.exec(CLIENT_SOURCE)?.[0] ?? "") as string;
  const source = [vars, ...deps.map(take), take(name)].join("\n");
  return new Function(`${source}; return ${name};`)() as T;
}

describe("client filters and grouping", () => {
  const filterHas = clientFunction<(f: string, a: string) => boolean>("filterHas");
  const toggleFilter = clientFunction<(f: string, a: string) => string>("toggleFilter");
  const levelOpens = clientFunction<(level: string, kind: string) => boolean>("levelOpens");
  type Row = { type: string; action: string; address: string; i: number };
  const bucketRows = clientFunction<(rows: Row[], mode: string) => { key: string; rows: Row[] }[]>(
    "bucketRows",
    "actionRank",
    "planOrder",
  );
  const outlineMatch = clientFunction<(q: string, m: string, t: string[]) => { module: boolean; types: boolean[]; expand: boolean }>(
    "outlineMatch",
  );

  it("toggles actions in and out of the filter", () => {
    expect(toggleFilter("all", "delete")).toBe("delete");
    expect(toggleFilter("delete", "replace")).toBe("delete replace");
    expect(toggleFilter("delete replace", "delete")).toBe("replace");
    expect(toggleFilter("replace", "replace")).toBe("all");
    expect(filterHas("delete replace", "replace")).toBe(true);
    expect(filterHas("delete replace", "update")).toBe(false);
    expect(filterHas("all", "update")).toBe(true);
    // Whole words only.
    expect(filterHas("delete", "del")).toBe(false);
  });

  it("buckets rows by type, by action destroys first, or flat in plan order", () => {
    const rows: Row[] = [
      { type: "b", action: "update", address: "b.1", i: 0 },
      { type: "a", action: "delete", address: "a.1", i: 1 },
      { type: "__proto__", action: "create", address: "__proto__.x", i: 2 },
      { type: "b", action: "replace", address: "b.0", i: 3 },
    ];
    expect(bucketRows(rows, "type").map((g) => [g.key, g.rows.map((r) => r.address)])).toEqual([
      ["__proto__", ["__proto__.x"]],
      ["a", ["a.1"]],
      ["b", ["b.0", "b.1"]],
    ]);
    expect(bucketRows(rows, "action").map((g) => g.key)).toEqual(["delete", "replace", "update", "create"]);
    expect(bucketRows(rows, "flat")[0]!.rows.map((r) => r.address)).toEqual(["a.1", "b.0", "b.1", "__proto__.x"]);
  });

  it("opens folds down to the chosen level", () => {
    const table = ["modules", "types", "resources", "attributes"].map((level) =>
      ["mod", "group", "res"].map((kind) => (levelOpens(level, kind) ? 1 : 0)).join(""),
    );
    expect(table).toEqual(["000", "100", "110", "111"]);
  });

  it("filters the outline by module or type name", () => {
    expect(outlineMatch("", "module.eks", ["helm_release"])).toEqual({ module: true, types: [true], expand: false });
    expect(outlineMatch("eks", "module.eks", ["helm_release", "aws_x"])).toEqual({ module: true, types: [true, true], expand: false });
    expect(outlineMatch("HELM", "module.eks", ["helm_release", "aws_x"])).toEqual({ module: true, types: [true, false], expand: true });
    expect(outlineMatch("nope", "module.eks", ["helm_release"])).toEqual({ module: false, types: [false], expand: false });
  });
});
