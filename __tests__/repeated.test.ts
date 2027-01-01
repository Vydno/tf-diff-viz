import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { CLIENT_SOURCE } from "../src/core/render/client";
import { renderHtml } from "../src/core/render/html";
import { renderComment } from "../src/core/render/markdown";
import {
  DEFAULT_REPEAT_THRESHOLD,
  MAX_PATTERNS,
  findRepeatedChanges,
  matchRepeated,
  normalizeRepeatThreshold,
  parseRepeatThreshold,
  patternKey,
  stableJson,
} from "../src/core/repeated";
import { addCounts, emptyCounts, type AggregateReport, type AttrChange, type ChangeAction, type ResourceChange, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";
import { generateLargePlan } from "../scripts/gen-large-plan";

function attr(path: string, before: unknown, after: unknown, extra: Partial<AttrChange> = {}): AttrChange {
  return {
    path,
    segments: path.split("."),
    kind: before === undefined ? "add" : after === undefined ? "remove" : "update",
    before: before as AttrChange["before"],
    after: after as AttrChange["after"],
    beforeSensitive: false,
    afterSensitive: false,
    unknown: false,
    forcesReplacement: false,
    ...extra,
  };
}

function res(address: string, attrs: AttrChange[], action: ChangeAction = "update", module = ""): ResourceChange {
  return {
    address,
    module,
    type: "aws_instance",
    name: address,
    mode: "managed",
    provider: "aws",
    action,
    createBeforeDestroy: false,
    attrs,
    unchangedCount: 0,
    forcesReplacementPaths: [],
    attrsTruncated: false,
  };
}

/** `n` updated resources, each tagging CostCenter = platform. */
function tagged(n: number, extra: (i: number) => AttrChange[] = () => []): ResourceChange[] {
  return Array.from({ length: n }, (_, i) =>
    res(`aws_instance.r${i}`, [attr("tags.CostCenter", undefined, "platform"), ...extra(i)], "update", i % 2 ? "module.b" : "module.a"),
  );
}

/* ------------------------------------------------------------------ *
 * thresholds
 * ------------------------------------------------------------------ */

describe("repeat threshold", () => {
  it("parses what a person types: empty is the default, 0 is off, otherwise from 2", () => {
    expect(parseRepeatThreshold(undefined, "x")).toBe(DEFAULT_REPEAT_THRESHOLD);
    expect(parseRepeatThreshold("  ", "x")).toBe(DEFAULT_REPEAT_THRESHOLD);
    expect(parseRepeatThreshold("0", "x")).toBe(0);
    expect(parseRepeatThreshold("2", "x")).toBe(2);
    expect(parseRepeatThreshold(" 12 ", "x")).toBe(12);
    for (const bad of ["1", "-3", "2.5", "1e3", "abc", "99999999999999999"]) {
      expect(() => parseRepeatThreshold(bad, "--repeat-threshold")).toThrow(/--repeat-threshold must be 0/);
    }
  });

  it("falls back to the default for anything a model or caller could not have meant", () => {
    expect(normalizeRepeatThreshold(0)).toBe(0);
    expect(normalizeRepeatThreshold(7)).toBe(7);
    for (const bad of [1, -1, 2.5, NaN, Infinity, "7", null, undefined, {}, 2 ** 60]) {
      expect(normalizeRepeatThreshold(bad)).toBe(DEFAULT_REPEAT_THRESHOLD);
    }
  });
});

/* ------------------------------------------------------------------ *
 * keys
 * ------------------------------------------------------------------ */

describe("pattern keys", () => {
  it("ignores object key order and keeps array order", () => {
    expect(stableJson({ b: 1, a: { d: 2, c: 3 } })).toBe(stableJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(stableJson([1, 2])).not.toBe(stableJson([2, 1]));
  });

  it("tells absent from null and from the string that looks like the marker", () => {
    const keys = [
      patternKey(attr("p", undefined, "x")),
      patternKey(attr("p", null, "x", { kind: "update" })),
      patternKey(attr("p", "-", "x", { kind: "update" })),
      patternKey(attr("p", undefined, "x", { kind: "update" })),
    ];
    expect(new Set(keys).size).toBe(4);
  });

  it("cannot be forged by a path or value that carries the separators", () => {
    const a = patternKey(attr('a"update\n"b', "c", "d"));
    const b = patternKey(attr("a", 'b"update\n"c', "d"));
    expect(a).not.toBe(b);
  });

  it("gives up on values nested too deep to compare", () => {
    let deep: unknown = "x";
    for (let i = 0; i < 100; i++) deep = [deep];
    expect(patternKey(attr("p", "a", deep))).toBeUndefined();
  });

  it("hashes long keys", () => {
    expect(patternKey(attr("p", "a", "b"))?.startsWith("=")).toBe(true);
    expect(patternKey(attr("p", "a", "b".repeat(1000)))?.startsWith("#")).toBe(true);
  });
});

/* ------------------------------------------------------------------ *
 * detection
 * ------------------------------------------------------------------ */

describe("findRepeatedChanges", () => {
  it("lists a change made the same way on at least the threshold of resources", () => {
    const found = findRepeatedChanges(tagged(5), 5);
    expect(found).toHaveLength(1);
    expect(found[0]).toEqual({
      path: "tags.CostCenter",
      kind: "add",
      before: undefined,
      after: "platform",
      addresses: ["aws_instance.r0", "aws_instance.r1", "aws_instance.r2", "aws_instance.r3", "aws_instance.r4"],
      modules: ["module.a", "module.b"],
      resourceCount: 5,
      moduleCount: 2,
    });
    expect(findRepeatedChanges(tagged(4), 5)).toEqual([]);
  });

  it("finds nothing when turned off or given a threshold below 2", () => {
    expect(findRepeatedChanges(tagged(9), 0)).toEqual([]);
    expect(findRepeatedChanges(tagged(9), 1)).toEqual([]);
    expect(findRepeatedChanges(tagged(9), NaN)).toEqual([]);
  });

  it("keeps different values of one path apart, equal counts in plan order", () => {
    const resources = [
      ...Array.from({ length: 5 }, (_, i) => res(`a.r${i}`, [attr("ttl", 300, 60)])),
      ...Array.from({ length: 5 }, (_, i) => res(`b.r${i}`, [attr("ttl", 300, 30)])),
      ...Array.from({ length: 4 }, (_, i) => res(`c.r${i}`, [attr("ttl", 600, 60)])),
    ];
    const found = findRepeatedChanges(resources, 5);
    expect(found.map((c) => [c.before, c.after, c.resourceCount])).toEqual([
      [300, 60, 5],
      [300, 30, 5],
    ]);
  });

  it("matches objects whatever order their keys came in", () => {
    const resources = Array.from({ length: 5 }, (_, i) =>
      res(`r${i}`, [attr("tags", { a: "1" }, i % 2 ? { b: "2", c: "3" } : { c: "3", b: "2" })]),
    );
    expect(findRepeatedChanges(resources, 5)).toHaveLength(1);
  });

  it("orders by how many resources share a change, then path", () => {
    const resources = tagged(8, (i) => [attr("zeta", 1, 2), ...(i < 6 ? [attr("alpha", 1, 2)] : []), ...(i < 6 ? [attr("beta", 1, 2)] : [])]);
    expect(findRepeatedChanges(resources, 5).map((c) => [c.path, c.resourceCount])).toEqual([
      ["tags.CostCenter", 8],
      ["zeta", 8],
      ["alpha", 6],
      ["beta", 6],
    ]);
  });

  it("leaves out sensitive, unknown and replacement-forcing rows", () => {
    const flags: Partial<AttrChange>[] = [
      { beforeSensitive: true },
      { afterSensitive: true },
      { unknown: true },
      { partlyUnknown: true },
      { forcesReplacement: true },
    ];
    for (const flag of flags) {
      const resources = Array.from({ length: 6 }, (_, i) => res(`r${i}`, [attr("secret", "a", "b", flag)]));
      expect(findRepeatedChanges(resources, 5)).toEqual([]);
    }
  });

  it("counts only updates and replacements", () => {
    const actions: ChangeAction[] = ["create", "delete", "read", "forget", "no-op"];
    for (const action of actions) {
      const resources = Array.from({ length: 6 }, (_, i) => res(`r${i}`, [attr("tags.a", undefined, "x")], action));
      expect(findRepeatedChanges(resources, 5)).toEqual([]);
    }
    const replaced = Array.from({ length: 5 }, (_, i) => res(`r${i}`, [attr("tags.a", undefined, "x")], "replace"));
    expect(findRepeatedChanges(replaced, 5)).toHaveLength(1);
  });

  it("counts a resource once however many rows it has with the change", () => {
    const resources = Array.from({ length: 4 }, (_, i) => res(`r${i}`, [attr("x", 1, 2), attr("x", 1, 2)]));
    expect(findRepeatedChanges(resources, 5)).toEqual([]);
    expect(findRepeatedChanges(resources, 4)[0]?.resourceCount).toBe(4);
  });

  it("treats __proto__ as an ordinary path", () => {
    const resources = Array.from({ length: 5 }, (_, i) => res(`r${i}`, [attr("__proto__", "a", "b")]));
    expect(findRepeatedChanges(resources, 5).map((c) => c.path)).toEqual(["__proto__"]);
  });

  it(`keeps at most ${MAX_PATTERNS} changes`, () => {
    const resources = Array.from({ length: 2 }, (_, i) =>
      res(`r${i}`, Array.from({ length: MAX_PATTERNS + 10 }, (_, p) => attr(`p${String(p).padStart(3, "0")}`, 1, 2))),
    );
    const found = findRepeatedChanges(resources, 2);
    expect(found).toHaveLength(MAX_PATTERNS);
    expect(found[0]?.path).toBe("p000");
  });

  it("finds the tags and descriptions the large plan changes everywhere", () => {
    const ws = parsePlan(generateLargePlan(), { label: "large" });
    expect(ws.repeatThreshold).toBe(DEFAULT_REPEAT_THRESHOLD);
    const cost = ws.repeated.find((c) => c.path === "tags.CostCenter");
    expect(cost).toMatchObject({ kind: "add", after: "platform" });
    expect(cost!.resourceCount).toBeGreaterThanOrEqual(DEFAULT_REPEAT_THRESHOLD);
    for (const change of ws.repeated) {
      expect(change.resourceCount).toBeGreaterThanOrEqual(DEFAULT_REPEAT_THRESHOLD);
      expect(change.addresses).toHaveLength(change.resourceCount);
    }
    expect(parsePlan(generateLargePlan(), { label: "large", repeatThreshold: 0 }).repeated).toEqual([]);
  });
});

/* ------------------------------------------------------------------ *
 * matching rows to patterns
 * ------------------------------------------------------------------ */

describe("matchRepeated", () => {
  it("marks each row with its pattern and lists each pattern's resources", () => {
    const resources = tagged(6, (i) => (i === 0 ? [attr("instance_type", "t3.small", "t3.large")] : []));
    const match = matchRepeated(resources, findRepeatedChanges(resources, 5));
    expect(match.patterns).toHaveLength(1);
    expect(match.patterns[0]!.members).toEqual([0, 1, 2, 3, 4, 5]);
    expect(match.rows[0]).toEqual([0, -1]);
    expect(match.rows[1]).toEqual([0]);
  });

  it("hides nothing for a pattern the resources do not share", () => {
    const resources = tagged(6);
    const forged = { ...findRepeatedChanges(resources, 5)[0]!, after: "something else" };
    const match = matchRepeated(resources, [forged]);
    expect(match.patterns).toEqual([]);
    expect(match.rows.every((row) => row === undefined)).toBe(true);
  });

  it("drops a pattern only one resource still has, and renumbers the rest", () => {
    const resources = [...tagged(5), res("lonely", [attr("only", 1, 2)])];
    const patterns = [{ ...findRepeatedChanges([res("x", [attr("only", 1, 2)]), res("y", [attr("only", 1, 2)])], 2)[0]! }, ...findRepeatedChanges(resources, 5)];
    const match = matchRepeated(resources, patterns);
    expect(match.patterns.map((p) => p.change.path)).toEqual(["tags.CostCenter"]);
    expect(match.rows[0]).toEqual([0]);
    expect(match.rows[5]).toBeUndefined();
  });
});

/* ------------------------------------------------------------------ *
 * models
 * ------------------------------------------------------------------ */

function workspace(resources: ResourceChange[], threshold = DEFAULT_REPEAT_THRESHOLD): WorkspaceReport {
  const counts = emptyCounts();
  for (const r of resources) counts[r.action] += 1;
  return {
    schema: 2,
    label: "dev",
    slug: "dev",
    terraformVersion: "1.9.8",
    formatVersion: "1.2",
    generatedAt: "2026-09-08T10:00:00.000Z",
    errored: false,
    hasChanges: resources.length > 0,
    counts,
    resources,
    dataReads: [],
    repeated: findRepeatedChanges(resources, threshold),
    repeatThreshold: threshold,
    drift: [],
    outputs: [],
    providers: [],
    meta: {},
  } as WorkspaceReport;
}

describe("repeated changes in a model", () => {
  it("are recomputed from the resources, never read", () => {
    const model = JSON.parse(JSON.stringify(workspace(tagged(5)))) as Record<string, unknown>;
    const honest = sanitizeWorkspaceReport(model).repeated;
    expect(honest).toHaveLength(1);
    model["repeated"] = [{ path: "<script>", kind: "update", before: 1, after: 2, addresses: ["x"], modules: [], resourceCount: 1e9, moduleCount: 1e9 }];
    expect(sanitizeWorkspaceReport(model).repeated).toEqual(honest);
  });

  it("keep the model's threshold, or the default when it makes no sense", () => {
    const model = JSON.parse(JSON.stringify(workspace(tagged(5)))) as Record<string, unknown>;
    model["repeatThreshold"] = 6;
    expect(sanitizeWorkspaceReport(model)).toMatchObject({ repeatThreshold: 6, repeated: [] });
    model["repeatThreshold"] = 0;
    expect(sanitizeWorkspaceReport(model)).toMatchObject({ repeatThreshold: 0, repeated: [] });
    model["repeatThreshold"] = "2";
    expect(sanitizeWorkspaceReport(model)).toMatchObject({ repeatThreshold: DEFAULT_REPEAT_THRESHOLD });
    expect(sanitizeWorkspaceReport(model).repeated).toHaveLength(1);
  });

  it("are empty for a model written before they existed", () => {
    const model = JSON.parse(JSON.stringify(workspace(tagged(5)))) as Record<string, unknown>;
    delete model["repeated"];
    delete model["repeatThreshold"];
    expect(sanitizeWorkspaceReport(model).repeated).toEqual([]);
  });
});

/* ------------------------------------------------------------------ *
 * rendering
 * ------------------------------------------------------------------ */

function render(ws: WorkspaceReport): string {
  const report: AggregateReport = {
    schema: 1,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces: [ws],
    counts: addCounts(emptyCounts(), ws.counts),
    meta: {},
  };
  return renderHtml(report);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("Repeated changes card", () => {
  // Six resources tag CostCenter; the first also resizes, so it is not "only repeated".
  const resources = tagged(6, (i) => (i === 0 ? [attr("instance_type", "t3.small", "t3.large")] : []));
  const html = render(workspace(resources));

  it("lists each change once, with how many resources and modules share it", () => {
    expect(count(html, `<details class="rep-card" open>`)).toBe(1);
    expect(html).toContain(`<span class="rep-title">Repeated changes</span><span class="badge">1<span class="sr"> change</span></span>`);
    expect(html).toContain(`<span class="rep-n"><b>6</b> resources · <b>2</b> modules</span>`);
    expect(html).toContain(`data-rep-list="0"`);
  });

  it("labels itself a summary of the plan and says what it holds, with the threshold", () => {
    expect(html).toContain(
      `<summary class="rep-sum"><span class="chev">▶</span><span class="rep-kicker">Summary</span><span class="rep-title">Repeated changes</span>`,
    );
    expect(html).toContain(
      `<span class="hint rep-hint">Attribute changes made the same way to 5 or more updated or replaced resources, shown once. ` +
        `The resources stay in the plan below<span class="dv-js">; while Fold repeated changes is on, the cards of updates leave these rows out</span>.</span></summary>`,
    );
    const two = render(workspace(tagged(2), 2));
    expect(two).toContain(`<span class="hint rep-hint">Attribute changes made the same way to 2 or more updated or replaced resources, shown once.`);
  });

  it("agrees with the cards: as many carry the change as the card counts", () => {
    const n = Number(/<span class="rep-n"><b>(\d+)<\/b>/.exec(html)?.[1]);
    expect(count(html, ` data-rep="0"`)).toBe(n);
    expect(count(html, `class="dl dl-add dl-rep"`)).toBe(n);
  });

  it("agrees with the cards on the large plan, change by change", () => {
    const ws = parsePlan(generateLargePlan(), { label: "large" });
    const page = render(ws);
    const counted = [...page.matchAll(/<span class="rep-n"><b>(\d+)<\/b> resources? · <b>(\d+)<\/b> modules?<\/span>/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(counted).toEqual(ws.repeated.map((c) => [c.resourceCount, c.moduleCount]));
    const carried = [...page.matchAll(/ data-rep="([\d ]+)"/g)].flatMap((m) => m[1]!.split(" ").map(Number));
    ws.repeated.forEach((change, i) => expect(carried.filter((p) => p === i)).toHaveLength(change.resourceCount));
  });

  it("folds by default and says on each card what it folded", () => {
    expect(html).toMatch(/<div class="tabpanel fold-rep" role="tabpanel"[^>]*data-panel="changes"/);
    expect(html).toContain(`<button type="button" class="fold-btn js-fold" aria-pressed="true">Fold repeated changes</button>`);
    expect(count(html, `+1 repeated change folded (tags.CostCenter)`)).toBe(6);
  });

  it("chips the resources whose every change is a repeated one", () => {
    expect(count(html, `class="chip chip-rep"`)).toBe(5);
    // r0 also resizes; the summary is where the chips are.
    const first = /data-search="aws_instance\.r0 [\s\S]*?<\/summary>/.exec(html)?.[0] ?? "";
    expect(first).toContain(`class="chips"`);
    expect(first).not.toContain("chip-rep");
  });

  it("does not chip a resource whose truncated list may hide other changes", () => {
    const cut = tagged(5).map((r, i) => (i === 0 ? { ...r, attrsTruncated: true } : r));
    expect(count(render(workspace(cut)), `class="chip chip-rep"`)).toBe(4);
  });

  it("draws a long value in one line and offers the whole of it, as the cards draw it", () => {
    const long = "x".repeat(300);
    const page = render(workspace(Array.from({ length: 5 }, (_, i) => res(`r${i}`, [attr("policy", "short", long)]))));
    const card = page.slice(page.indexOf(`<details class="rep-card"`), page.indexOf(`<div class="tree">`));
    const line = card.slice(0, card.indexOf(`<details class="rep-full">`));
    expect(line).not.toContain(long);
    const whole = /<details class="rep-full"><summary>Whole value<\/summary>([\s\S]*?)<\/details>/.exec(card)?.[1] ?? "";
    expect(whole).toContain(long);
    const tree = page.slice(page.indexOf(`<div class="tree">`));
    expect(tree).toContain(whole.replace(`class="dl dl-update"`, `class="dl dl-update dl-rep"`));
  });

  it("folds the rows past the first few under +N more", () => {
    const many = tagged(5, () => Array.from({ length: 8 }, (_, p) => attr(`p${p}`, 1, 2)));
    const page = render(workspace(many));
    expect(count(page, `class="rep-row"`)).toBe(9);
    expect(page).toContain(`<details class="rep-more"><summary>+4 more</summary>`);
  });

  it("is left out, with its toolbar controls, when nothing repeats", () => {
    // Markup only: the stylesheet and client script name these classes too.
    const markup = (html: string) => html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, "");
    for (const page of [render(workspace(tagged(4))), render(workspace(tagged(6), 0))].map(markup)) {
      expect(page).toContain(`class="res res-update"`);
      expect(page).not.toContain("rep-card");
      expect(page).not.toContain("js-fold");
      expect(page).not.toContain("rep-active");
      expect(page).not.toContain("fold-rep");
      expect(page).not.toContain("data-rep=");
      expect(page).not.toContain("dl-rep");
    }
  });

  it("says when it counted over a capped resource list", () => {
    const ws = { ...workspace(tagged(5)), resourcesTruncated: { shown: 5, total: 900 } };
    expect(render(ws)).toContain(`Counted over the 5 resources listed here, of 900 in the plan.`);
  });

  it("escapes the path and values", () => {
    const evil = `<img src=x onerror=alert(1)>`;
    const page = render(workspace(Array.from({ length: 5 }, (_, i) => res(`r${i}`, [attr(evil, evil, `${evil}!`)]))));
    expect(page).not.toContain(evil);
    expect(page).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

/* ------------------------------------------------------------------ *
 * pure client functions
 * ------------------------------------------------------------------ */

function clientFunction<T>(name: string): T {
  const source = new RegExp(`\\n {2}function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n {2}\\}\\n`).exec(CLIENT_SOURCE)?.[0] ?? "";
  return new Function(`${source}; return ${name};`)() as T;
}

describe("client filter with a repeated change", () => {
  const filterHas = clientFunction<(f: string, a: string) => boolean>("filterHas");
  const filterRep = clientFunction<(f: string) => string>("filterRep");
  const withRep = clientFunction<(f: string, rep: string) => string>("withRep");
  const toggleFilter = clientFunction<(f: string, a: string) => string>("toggleFilter");

  it("lists a repeated change next to the actions, and takes it out again", () => {
    expect(withRep("all", "3")).toBe("rep:3");
    expect(withRep("update", "3")).toBe("rep:3 update");
    expect(withRep("rep:3 update", "1")).toBe("rep:1 update");
    expect(withRep("rep:3 update", "")).toBe("update");
    expect(withRep("rep:3", "")).toBe("all");
  });

  it("reads the listed change back", () => {
    expect(filterRep("all")).toBe("");
    expect(filterRep("delete rep:12")).toBe("12");
  });

  it("does not let the repeated change narrow the actions", () => {
    expect(filterHas("rep:0", "delete")).toBe(true);
    expect(filterHas("rep:0 update", "delete")).toBe(false);
    expect(filterHas("rep:0 update", "update")).toBe(true);
  });

  it("keeps the listed change while action pills toggle", () => {
    expect(toggleFilter("rep:0", "update")).toBe("rep:0 update");
    expect(toggleFilter("rep:0 update", "update")).toBe("rep:0");
  });
});

/* ------------------------------------------------------------------ *
 * plans end to end
 * ------------------------------------------------------------------ */

type PlanChange = Record<string, unknown>;

/**
 * A plan with one resource per change, all of `type`, in the root module.
 * `action_reason` belongs to the resource, the rest to its change.
 */
function planOf(changes: PlanChange[], type = "aws_instance"): unknown {
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: changes.map(({ action_reason, ...change }, i) => ({
      address: `${type}.r${i}`,
      mode: "managed",
      type,
      name: `r${i}`,
      provider_name: "registry.terraform.io/hashicorp/aws",
      ...(action_reason === undefined ? {} : { action_reason }),
      change: { actions: ["update"], after_unknown: {}, before_sensitive: {}, after_sensitive: {}, ...change },
    })),
  };
}

const parsed = (plan: unknown) => parsePlan(plan, { label: "dev", now: () => new Date(0) });
const roundTrip = (ws: WorkspaceReport) => sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws)) as unknown);
const times = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
const REPLACE = { actions: ["delete", "create"] };

/** `value` under `depth` levels of `{ n: … }`. */
function nested(depth: number, value: unknown): unknown {
  let out = value;
  for (let i = 0; i < depth; i++) out = { n: out };
  return out;
}

/** The resource cards of a page, by address. */
/** A card to its own closing tag: its body holds details of its own. */
function cardOf(page: string, address: string): string {
  const start = page.indexOf(`data-search="${address}`);
  const open = page.lastIndexOf("<details", start);
  const tags = /<details[\s>]|<\/details>/g;
  tags.lastIndex = open;
  let depth = 0;
  for (let m = tags.exec(page); m; m = tags.exec(page)) {
    depth += m[0] === "</details>" ? -1 : 1;
    if (depth === 0) return page.slice(open, m.index);
  }
  return page.slice(open);
}

describe("replacements never fold", () => {
  it("flags a container row that holds the replace path, so it neither repeats nor folds", () => {
    const ws = parsed(
      planOf(times(5, () => ({ ...REPLACE, before: { user_data: { mode: "a" } }, after: { user_data: "b" }, replace_paths: [["user_data", "mode"]] }))),
    );
    expect(ws.resources.every((r) => r.attrs[0]?.forcesReplacement === true)).toBe(true);
    expect(ws.repeated).toEqual([]);
    const page = render(ws);
    expect(count(page, `<span class="forces"># forces replacement</span>`)).toBe(5);
    expect(page).not.toContain(`dl-rep"`);
    expect(page).not.toContain(`class="chip chip-rep"`);
    const report: AggregateReport = { schema: 1, generatedAt: "", workspaces: [ws], counts: ws.counts, meta: {} };
    expect(count(renderComment(report).body, "# forces replacement")).toBe(5);
  });

  it("flags a replace path 15 levels deep where the diff stopped above it", () => {
    const path = times(15, (i) => `l${i}`);
    const deep = (leaf: string) => path.reduceRight<unknown>((inner, key) => ({ [key]: inner }), leaf);
    const ws = parsed(planOf(times(5, () => ({ ...REPLACE, before: { cfg: deep("a") }, after: { cfg: deep("b") }, replace_paths: [["cfg", ...path]] }))));
    expect(ws.resources.every((r) => r.attrs.length === 1 && r.attrs[0]?.forcesReplacement === true)).toBe(true);
    expect(ws.repeated).toEqual([]);
    expect(render(ws)).not.toContain(`class="chip chip-rep"`);
  });

  it("counts a replacement's rows toward a pattern but folds none of them", () => {
    // Replaced for a forcing row, and replaced by replace_triggered_by with none.
    const forced = times(5, () => ({ ...REPLACE, before: { ami: "a", tags: {} }, after: { ami: "b", tags: { CostCenter: "x" } }, replace_paths: [["ami"]] }));
    const triggered = times(5, () => ({ ...REPLACE, before: { tags: {} }, after: { tags: { CostCenter: "x" } }, action_reason: "replace_by_triggers" }));
    for (const changes of [forced, triggered]) {
      const ws = parsed(planOf(changes));
      expect(ws.repeated).toHaveLength(1);
      expect(ws.repeated[0]).toMatchObject({ path: "tags.CostCenter", resourceCount: 5 });
      const page = render(ws);
      expect(page).toContain(`<details class="rep-card" open>`);
      expect(count(page, ` data-rep="0"`)).toBe(5);
      for (let i = 0; i < 5; i++) {
        const card = cardOf(page, `aws_instance.r${i}`);
        expect(card).toContain(`class="res res-replace"`);
        // The only row under its top-level name: a row, not a block.
        expect(card).toContain(`<span class="dl-p">tags.CostCenter</span>`);
        expect(card).not.toContain("dl-rep");
        expect(card).not.toContain("rep-note");
        expect(card).not.toContain("chip-rep");
      }
    }
    expect(render(parsed(planOf(triggered)))).toContain(
      `<span class="rsum-k">Why replaced</span><span class="rsum-v">replacement was triggered by replace_triggered_by <code class="rcode">replace_by_triggers</code></span>`,
    );
  });

  it("still folds the same change on an update next to the replacements", () => {
    const changes = [
      ...times(5, () => ({ ...REPLACE, before: { tags: {} }, after: { tags: { CostCenter: "x" } }, action_reason: "replace_by_triggers" })),
      { before: { tags: {} }, after: { tags: { CostCenter: "x" } } },
    ];
    const page = render(parsed(planOf(changes)));
    const update = cardOf(page, "aws_instance.r5");
    expect(update).toContain(`class="dl dl-add dl-rep"`);
    expect(update).toContain(`+1 repeated change folded (tags.CostCenter)`);
    expect(update).toContain(`class="chip chip-rep"`);
  });
});

describe("rows partly known after apply", () => {
  const plan = planOf(times(6, () => ({ before: { v: "str" }, after: { v: {} }, after_unknown: { v: { inner: true } } })));

  it("join no pattern, fresh or read back from a model", () => {
    const ws = parsed(plan);
    expect(ws.resources.every((r) => r.attrs[0]?.partlyUnknown === true)).toBe(true);
    expect(ws.repeated).toEqual([]);
    const back = roundTrip(ws);
    expect(back.resources.every((r) => r.attrs[0]?.partlyUnknown === true)).toBe(true);
    expect(back.repeated).toEqual([]);
  });

  it("are read from a model only as a real boolean", () => {
    const model = JSON.parse(JSON.stringify(parsed(plan))) as { resources: { attrs: Record<string, unknown>[] }[] };
    for (const r of model.resources) r.attrs[0]!["partlyUnknown"] = "true";
    const back = sanitizeWorkspaceReport(model);
    expect(back.resources[0]?.attrs[0]).not.toHaveProperty("partlyUnknown");
  });
});

describe("values too deep to compare", () => {
  it("never match, fresh or after the model nulls them", () => {
    const plan = planOf([
      ...times(5, () => ({ before: { v: nested(80, "a") }, after: { v: nested(80, "b") } })),
      ...times(5, () => ({ before: { v: nested(80, "a") }, after: { v: nested(80, "EVIL") } })),
    ]);
    const ws = parsed(plan);
    expect(ws.repeated).toEqual([]);
    expect(roundTrip(ws).repeated).toEqual([]);
  });
});

describe("long values in the card", () => {
  const statements = (resource: string) => [
    ...times(8, (i) => ({ Sid: `Read${i}`, Effect: "Allow", Action: ["s3:GetObject", "s3:ListBucket"], Resource: `arn:aws:s3:::bucket-${i}/*` })),
    { Sid: "Last", Effect: "Allow", Action: "s3:PutObject", Resource: resource },
  ];
  const policy = (resource: string) => JSON.stringify({ Version: "2012-10-17", Statement: statements(resource) });

  it("tells apart changes that read the same up to the cut, and prints both tails", () => {
    const plan = planOf(
      times(10, (i) => ({ before: { policy: policy("arn:aws:s3:::old") }, after: { policy: policy(i < 5 ? "arn:aws:s3:::new" : "*") } })),
      "aws_iam_policy",
    );
    expect(policy("*").length).toBeGreaterThan(400);
    const ws = parsed(plan);
    expect(ws.repeated).toHaveLength(2);
    const page = render(ws);
    const card = page.slice(page.indexOf(`<details class="rep-card"`), page.indexOf(`<div class="tree">`));
    expect(count(card, `<span class="rep-same">differs from a change shown alike</span>`)).toBe(2);
    expect(count(card, `<summary>Whole value</summary>`)).toBe(2);
    expect(card).toContain("arn:aws:s3:::new");
    // Each whole value as the plan has it, never parsed and written again.
    expect(card).toContain(`\\&quot;Resource\\&quot;:\\&quot;*\\&quot;}]}&quot;`);
    expect(card).not.toContain("&quot;Resource&quot;: &quot;*&quot;");
  });

  it("never writes a whole value again as JSON: big numbers, repeated keys and escapes stay as sent", () => {
    const doc = (tail: string) => `{"n":12345678901234567890,"big":1e400,"z":-0,"k":1,"k":2,"esc":"\\u0041","pad":"${"p".repeat(400)}","t":"${tail}"}`;
    const plan = planOf(
      times(10, (i) => ({ before: { doc: doc("old") }, after: { doc: doc(i < 5 ? "a" : "b") } })),
      "aws_thing",
    );
    const page = render(parsed(plan));
    const card = page.slice(page.indexOf(`<details class="rep-card"`), page.indexOf(`<div class="tree">`));
    expect(count(card, `<summary>Whole value</summary>`)).toBe(2);
    for (const text of ["12345678901234567890", "1e400", "-0", `\\&quot;k\\&quot;:1,\\&quot;k\\&quot;:2`, "\\\\u0041"]) expect(card).toContain(text);
    expect(card).not.toContain("12345678901234567000");
  });

  it("does not mark changes whose lines differ", () => {
    const page = render(workspace([...tagged(5), ...tagged(5).map((r) => ({ ...r, address: `${r.address}b`, attrs: [attr("tags.Team", undefined, "x")] }))]));
    expect(page).not.toContain(`class="rep-same"`);
  });

  it("says when even the long form is cut", () => {
    const huge = "y".repeat(25000);
    const page = render(workspace(times(5, (i) => res(`r${i}`, [attr("blob", "short", huge)]))));
    expect(page).toContain(`<summary>First 20000 characters</summary>`);
    expect(page).not.toContain(`<summary>Whole value</summary>`);
  });
});

describe("sensitive values", () => {
  const SECRET = "S3CRET-do-not-print";
  const cases: Record<string, PlanChange> = {
    "the whole value": {
      before: { password: `${SECRET}-old` },
      after: { password: SECRET },
      before_sensitive: { password: true },
      after_sensitive: { password: true },
    },
    "part of a container": {
      before: { config: { user: "app", pass: `${SECRET}-old` } },
      after: { config: { user: "app", pass: SECRET } },
      before_sensitive: { config: { pass: true } },
      after_sensitive: { config: { pass: true } },
    },
    "a container emitted whole": {
      before: { config: { pass: `${SECRET}-old` } },
      after: { config: "flat" },
      before_sensitive: { config: { pass: true } },
      after_sensitive: {},
    },
    "one side only": {
      before: { token: "public" },
      after: { token: SECRET },
      after_sensitive: { token: true },
    },
    "a list element": {
      before: { keys: ["k1", `${SECRET}-old`] },
      after: { keys: ["k1", SECRET] },
      before_sensitive: { keys: [false, true] },
      after_sensitive: { keys: [false, true] },
    },
    "a value deeper than the diff walks": {
      before: { deep: nested(15, `${SECRET}-old`) },
      after: { deep: nested(15, SECRET) },
      before_sensitive: { deep: nested(15, true) },
      after_sensitive: { deep: nested(15, true) },
    },
  };

  for (const [name, change] of Object.entries(cases)) {
    it(`never form a pattern or reach the page: ${name}`, () => {
      const ws = parsed(planOf(times(6, () => change)));
      expect(ws.resources.every((r) => r.attrs.length > 0)).toBe(true);
      expect(ws.repeated).toEqual([]);
      expect(roundTrip(ws).repeated).toEqual([]);
      expect(JSON.stringify(ws)).not.toContain(SECRET);
      expect(render(ws)).not.toContain(SECRET);
    });
  }

  it("never form a pattern in the large plan, which changes one secret six times", () => {
    const ws = parsePlan(generateLargePlan(), { label: "large" });
    const rows = ws.resources.flatMap((r) => r.attrs.filter((a) => a.path === "secret_string" && r.action === "update"));
    expect(rows.length).toBeGreaterThanOrEqual(6);
    expect(ws.repeated.some((p) => p.path === "secret_string")).toBe(false);
  });
});
