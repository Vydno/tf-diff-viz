import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { driftOutcome, driftOutcomes, driftTouch, plannedChanges, restoresPrior, sameValue, type Missing } from "../src/core/drift";
import { parsePlan } from "../src/core/parse";
import {
  DRIFT_LONG_CHARS,
  DRIFT_LONG_ROWS,
  DRIFT_PAGE_CHARS,
  FACT_PATHS,
  driftPageBudget,
  outcomeLabel,
  renderDriftPanel,
  renderDriftPanels,
  type DriftBudget,
} from "../src/core/render/drift";
import { renderHtml } from "../src/core/render/html";
import { renderCheckOutput, renderComment, renderJobSummary } from "../src/core/render/markdown";
import { skinPalette } from "../src/core/render/skins";
import { STYLESHEET } from "../src/core/render/theme";
import {
  addCounts,
  DRIFT_OUTCOMES,
  emptyCounts,
  type AggregateReport,
  type AttrChange,
  type ChangeAction,
  type DriftOutcome,
  type ResourceChange,
  type WorkspaceReport,
} from "../src/core/types";
import { pathToString } from "../src/core/util";
import { sanitizeWorkspaceReport } from "../src/core/validate";
import { generateLargePlan } from "../scripts/gen-large-plan";
import { growth } from "./scaling";

/* ------------------------------------------------------------------ *
 * building blocks
 * ------------------------------------------------------------------ */

type Seg = string | number;

function attr(segments: Seg[], extra: Partial<AttrChange> = {}): AttrChange {
  return {
    path: pathToString(segments),
    segments,
    kind: "update",
    before: "old",
    after: "new",
    beforeSensitive: false,
    afterSensitive: false,
    unknown: false,
    forcesReplacement: false,
    ...extra,
  };
}

function res(address: string, action: ChangeAction, attrs: AttrChange[] = [attr(["a"])], extra: Partial<ResourceChange> = {}): ResourceChange {
  return {
    address,
    module: "",
    type: "aws_thing",
    name: "x",
    mode: "managed",
    provider: "aws",
    action,
    createBeforeDestroy: false,
    attrs,
    unchangedCount: 0,
    forcesReplacementPaths: [],
    attrsTruncated: false,
    ...extra,
  };
}

const NONE: Missing = () => "unplanned";
const CUT: Missing = () => "cut";
const outcome = (drift: ResourceChange, planned: ResourceChange[], missing: Missing = NONE): DriftOutcome =>
  driftOutcome(drift, plannedChanges(planned), missing, new Map());

const A = "aws_thing.a";

interface RawEntry {
  address: string;
  actions: string[];
  before?: unknown;
  after?: unknown;
  after_unknown?: unknown;
  before_sensitive?: unknown;
  after_sensitive?: unknown;
  mode?: string;
}

function rawEntry({ address, actions, mode = "managed", ...change }: RawEntry): unknown {
  return {
    address,
    mode,
    type: "aws_thing",
    name: address.slice(address.lastIndexOf(".") + 1),
    provider_name: "registry.terraform.io/hashicorp/aws",
    change: { actions, before: {}, after: {}, after_unknown: {}, before_sensitive: {}, after_sensitive: {}, ...change },
  };
}

function rawPlan(changes: RawEntry[], drift: RawEntry[]): unknown {
  return { format_version: "1.2", terraform_version: "1.9.8", resource_changes: changes.map(rawEntry), resource_drift: drift.map(rawEntry) };
}

const NOW = () => new Date("2026-09-08T10:00:00.000Z");

function page(ws: WorkspaceReport[]): string {
  const report: AggregateReport = {
    schema: 2,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces: ws,
    counts: ws.reduce((sum, w) => addCounts(sum, w.counts), emptyCounts()),
    meta: {},
  };
  return renderHtml(report);
}

const roundTrip = (ws: WorkspaceReport) => sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws)));

/** The Drift panel of a workspace, to the end of its block. */
function driftPanel(html: string, slug: string): string {
  const at = html.indexOf(`id="${slug}--panel-drift"`);
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf("</section>", at) + "</section>".length);
}

interface Row {
  id: string;
  filter: string;
  outcome: string;
  label: string;
  html: string;
}

function rowsOf(panel: string): Row[] {
  const starts = [...panel.matchAll(/<details class="res res-[a-z-]+ dr-row" id="([^"]+)" data-dr="([^"]+)">/g)];
  return starts.map((m, i) => {
    const html = panel.slice(m.index!, i + 1 < starts.length ? starts[i + 1]!.index! : panel.indexOf('<p class="dr-none"'));
    const badge = /<span class="dr-badge dr-([a-z-]+)"><span class="dr-g" aria-hidden="true">[^<]*<\/span>([^<]*)<\/span>/.exec(html)!;
    return { id: m[1]!, filter: m[2]!, outcome: badge[1]!, label: badge[2]!, html };
  });
}

const factOf = (row: Row) => /<p class="dr-fact">([^]*?)<\/p>/.exec(row.html)![1]!;

/** A plan with one drift entry of every outcome a full plan can have. */
const EVERY = rawPlan(
  [
    // Touched, and set back to the value from before the drift.
    { address: "aws_thing.touched", actions: ["update"], before: { tags: { Owner: "b", Team: "x" } }, after: { tags: { Owner: "a", Team: "y" } } },
    { address: "aws_thing.untouched", actions: ["update"], before: { name: "x" }, after: { name: "y" } },
    { address: "aws_thing.noop", actions: ["no-op"], before: { size: 2 }, after: { size: 2 } },
    { address: "aws_thing.gone", actions: ["create"], before: null, after: { id: "1" } },
    { address: "aws_thing.other_kind", actions: ["delete"], before: { size: 2 }, after: null },
    { address: "aws_thing.empty", actions: ["update"], before: { name: "x" }, after: { name: "y" } },
  ],
  [
    { address: "aws_thing.touched", actions: ["update"], before: { tags: { Owner: "a", Team: "x" } }, after: { tags: { Owner: "b", Team: "x" } } },
    { address: "aws_thing.untouched", actions: ["update"], before: { size: 1 }, after: { size: 2 } },
    { address: "aws_thing.unplanned", actions: ["update"], before: { size: 1 }, after: { size: 2 } },
    { address: "aws_thing.noop", actions: ["update"], before: { size: 1 }, after: { size: 2 } },
    { address: "aws_thing.gone", actions: ["delete"], before: { id: "1" }, after: null },
    { address: "aws_thing.gone_for_good", actions: ["delete"], before: { id: "2" }, after: null },
    { address: "aws_thing.other_kind", actions: ["update"], before: { size: 1 }, after: { size: 2 } },
    { address: "aws_thing.empty", actions: ["update"], before: { size: 1 }, after: { size: 1 } },
  ],
);

const LABELS: Record<string, [DriftOutcome, string, string]> = {
  "aws_thing.touched": ["touched", "Planned change touches this", "touched"],
  "aws_thing.untouched": ["untouched", "Planned change does not touch these attributes", "not-touched"],
  "aws_thing.unplanned": ["unplanned", "No change planned for this resource", "not-touched"],
  "aws_thing.noop": ["unplanned", "No change planned for this resource", "not-touched"],
  "aws_thing.gone": ["deleted-create", "Deleted outside terraform; create planned", "deleted"],
  "aws_thing.gone_for_good": ["deleted-unplanned", "Deleted outside terraform; no change planned", "deleted"],
  "aws_thing.other_kind": ["planned-other", "Planned change: destroy", "other"],
  "aws_thing.empty": ["other", "Drift detected", "other"],
};

/* ------------------------------------------------------------------ *
 * outcomes
 * ------------------------------------------------------------------ */

describe("driftOutcome", () => {
  it("is touched where a drifted path equals a planned one", () => {
    expect(outcome(res(A, "update", [attr(["tags", "Owner"])]), [res(A, "update", [attr(["tags", "Owner"])])])).toBe("touched");
  });

  it("is touched where a drifted path lies inside a planned one, or contains one", () => {
    expect(outcome(res(A, "update", [attr(["tags", "Owner"])]), [res(A, "update", [attr(["tags"])])])).toBe("touched");
    expect(outcome(res(A, "update", [attr(["tags"])]), [res(A, "update", [attr(["tags", "Owner"])])])).toBe("touched");
  });

  it("compares nested and indexed paths segment by segment", () => {
    const drift = res(A, "update", [attr(["ingress", 0, "cidr_blocks", 1])]);
    expect(outcome(drift, [res(A, "update", [attr(["ingress", 0])])])).toBe("touched");
    expect(outcome(drift, [res(A, "update", [attr(["ingress", 1])])])).toBe("untouched");
    expect(outcome(drift, [res(A, "update", [attr(["ingress", 0, "cidr_blocks", 0])])])).toBe("untouched");
  });

  it("does not take a text prefix for a path prefix", () => {
    expect(outcome(res(A, "update", [attr(["tag"])]), [res(A, "update", [attr(["tags"])])])).toBe("untouched");
    expect(outcome(res(A, "update", [attr(["tags"])]), [res(A, "update", [attr(["tag"])])])).toBe("untouched");
    // One key with a dot in it, against two keys.
    expect(outcome(res(A, "update", [attr(["a.b"])]), [res(A, "update", [attr(["a", "b"])])])).toBe("untouched");
  });

  it("is untouched, not touched, on an address match alone", () => {
    expect(outcome(res(A, "update", [attr(["size"])]), [res(A, "update", [attr(["name"])])])).toBe("untouched");
  });

  it("treats a planned replace as an update", () => {
    expect(outcome(res(A, "update", [attr(["size"])]), [res(A, "replace", [attr(["size"])])])).toBe("touched");
    expect(outcome(res(A, "update", [attr(["size"])]), [res(A, "replace", [attr(["name"])])])).toBe("untouched");
  });

  it("is unplanned with no planned change, or a no-op one", () => {
    expect(outcome(res(A, "update"), [])).toBe("unplanned");
    expect(outcome(res(A, "update"), [res(A, "no-op", [])])).toBe("unplanned");
    expect(outcome(res(A, "delete"), [res(A, "no-op", [])])).toBe("deleted-unplanned");
  });

  it("names deletions", () => {
    expect(outcome(res(A, "delete"), [res(A, "create")])).toBe("deleted-create");
    expect(outcome(res(A, "delete"), [])).toBe("deleted-unplanned");
    expect(outcome(res(A, "delete"), [res(A, "update")])).toBe("planned-other");
    expect(outcome(res(A, "delete"), [res(A, "replace")])).toBe("planned-other");
  });

  it("names a planned change of another kind", () => {
    for (const action of ["delete", "create", "read", "forget"] as const) {
      expect(outcome(res(A, "update"), [res(A, action)])).toBe("planned-other");
    }
  });

  it("cannot rule out a cut attribute list", () => {
    // Either side cut, and nothing found among the rows kept.
    expect(outcome(res(A, "update", [attr(["size"])], { attrsTruncated: true }), [res(A, "update", [attr(["name"])])])).toBe("incomplete");
    expect(outcome(res(A, "update", [attr(["size"])]), [res(A, "update", [attr(["name"])], { attrsTruncated: true })])).toBe("incomplete");
    // What was found still counts.
    expect(outcome(res(A, "update", [attr(["size"])], { attrsTruncated: true }), [res(A, "update", [attr(["size"])])])).toBe("touched");
  });

  it("leaves out a row whose path text and segments disagree, and says it cannot tell", () => {
    const lying = attr(["size"], { path: "name" });
    expect(outcome(res(A, "update", [lying]), [res(A, "update", [attr(["name"])])])).toBe("incomplete");
    expect(outcome(res(A, "update", [attr(["name"])]), [res(A, "update", [lying])])).toBe("incomplete");
  });

  it("says cut for an address past a cut list, and only then", () => {
    expect(outcome(res(A, "update"), [], CUT)).toBe("cut");
    expect(outcome(res(A, "delete"), [], CUT)).toBe("cut");
    // An address the list holds is decided from it.
    expect(outcome(res(A, "update", [attr(["size"])]), [res(A, "update", [attr(["size"])])], CUT)).toBe("touched");
  });

  it("relates nothing else to a planned change", () => {
    expect(outcome(res(A, "create"), [res(A, "update")])).toBe("other");
    expect(outcome(res(A, "update", [attr(["a"])], { mode: "data" }), [res(A, "update")])).toBe("other");
    expect(outcome(res(A, "update", [attr(["a"])], { deposed: "abc" }), [res(A, "update")])).toBe("other");
    // Two planned changes claim the address.
    expect(outcome(res(A, "update"), [res(A, "update"), res(A, "update")])).toBe("other");
    // Only a deposed object's change is listed there.
    expect(outcome(res(A, "update"), [res(A, "delete", [attr(["a"])], { deposed: "abc" })])).toBe("other");
    // No attribute rows to compare.
    expect(outcome(res(A, "update", []), [res(A, "update")])).toBe("other");
  });

  it("keys addresses and paths by Map, never by plain object", () => {
    for (const address of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
      expect(outcome(res(address, "update"), [])).toBe("unplanned");
      expect(outcome(res(address, "update", [attr([address])]), [res(address, "update", [attr([address])])])).toBe("touched");
      expect(outcome(res(A, "update", [attr([address])]), [res(A, "update", [attr(["a"])])])).toBe("untouched");
      expect(outcome(res(A, "update", [attr([address, "x"])]), [res(A, "update", [attr(["a"])])])).toBe("untouched");
    }
  });

  it("is linear: 1,250 and 10,000 drift entries of 50 attributes", () => {
    let out: DriftOutcome[] = [];
    const prepare = (n: number) => {
      const planned: ResourceChange[] = [];
      const drift: ResourceChange[] = [];
      for (let i = 0; i < n; i++) {
        const rows = (side: string) => Array.from({ length: 50 }, (_, j) => attr(["tags", `${side}${j}`, j]));
        planned.push(res(`aws_thing.r${i}`, "update", rows("p")));
        drift.push(res(`aws_thing.r${i}`, "update", rows("d")));
      }
      return () => {
        const index = plannedChanges(planned);
        const cache = new Map();
        out = drift.map((d) => driftOutcome(d, index, NONE, cache));
      };
    };
    // 10,000 entries once take about as long as 1,250 entries eight times
    // (a ratio near 1), however busy the machine. Looking each address up by
    // going through the planned changes in turn gives over 2 here, and
    // more the longer the lists.
    const { ratio } = growth(prepare, 1_250, 8);
    expect(ratio).toBeLessThan(1.6);
    expect(out).toHaveLength(10_000);
    expect(new Set(out)).toEqual(new Set(["untouched"]));
  }, 60_000);
});

describe("back to the value before the drift", () => {
  const drifted = (extra: Partial<AttrChange> = {}) => attr(["size"], { before: 1, after: 2, ...extra });
  const planned = (extra: Partial<AttrChange> = {}) => attr(["size"], { before: 2, after: 1, ...extra });

  it("holds where the planned value equals the value before the drift", () => {
    expect(restoresPrior(drifted(), planned())).toBe(true);
    expect(restoresPrior(drifted(), planned({ after: 3 }))).toBe(false);
  });

  it("is never stated for a sensitive or unknown value", () => {
    expect(restoresPrior(drifted({ beforeSensitive: true }), planned())).toBe(false);
    expect(restoresPrior(drifted(), planned({ afterSensitive: true }))).toBe(false);
    expect(restoresPrior(drifted({ unknown: true }), planned())).toBe(false);
    expect(restoresPrior(drifted(), planned({ unknown: true }))).toBe(false);
    expect(restoresPrior(drifted(), planned({ partlyUnknown: true }))).toBe(false);
    expect(restoresPrior(drifted({ partlyUnknown: true }), planned())).toBe(false);
  });

  it("counts absent as a value only where the row's kind says so", () => {
    // Added outside terraform, and the plan removes it again.
    expect(restoresPrior(drifted({ kind: "add", before: undefined }), planned({ kind: "remove", after: undefined }))).toBe(true);
    // Absent without the kind to say so: not provable.
    expect(restoresPrior(drifted({ before: undefined }), planned({ kind: "remove", after: undefined }))).toBe(false);
    expect(restoresPrior(drifted({ kind: "add", before: undefined }), planned())).toBe(false);
  });

  it("compares values exactly: numbers only as safe integers, key order aside", () => {
    expect(sameValue(12345678901234567890, 12345678901234567000)).toBe(false);
    expect(sameValue(0.1, 0.1)).toBe(false);
    expect(sameValue(42, 42)).toBe(true);
    expect(sameValue("1", 1)).toBe(false);
    expect(sameValue({ a: 1, b: [true, null] }, { b: [true, null], a: 1 })).toBe(true);
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
    expect(sameValue(JSON.parse('{"__proto__": 1}'), JSON.parse('{"__proto__": 1}'))).toBe(true);
    expect(sameValue(JSON.parse('{"__proto__": 1}'), {})).toBe(false);
    // Deep enough that a model may have cut it: refused.
    let deep: unknown = 1;
    for (let i = 0; i < 70; i++) deep = [deep];
    expect(sameValue(deep as never, deep as never)).toBe(false);
  });

  it("needs the planned change to set the exact path, once", () => {
    const drift = res(A, "update", [drifted()]);
    expect(driftTouch(drift, res(A, "update", [planned()]), new Map()).restored).toHaveLength(1);
    // Touched through a parent path: which value the plan sets there is not a row of its own.
    expect(driftTouch(res(A, "update", [attr(["size", "x"], { before: 1, after: 2 })]), res(A, "update", [planned()]), new Map())).toEqual({
      changed: [],
      held: [{ path: "size", attrs: [expect.objectContaining({ path: "size.x" })] }],
      restored: [],
    });
    // Two planned rows on one path: neither is taken.
    expect(driftTouch(drift, res(A, "update", [planned(), planned()]), new Map()).restored).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ *
 * parse and validate
 * ------------------------------------------------------------------ */

describe("outcomes in the model", () => {
  it("parse states one for every drift entry", () => {
    const ws = parsePlan(EVERY, { label: "dev", now: NOW });
    expect(Object.fromEntries(ws.drift.map((d) => [d.address, d.outcome]))).toEqual(
      Object.fromEntries(Object.entries(LABELS).map(([address, [o]]) => [address, o])),
    );
  });

  it("says cut only for an address past the `maxResources` cut", () => {
    // Destroys sort first, so the cut at 1 keeps aws_thing.other_kind.
    const ws = parsePlan(EVERY, { label: "dev", now: NOW, maxResources: 1 });
    expect(ws.resources.map((r) => r.address)).toEqual(["aws_thing.other_kind"]);
    expect(Object.fromEntries(ws.drift.map((d) => [d.address, d.outcome]))).toEqual({
      "aws_thing.touched": "cut",
      "aws_thing.untouched": "cut",
      // Not in the plan at all, or a no-op there: known from the whole plan.
      "aws_thing.unplanned": "unplanned",
      "aws_thing.noop": "unplanned",
      "aws_thing.gone": "cut",
      "aws_thing.gone_for_good": "deleted-unplanned",
      "aws_thing.other_kind": "planned-other",
      "aws_thing.empty": "cut",
    });
  });

  const fixtures = readdirSync(join(__dirname, "..", "fixtures")).filter((f) => /^plan.*\.json$/.test(f));
  const inputs: [string, () => unknown][] = [
    ...fixtures.map((f): [string, () => unknown] => [f, () => JSON.parse(readFileSync(join(__dirname, "..", "fixtures", f), "utf8"))]),
    ["generated", () => generateLargePlan()],
    ["every", () => EVERY],
  ];
  for (const [name, input] of inputs) {
    it(`reads back the same from the model: ${name}`, () => {
      for (const options of [{}, { maxResources: 3 }, { maxResources: 1, includeDataSources: true }]) {
        let ws: WorkspaceReport;
        try {
          ws = parsePlan(input(), { label: "dev", now: NOW, ...options });
        } catch {
          return; // a fixture that is not a plan
        }
        expect(roundTrip(ws).drift.map((d) => d.outcome)).toEqual(ws.drift.map((d) => d.outcome));
      }
    });
  }

  it("the generated plan has every outcome, cut with a small maxResources", () => {
    const seen = new Set<DriftOutcome | undefined>();
    for (const options of [{}, { maxResources: 3 }]) {
      for (const d of parsePlan(generateLargePlan(), { label: "big", now: NOW, ...options }).drift) seen.add(d.outcome);
    }
    expect([...seen].sort()).toEqual([...DRIFT_OUTCOMES].sort());
  });

  const model = (resources: unknown[], drift: unknown[], extra: Record<string, unknown> = {}) => ({
    schema: 2,
    label: "dev",
    slug: "dev",
    generatedAt: "2026-09-08T10:00:00.000Z",
    counts: emptyCounts(),
    resources,
    drift,
    outputs: [],
    providers: [],
    ...extra,
  });
  const plain = (r: ResourceChange) => JSON.parse(JSON.stringify(r)) as Record<string, unknown>;

  it("decides every outcome again from the model's own lists", () => {
    const planned = plain(res(A, "update", [attr(["name"])]));
    for (const claim of ["touched", "unplanned", "deleted-create", "cut", "other"]) {
      const ws = sanitizeWorkspaceReport(model([planned], [{ ...plain(res(A, "update", [attr(["size"])])), outcome: claim }]));
      expect(ws.drift[0]!.outcome).toBe("untouched");
    }
    // A planned change that does touch it, whatever the model says.
    const touching = plain(res(A, "update", [attr(["size"])]));
    const ws = sanitizeWorkspaceReport(model([touching], [{ ...plain(res(A, "update", [attr(["size"])])), outcome: "untouched" }]));
    expect(ws.drift[0]!.outcome).toBe("touched");
  });

  it("never shows a value the enum does not have", () => {
    for (const claim of ["__proto__", "constructor", "<script>alert(1)</script>", 3, null, ["touched"], { touched: true }, "TOUCHED"]) {
      const ws = sanitizeWorkspaceReport(model([], [{ ...plain(res(A, "update")), outcome: claim }]));
      expect(ws.drift[0]!.outcome).toBe("unplanned");
      expect(DRIFT_OUTCOMES).toContain(ws.drift[0]!.outcome);
    }
  });

  it("takes a model's word only for 'no change planned' past its own cut", () => {
    const cut = { resourcesTruncated: { shown: 0, total: 5 } };
    const say = (action: ChangeAction, claim: unknown) =>
      sanitizeWorkspaceReport(model([], [{ ...plain(res(A, action)), outcome: claim }], cut)).drift[0]!.outcome;
    expect(say("update", "unplanned")).toBe("unplanned");
    expect(say("delete", "deleted-unplanned")).toBe("deleted-unplanned");
    // Anything else claimed for an address the cut list lacks is unknown.
    expect(say("update", "touched")).toBe("cut");
    expect(say("update", "untouched")).toBe("cut");
    expect(say("delete", "deleted-create")).toBe("cut");
    expect(say("delete", "unplanned")).toBe("cut");
    expect(say("update", "deleted-unplanned")).toBe("cut");
  });

  it("knows a list is cut from the banner, or from holding more than a rebuild keeps", () => {
    const entry = { ...plain(res(A, "update")), outcome: "touched" };
    // A cut the rebuilt report would not show is no cut.
    expect(sanitizeWorkspaceReport(model([], [entry], { resourcesTruncated: "yes" })).drift[0]!.outcome).toBe("unplanned");
    const many = Array.from({ length: 20_001 }, (_, i) => plain(res(`aws_thing.r${i}`, "update", [])));
    expect(sanitizeWorkspaceReport(model(many, [entry])).drift[0]!.outcome).toBe("cut");
  });

  it("leaves an older model's drift without an outcome, and the row neutral", () => {
    const ws = parsePlan(EVERY, { label: "dev", now: NOW });
    const old = JSON.parse(JSON.stringify(ws));
    for (const d of old.drift) delete d.outcome;
    const read = sanitizeWorkspaceReport(old);
    expect(read.drift.map((d) => d.outcome)).toEqual(read.drift.map(() => undefined));
    const rows = rowsOf(driftPanel(page([read]), read.slug));
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      expect([row.outcome, row.label, row.filter]).toEqual(["other", "Drift detected", "other"]);
      // The link to a planned card stays: that the card exists is a fact.
      expect(factOf(row)).toMatch(/^The model this report was built from does not say what the plan does about this drift\.( <a class="dr-link |$)/);
    }
  });

  it("changes no count, and nothing in markdown", () => {
    const ws = parsePlan(EVERY, { label: "dev", now: NOW });
    const bare = JSON.parse(JSON.stringify(ws)) as WorkspaceReport;
    for (const d of bare.drift) delete d.outcome;
    const report = (w: WorkspaceReport): AggregateReport => ({
      schema: 2,
      generatedAt: "2026-09-08T10:00:00.000Z",
      workspaces: [w],
      counts: addCounts(emptyCounts(), w.counts),
      meta: {},
    });
    expect(ws.counts).toEqual(bare.counts);
    expect(renderComment(report(ws))).toEqual(renderComment(report(bare)));
    expect(renderJobSummary(report(ws))).toEqual(renderJobSummary(report(bare)));
    expect(renderCheckOutput(ws)).toEqual(renderCheckOutput(bare));
    // "Drift detected" heads the summary's drift section as before.
    for (const [, label] of Object.values(LABELS)) {
      if (label !== "Drift detected") expect(renderJobSummary(report(ws))).not.toContain(label);
    }
  });
});

/* ------------------------------------------------------------------ *
 * the panel
 * ------------------------------------------------------------------ */

describe("Drift panel", () => {
  const ws = parsePlan(EVERY, { label: "dev", now: NOW });
  const html = page([ws]);
  const panel = driftPanel(html, ws.slug);
  const rows = rowsOf(panel);

  it("has one row per drift entry, with its exact label", () => {
    expect(rows.map((r) => r.id)).toEqual(ws.drift.map((d) => `dev-drift--${d.address.replace(/[^A-Za-z0-9_.-]+/g, "-")}`));
    const byAddress = new Map(ws.drift.map((d, i) => [d.address, rows[i]!]));
    for (const [address, [o, label, filter]] of Object.entries(LABELS)) {
      const row = byAddress.get(address)!;
      expect([row.outcome, row.label, row.filter]).toEqual([o, label, filter]);
    }
  });

  it("labels every outcome as listed", () => {
    expect(DRIFT_OUTCOMES.map((o) => outcomeLabel(o, undefined, 1234))).toEqual([
      "Planned change touches this",
      "Planned change does not touch these attributes",
      "No change planned for this resource",
      "Deleted outside terraform; create planned",
      "Deleted outside terraform; no change planned",
      "Other planned change",
      "Planned change not fully in this report (attributes cut)",
      "Planned change not in this report (list cut at 1,234)",
      "Drift detected",
    ]);
    expect(outcomeLabel("planned-other", "forget", 1)).toBe("Planned change: forget");
  });

  it("draws an outcome outside the enum as 'other' when a report skipped validation", () => {
    // validate.ts never lets one through; a hand-built report still must not break the page.
    const odd = { ...ws, drift: ws.drift.map((d) => ({ ...d, outcome: "<b>claimed</b>" as unknown as DriftOutcome })) };
    const rows = rowsOf(driftPanel(page([odd]), odd.slug));
    expect(rows).toHaveLength(ws.drift.length);
    expect(new Set(rows.map((r) => [r.outcome, r.label, r.filter].join("|")))).toEqual(new Set(["other|Drift detected|other"]));
    expect(page([odd])).not.toContain("<b>claimed");
  });

  it("states the facts of each row", () => {
    const fact = (address: string) => factOf(rows.find((r) => r.html.includes(`<span class="addr-own">${address}</span>`))!);
    expect(fact("aws_thing.touched")).toContain("The planned update also changes <code>tags.Owner</code>. Its planned value is the value from before the drift.");
    expect(fact("aws_thing.untouched")).toContain("The planned update changes none of the drifted attributes.");
    expect(fact("aws_thing.unplanned")).toBe("The plan has no change for this resource: it is not in the plan's resource changes, or is a no-op there.");
    expect(fact("aws_thing.empty")).toMatch(/^This report does not relate this drift to a planned change\. <a class="dr-link /);
    expect(fact("aws_thing.gone")).toContain("Deleted outside terraform. The plan creates this address.");
    expect(fact("aws_thing.gone_for_good")).toBe("Deleted outside terraform. The plan has no change for this address.");
    expect(fact("aws_thing.other_kind")).toContain("The plan&#39;s change for this resource: destroy.");
  });

  it("flags a row whose every drifted value the plan sets back", () => {
    const flagged = rows.filter((r) => r.html.includes("dr-back"));
    expect(flagged.map((r) => r.outcome)).toEqual(["touched"]);
    expect(flagged[0]!.html).toContain(`<span class="flag dr-back">back to the value before the drift</span>`);
  });

  it("links to the planned change's card in Changes, with the address in the link text", () => {
    for (const row of rows) {
      const link = /<a class="dr-link js-jump" href="([^"]+)">([^]*?)<\/a>/.exec(row.html);
      const planned = ["touched", "untouched", "deleted-create", "planned-other", "other"].includes(row.outcome);
      expect(link !== null).toBe(planned);
      if (!link) continue;
      const anchor = decodeURIComponent(link[1]!.split("/")[2]!);
      expect(link[1]).toBe(`#dev/changes/${encodeURIComponent(anchor)}`);
      // The link reaches a card the Changes panel holds.
      const card = html.indexOf(`id="${anchor}"`);
      expect(card).toBeGreaterThan(html.indexOf('data-panel="changes"'));
      expect(card).toBeLessThan(html.indexOf('data-panel="outputs"') === -1 ? html.indexOf('data-panel="drift"') : html.indexOf('data-panel="outputs"'));
      expect(link[2]).toMatch(/^See planned change in Changes<span class="sr"> for aws_thing\.[a-z_]+<\/span>$/);
    }
  });

  it("counts each filter from the rows", () => {
    const button = (value: string) => new RegExp(`data-dr-f="${value}" aria-pressed="(true|false)">([^<]*)<span class="n">(\\d+)</span>`).exec(panel);
    expect(button("all")!.slice(1)).toEqual(["true", "All", String(rows.length)]);
    for (const [value, label] of [
      ["touched", "Planned change touches this"],
      ["not-touched", "No planned change to the drifted attributes"],
      ["deleted", "Deleted outside terraform"],
      ["other", "Other outcomes"],
    ]) {
      expect(button(value!)!.slice(1)).toEqual(["false", label, String(rows.filter((r) => r.filter === value).length)]);
    }
    expect(panel).toContain(`role="group" aria-label="Filter drift by outcome"`);
  });

  it("has buttons for the three outcomes the tab is about at 0 too, and 'Other' only with a row", () => {
    const one = parsePlan(rawPlan([], [{ address: A, actions: ["update"], before: { a: 1 }, after: { a: 2 } }]), { label: "one", now: NOW });
    const p = driftPanel(page([one]), one.slug);
    expect([...p.matchAll(/data-dr-f="([^"]+)"/g)].map((m) => m[1])).toEqual(["all", "touched", "not-touched", "deleted"]);
    expect(p).toContain(`data-dr-f="deleted" aria-pressed="false">Deleted outside terraform<span class="n">0</span>`);
  });

  it("explains only the outcomes the rows have", () => {
    const defs = /<details class="dr-defs">([^]*?)<\/details>/.exec(panel)![1]!;
    expect([...defs.matchAll(/<li><b>([^<]*)<\/b>/g)].map((m) => m[1])).toEqual([
      "Planned change touches this",
      "Planned change does not touch these attributes",
      "No change planned for this resource",
      "Deleted outside terraform; create planned",
      "Deleted outside terraform; no change planned",
      "Other planned change",
      "Drift detected",
    ]);
    expect(panel).toContain("The plan does not say why a change is or is not planned, and neither does this tab.");
  });

  it("names the truncation in the row", () => {
    const cut = parsePlan(EVERY, { label: "dev", now: NOW, maxResources: 1 });
    const cutRows = rowsOf(driftPanel(page([cut]), cut.slug));
    const row = cutRows.find((r) => r.outcome === "cut")!;
    expect(row.label).toBe("Planned change not in this report (list cut at 1)");
    expect(factOf(row)).toBe(
      "The resource list in this report was cut at 1 and this resource is not in what is left: any planned change for it is not in this report.",
    );
    const incomplete = parsePlan(
      rawPlan(
        [{ address: A, actions: ["update"], before: { name: "x", b: 1, c: 1 }, after: { name: "y", b: 2, c: 2 } }],
        [{ address: A, actions: ["update"], before: { size: 1, d: 1, e: 1 }, after: { size: 2, d: 2, e: 2 } }],
      ),
      { label: "inc", now: NOW, maxAttrsPerResource: 2 },
    );
    const inc = rowsOf(driftPanel(page([incomplete]), incomplete.slug))[0]!;
    // Both lists cut at 2 of 3.
    expect([inc.outcome, inc.label]).toEqual(["incomplete", "Drifted and planned attributes not all in this report"]);
  });

  it("escapes hostile addresses, paths and values everywhere", () => {
    const evil = `aws_thing.x["<img src=x onerror=alert(1)>&\\"'"]`;
    const key = `<script>alert("k")</script>`;
    const hostile = parsePlan(
      rawPlan(
        [{ address: evil, actions: ["update"], before: { [key]: "a" }, after: { [key]: "b" } }],
        [{ address: evil, actions: ["update"], before: { [key]: "b" }, after: { [key]: `</p><b>"v"</b>` } }],
      ),
      { label: "evil", now: NOW },
    );
    const p = driftPanel(page([hostile]), hostile.slug);
    // The template writes `<b>` for its own labels; the plan's `<b>` follows `</p>`.
    expect(p).not.toMatch(/<img|<script|<\/p><b>|<b>"v"/);
    expect(p).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(p).toContain("&lt;script&gt;alert(\\&quot;k\\&quot;)&lt;/script&gt;");
    expect(p).toContain("&lt;/p&gt;&lt;b&gt;");
    expect(rowsOf(p)[0]!.outcome).toBe("touched");
  });

  it("draws the plan's strings exactly in a drift body", () => {
    // Long enough to draw as a document, where the old body parsed and rewrote it.
    const text = `{"n": 12345678901234567890, "a": 1, "a": 2, "pad": "${"p".repeat(300)}"}`;
    const exact = parsePlan(rawPlan([], [{ address: A, actions: ["update"], before: { doc: "{}" }, after: { doc: text } }]), { label: "x", now: NOW });
    const p = driftPanel(page([exact]), exact.slug);
    expect(p).toContain("12345678901234567890");
    expect(p).not.toContain("12345678901234567000");
    expect(p).toContain(`<li class="la" data-n="2">  &quot;a&quot;: 1,</li><li class="la" data-n="3">  &quot;a&quot;: 2,</li>`);
    expect(p).toContain("  &quot;n&quot;: 12345678901234567890,");
  });

  it("never writes a sensitive value, nor an equality fact about one", () => {
    const secret = "SECRET-DRIFT-4242";
    const planSecret = rawPlan(
      [{ address: A, actions: ["update"], before: { pw: "x" }, after: { pw: secret }, after_sensitive: { pw: true }, before_sensitive: { pw: true } }],
      [{ address: A, actions: ["update"], before: { pw: secret }, after: { pw: "x" }, before_sensitive: { pw: true }, after_sensitive: { pw: true } }],
    );
    const w = parsePlan(planSecret, { label: "s", now: NOW });
    const report: AggregateReport = { schema: 2, generatedAt: "x", workspaces: [w], counts: w.counts, meta: {} };
    expect(JSON.stringify(w)).not.toContain(secret);
    expect(page([w])).not.toContain(secret);
    expect(page([roundTrip(w)])).not.toContain(secret);
    expect(renderComment(report)).not.toContain(secret);
    expect(renderJobSummary(report)).not.toContain(secret);
    const row = rowsOf(driftPanel(page([w]), w.slug))[0]!;
    expect(row.outcome).toBe("touched");
    expect(row.html).not.toContain("value from before the drift");
    expect(row.html).not.toContain("dr-back");
  });
});

describe("Drift budgets", () => {
  it("are these numbers", () => {
    expect([DRIFT_PAGE_CHARS, DRIFT_LONG_ROWS, DRIFT_LONG_CHARS, FACT_PATHS]).toEqual([10_000_000, 50_000, 3_000_000, 10]);
    const budget = driftPageBudget(3);
    expect(budget.share).toEqual({ long: { rows: 16_666, chars: 1_000_000 }, chars: 3_333_333 });
    expect(budget.waiting).toBe(3);
  });

  const many = (n: number, address = (i: number) => `aws_thing.r${i}`) =>
    parsePlan(
      rawPlan(
        [],
        Array.from({ length: n }, (_, i) => ({ address: address(i), actions: ["update"], before: { size: i }, after: { size: i + 1 } })),
      ),
      { label: "many", now: NOW },
    );
  const placedOf = (w: WorkspaceReport) => w.drift.map((res, index) => ({ res, anchor: `d${index}`, index, open: false }));
  const budgetOf = (chars: number): DriftBudget => ({
    long: { rows: 100, chars: 10_000 },
    chars,
    waiting: 1,
    share: { long: { rows: 100, chars: 10_000 }, chars },
  });

  it("lists the rows first, and says what it could not draw", () => {
    const w = many(3);
    const none = renderDriftPanel(w, placedOf(w), [], budgetOf(0));
    expect(rowsOf(none)).toHaveLength(0);
    expect(none).toContain("3 more drifted resources not drawn: this page reached its budget for drift (10,000,000 characters).");
    expect(none).not.toContain('data-dr-f="all"');
    // Rows fit, bodies do not.
    const rowsOnly = renderDriftPanel(w, placedOf(w), [], budgetOf(3_999));
    expect(rowsOf(rowsOnly)).toHaveLength(3);
    expect(rowsOnly).toContain(
      "No detail drawn for 3 drifted resources: they do not fit in what is left of this page&#39;s budget for drift (10,000,000 characters). Their rows still say what the plan does about them.",
    );
    expect(rowsOnly).toContain(`data-dr-f="all" aria-pressed="true">All<span class="n">3</span>`);
  });

  it("draws no more than its budget, the notes that stand in for bodies included", () => {
    const w = many(400);
    for (const chars of [0, 500, 3_999, 6_000, 20_000, 60_000, 200_000]) {
      const html = renderDriftPanel(w, placedOf(w), [], budgetOf(chars));
      // The rows, from the start of the list to the end of its last row.
      const start = html.indexOf('<div class="dr-list">') + '<div class="dr-list">'.length;
      const end = html.lastIndexOf("</details>") + "</details>".length;
      const list = rowsOf(html).length === 0 ? "" : html.slice(start, end);
      expect(list.length).toBeLessThanOrEqual(chars);
    }
    // With room for every row and no body, every row says why it has none.
    const tight = renderDriftPanel(w, placedOf(w), [], budgetOf(400 * 1_000));
    expect(rowsOf(tight)).toHaveLength(400);
  });

  it("stops a hostile page at its budget, without throwing", () => {
    const w = many(1_200, (i) => `aws_thing.r${i}_${"x".repeat(9_000)}`);
    const started = performance.now();
    const html = page([w]);
    expect(performance.now() - started).toBeLessThan(5_000);
    const p = driftPanel(html, w.slug);
    const drawn = rowsOf(p).length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(1_200);
    expect(p).toContain(`${(1_200 - drawn).toLocaleString("en-US")} more drifted resource`);
    expect(p.length).toBeLessThan(DRIFT_PAGE_CHARS + 100_000);
  });
});

/* ------------------------------------------------------------------ *
 * how a row matched, and why it is incomplete
 * ------------------------------------------------------------------ */

/** A workspace of these planned changes and drift entries, outcomes decided as parse decides them. */
function workspace(resources: ResourceChange[], drift: ResourceChange[]): WorkspaceReport {
  const base = parsePlan(rawPlan([], []), { label: "hand", now: NOW });
  const outcomes = driftOutcomes(drift, resources, NONE);
  return { ...base, resources, drift: drift.map((d, i) => ({ ...d, outcome: outcomes[i]! })) };
}

const placedRows = (w: WorkspaceReport) => w.drift.map((res, index) => ({ res, anchor: `d${index}`, index, open: false }));
const panelOf = (w: WorkspaceReport) => renderDriftPanel(w, placedRows(w), [], driftPageBudget());

describe("how a touched row matched", () => {
  const drifted: RawEntry = { address: A, actions: ["update"], before: { rule: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }, after: { rule: [{ x: 9, y: 1 }, { x: 2, y: 2 }] } };
  const rowFor = (planned: RawEntry) => {
    const ws = parsePlan(rawPlan([planned], [drifted]), { label: "m", now: NOW });
    return rowsOf(driftPanel(page([ws]), ws.slug))[0]!;
  };
  const HELD = /^The planned update changes <code>rule<\/code>, which holds the drifted <code>rule\[0\]\.x<\/code>\. <a class="dr-link /;

  it("names the planned path that holds a drifted one where the plan lists it whole as sensitive", () => {
    // Only rule[1].y changes, inside a value the plan marks sensitive.
    const row = rowFor({
      address: A,
      actions: ["update"],
      before: { rule: [{ x: 9, y: 1 }, { x: 2, y: 2 }] },
      after: { rule: [{ x: 9, y: 1 }, { x: 2, y: 3 }] },
      before_sensitive: { rule: true },
      after_sensitive: { rule: true },
    });
    expect([row.outcome, row.label]).toEqual(["touched", "Planned change touches this"]);
    expect(factOf(row)).toMatch(HELD);
    expect(factOf(row)).not.toContain("also changes");
  });

  it("names the planned path that holds a drifted one where the plan knows it only after apply", () => {
    const row = rowFor({ address: A, actions: ["update"], before: { rule: [{ x: 9, y: 1 }, { x: 2, y: 2 }] }, after: {}, after_unknown: { rule: true } });
    expect(row.outcome).toBe("touched");
    expect(factOf(row)).toMatch(HELD);
    expect(factOf(row)).not.toContain("also changes");
  });

  it("says 'also changes' where a planned path is the drifted one", () => {
    const row = rowFor({ address: A, actions: ["update"], before: { rule: [{ x: 9, y: 1 }, { x: 2, y: 2 }] }, after: { rule: [{ x: 5, y: 1 }, { x: 2, y: 2 }] } });
    expect(factOf(row)).toMatch(/^The planned update also changes <code>rule\[0\]\.x<\/code>\. <a class="dr-link /);
  });

  it("says 'also changes' where a planned path lies inside the drifted one", () => {
    const w = workspace([res(A, "update", [attr(["tags", "Owner"])])], [res(A, "update", [attr(["tags"])])]);
    expect(driftTouch(w.drift[0]!, w.resources[0]!, new Map())).toEqual({ changed: [expect.objectContaining({ path: "tags" })], held: [], restored: [] });
    expect(factOf(rowsOf(panelOf(w))[0]!)).toBe("The planned update also changes <code>tags</code>.");
  });

  it("states both kinds where both hold, the value from before the drift by name", () => {
    const w = workspace(
      [res(A, "update", [attr(["name"], { before: "new", after: "old" }), attr(["rule"], { afterSensitive: true, beforeSensitive: true, before: undefined, after: undefined })])],
      [res(A, "update", [attr(["name"], { before: "old", after: "new" }), attr(["rule", 0, "x"]), attr(["rule", 1, "y"])])],
    );
    expect(factOf(rowsOf(panelOf(w))[0]!)).toBe(
      "The planned update also changes <code>name</code>." +
        " The planned update changes <code>rule</code>, which holds drifted <code>rule[0].x</code> and <code>rule[1].y</code>." +
        " The planned value of <code>name</code> is the value from before the drift.",
    );
  });

  it("keeps the caps on paths and on the paths that hold them, and escapes them", () => {
    const evil = `<img src=x onerror=alert(1)>${"k".repeat(300)}`;
    const w = workspace(
      [res(A, "update", [attr(["tags"]), ...Array.from({ length: 12 }, (_, i) => attr([`g${i}`])), attr([evil])])],
      [
        res(A, "update", [
          ...Array.from({ length: 12 }, (_, i) => attr(["tags", `k${String(i).padStart(2, "0")}`])),
          ...Array.from({ length: 12 }, (_, i) => attr([`g${i}`, "x"])),
          attr([evil, "x"]),
        ]),
      ],
    );
    const fact = factOf(rowsOf(panelOf(w))[0]!);
    const named = (n: number) => Array.from({ length: n }, (_, i) => `<code>tags.k${String(i).padStart(2, "0")}</code>`);
    expect(fact).toContain(`The planned update changes <code>tags</code>, which holds drifted ${named(10).join(", ")} and 2 more attributes.`);
    // 14 holding paths: ten named, then counted.
    expect(fact.match(/, which holds /g)).toHaveLength(10);
    expect(fact).toContain(" It changes 4 more attributes that hold drifted ones.");
    expect(fact).not.toContain("<img");
    const long = rowsOf(
      panelOf(workspace([res(A, "update", [attr([evil])])], [res(A, "update", [attr([evil, "x"])])])),
    )[0]!;
    const codes = [...factOf(long).matchAll(/<code>([^<]*)<\/code>/g)].map((m) => m[1]!);
    expect(codes).toHaveLength(2);
    for (const code of codes) expect(code.endsWith("…")).toBe(true);
    expect(factOf(long)).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("incomplete rows say which list is not whole", () => {
  const drift = (extra: Partial<ResourceChange> = {}, attrs = [attr(["size"])]) => res(A, "update", attrs, extra);
  const planned = (extra: Partial<ResourceChange> = {}, attrs = [attr(["name"])]) => res(A, "update", attrs, extra);
  const rowOf = (w: WorkspaceReport) => rowsOf(panelOf(w))[0]!;
  const NO = "No drifted path compared here overlaps a path the planned update changes, but ";

  it("says the drifted list was cut where only it was", () => {
    const row = rowOf(workspace([planned()], [drift({ attrsTruncated: true })]));
    expect([row.outcome, row.label]).toEqual(["incomplete", "Drifted attributes not all in this report"]);
    expect(factOf(row)).toBe(`${NO}the list of drifted attributes was cut, so this report cannot rule an overlap out.`);
  });

  it("keeps the planned change's label where only its list was cut", () => {
    const row = rowOf(workspace([planned({ attrsTruncated: true })], [drift()]));
    expect(row.label).toBe("Planned change not fully in this report (attributes cut)");
    expect(factOf(row)).toBe(`${NO}the planned update&#39;s attribute list was cut, so this report cannot rule an overlap out.`);
  });

  it("says both where both were cut", () => {
    const row = rowOf(workspace([planned({ attrsTruncated: true })], [drift({ attrsTruncated: true })]));
    expect(row.label).toBe("Drifted and planned attributes not all in this report");
    expect(factOf(row)).toBe(
      `${NO}the list of drifted attributes was cut and the planned update&#39;s attribute list was cut, so this report cannot rule an overlap out.`,
    );
  });

  it("says the overlap is not known where a path's text does not match its segments", () => {
    const odd = attr(["size"], { path: "other" });
    const row = rowOf(workspace([planned()], [drift({}, [odd])]));
    expect([row.outcome, row.label]).toEqual(["incomplete", "Overlap not known"]);
    expect(factOf(row)).toBe(`${NO}1 drifted row is not compared, as its path text does not match its segments, so this report cannot rule an overlap out.`);
    const twice = rowOf(workspace([planned({}, [attr(["name"], { path: "x" }), attr(["b"], { path: "y" })])], [drift({ attrsTruncated: true })]));
    expect(twice.label).toBe("Drifted attributes not all in this report");
    expect(factOf(twice)).toBe(
      `${NO}the list of drifted attributes was cut and 2 planned rows are not compared, as their path text does not match their segments, so this report cannot rule an overlap out.`,
    );
  });

  it("defines every label its rows have, the path case too", () => {
    const B = "aws_thing.b";
    const w = workspace(
      [planned(), res(B, "update", [attr(["name"])], { attrsTruncated: true })],
      [drift({}, [attr(["size"], { path: "other" })]), res(B, "update", [attr(["size"])])],
    );
    const defs = /<ul class="dr-defs-l">([^]*?)<\/ul>/.exec(panelOf(w))![1]!;
    const items = [...defs.matchAll(/<li><b>([^<]*)<\/b><span>([^<]*)<\/span><\/li>/g)].map((m) => [m[1], m[2]]);
    expect(items.map(([label]) => label)).toEqual(["Planned change not fully in this report (attributes cut)", "Overlap not known"]);
    expect(items[1]![1]).toContain("an attribute row&#39;s path text does not match its path segments, so that row is not compared");
  });

  it("labels the generated plan's 501 drifted tags, cut at 500, by the drifted list", () => {
    const ws = parsePlan(generateLargePlan(), { label: "gen", now: NOW, maxResources: 2_000 });
    const row = rowsOf(driftPanel(page([ws]), ws.slug)).find((r) => r.html.includes("aws_s3_bucket.assets_2"))!;
    expect([row.outcome, row.label]).toEqual(["incomplete", "Drifted attributes not all in this report"]);
  });
});

/* ------------------------------------------------------------------ *
 * models: cut attribute lists, long addresses, a cut resource list
 * ------------------------------------------------------------------ */

describe("a rebuilt model", () => {
  const keys = (n: number, value: unknown) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`a${String(i).padStart(4, "0")}`, value]));
  const both = (plan: unknown) => {
    const fresh = parsePlan(plan, { label: "m", now: NOW, maxAttrsPerResource: 6_000 });
    const rebuilt = roundTrip(fresh);
    const rowOf = (ws: WorkspaceReport) => rowsOf(driftPanel(page([ws]), ws.slug))[0]!;
    return { fresh, rebuilt, freshRow: rowOf(fresh), rebuiltRow: rowOf(rebuilt) };
  };

  it("marks a drifted list it cuts, so the row does not say every value went back", () => {
    // 5,000 attributes the plan sets back, and `z`, which it sets to a third value.
    const { rebuilt, freshRow, rebuiltRow } = both(
      rawPlan(
        [{ address: A, actions: ["update"], before: { ...keys(5_000, "new"), z: "new" }, after: { ...keys(5_000, "old"), z: "third" } }],
        [{ address: A, actions: ["update"], before: { ...keys(5_000, "old"), z: "old" }, after: { ...keys(5_000, "new"), z: "new" } }],
      ),
    );
    expect(freshRow.outcome).toBe("touched");
    expect(freshRow.html).not.toContain("dr-back");
    expect(rebuilt.drift[0]!.attrsTruncated).toBe(true);
    expect(rebuiltRow.outcome).toBe("touched");
    expect(rebuiltRow.html).not.toContain("dr-back");
  });

  it("marks a planned list it cuts, so the row does not say the plan leaves the drift alone", () => {
    const { rebuilt, freshRow, rebuiltRow } = both(
      rawPlan(
        [{ address: A, actions: ["update"], before: { ...keys(5_000, 1), z: 1 }, after: { ...keys(5_000, 2), z: 2 } }],
        [{ address: A, actions: ["update"], before: { z: 0 }, after: { z: 1 } }],
      ),
    );
    expect(freshRow.outcome).toBe("touched");
    expect(rebuilt.resources[0]!.attrsTruncated).toBe(true);
    expect([rebuiltRow.outcome, rebuiltRow.label]).toEqual(["incomplete", "Planned change not fully in this report (attributes cut)"]);
  });

  it("marks a list it dropped an item from, for changes, drift and data reads alike", () => {
    const ws = parsePlan(rawPlan([{ address: A, actions: ["update"], before: { a: 1 }, after: { a: 2 } }], [{ address: A, actions: ["update"], before: { b: 1 }, after: { b: 2 } }]), {
      label: "m",
      now: NOW,
    });
    const model = JSON.parse(JSON.stringify({ ...ws, dataReads: [{ ...ws.resources[0]!, address: "data.aws_thing.r", mode: "data", action: "read" }] }));
    expect(roundTrip(model).resources[0]!.attrsTruncated).toBe(false);
    for (const list of ["resources", "drift", "dataReads"]) model[list][0].attrs.push("not a row");
    const rebuilt = sanitizeWorkspaceReport(model);
    expect([rebuilt.resources[0]!.attrsTruncated, rebuilt.drift[0]!.attrsTruncated, rebuilt.dataReads[0]!.attrsTruncated]).toEqual([true, true, true]);
    expect([rebuilt.resources[0]!.attrs.length, rebuilt.drift[0]!.attrs.length]).toEqual([1, 1]);
  });

  it("never matches an address a model may have cut, fresh or rebuilt", () => {
    const stem = `aws_thing.x["${"k".repeat(4_200)}`;
    const [one, two] = [`${stem}a"]`, `${stem}b"]`];
    const plan = rawPlan(
      [{ address: one, actions: ["update"], before: { size: 1 }, after: { size: 2 } }],
      [
        { address: two, actions: ["update"], before: { size: 3 }, after: { size: 4 } },
        { address: one, actions: ["update"], before: { size: 3 }, after: { size: 4 } },
      ],
    );
    const fresh = parsePlan(plan, { label: "m", now: NOW });
    const rebuilt = roundTrip(fresh);
    expect(rebuilt.drift.map((d) => d.address)).toEqual([two.slice(0, 4_096), one.slice(0, 4_096)]);
    for (const ws of [fresh, rebuilt]) {
      expect(ws.drift.map((d) => d.outcome)).toEqual(["other", "other"]);
      const p = driftPanel(page([ws]), ws.slug);
      expect(p).not.toContain("dr-link");
      expect(rowsOf(p).map((r) => r.label)).toEqual(["Drift detected", "Drift detected"]);
    }
    // One character shorter than a model keeps: matched.
    const short = `aws_thing.x["${"k".repeat(4_095 - 'aws_thing.x[""]'.length)}"]`;
    expect(short).toHaveLength(4_095);
    const near = parsePlan(rawPlan([{ address: short, actions: ["update"], before: { size: 1 }, after: { size: 2 } }], [{ address: short, actions: ["update"], before: { size: 3 }, after: { size: 4 } }]), { label: "m", now: NOW });
    expect([near.drift[0]!.outcome, roundTrip(near).drift[0]!.outcome]).toEqual(["touched", "touched"]);
    expect(driftPanel(page([roundTrip(near)]), near.slug)).toContain("dr-link");
  });

  it("says a resource list it cuts was cut, and rows past the cut say so", () => {
    const resources = Array.from({ length: 20_001 }, (_, i) => ({ ...res(`aws_thing.r${String(i).padStart(5, "0")}`, "update"), attrs: [] }));
    const base = parsePlan(rawPlan([], []), { label: "big", now: NOW });
    const model = JSON.parse(JSON.stringify({ ...base, resources, drift: [{ ...res("aws_thing.r20000", "update", [attr(["a"])]), outcome: "touched" }] }));
    const rebuilt = sanitizeWorkspaceReport(model);
    expect(rebuilt.resources).toHaveLength(20_000);
    expect(rebuilt.resourcesTruncated).toEqual({ shown: 20_000, total: 20_001 });
    expect(rebuilt.drift[0]!.outcome).toBe("cut");
    const p = driftPanel(page([rebuilt]), rebuilt.slug);
    expect(rowsOf(p)[0]!.label).toBe("Planned change not in this report (list cut at 20,000)");
    expect(p).toContain("The resource list in this report was cut at 20,000 and this address is not in what is left.");
    expect(renderJobSummary(report(rebuilt))).toContain("_Showing 20000 of 20001 changed resources._");
    // A stated total larger than the list stands; the kept count replaces the stated one.
    expect(sanitizeWorkspaceReport({ ...model, resourcesTruncated: { shown: 25_000, total: 30_000 } }).resourcesTruncated).toEqual({ shown: 20_000, total: 30_000 });
    // At the cap, nothing is added.
    expect(sanitizeWorkspaceReport({ ...model, resources: model.resources.slice(0, 20_000) }).resourcesTruncated).toBeUndefined();
  });
});

function report(ws: WorkspaceReport): AggregateReport {
  return { schema: 2, generatedAt: "2026-09-08T10:00:00.000Z", workspaces: [ws], counts: ws.counts, meta: {} };
}

/* ------------------------------------------------------------------ *
 * the budget, the notes, the controls
 * ------------------------------------------------------------------ */

describe("Drift budget across panels and notes", () => {
  const big = (n: number, label: string, prefix: string) =>
    parsePlan(
      rawPlan(
        [],
        Array.from({ length: n }, (_, i) => ({
          address: `aws_thing.${prefix}${i}`,
          actions: ["update"],
          before: { policy: JSON.stringify({ i, lines: Array.from({ length: 40 }, (_, k) => `old-${k}`) }, null, 2) },
          after: { policy: JSON.stringify({ i, lines: Array.from({ length: 40 }, (_, k) => `new-${k}`) }, null, 2) },
        })),
      ),
      { label, now: NOW },
    );
  const inputs = (...ws: WorkspaceReport[]) => ws.map((w) => ({ ws: w, placed: placedRows(w), changes: [] }));
  const budget = (chars: number, panels: number): DriftBudget => ({
    long: { rows: 100_000, chars: 10_000_000 },
    chars,
    waiting: panels,
    share: { long: { rows: 100_000 / panels, chars: 10_000_000 / panels }, chars: chars / panels },
  });
  const notes = (html: string) => (html.match(/<p class="lv-note">No detail drawn:/g) ?? []).length;

  it("gives what a later panel leaves back to an earlier one that skipped bodies", () => {
    const [a, b] = [big(60, "a", "a"), big(1, "b", "b")];
    // One pass, as each panel alone draws it: the first keeps only its share.
    const one = budget(200_000, 2);
    const firstOnly = [renderDriftPanel(a, placedRows(a), [], one), renderDriftPanel(b, placedRows(b), [], one)];
    const both = renderDriftPanels(inputs(a, b), budget(200_000, 2));
    expect(notes(firstOnly[0]!)).toBeGreaterThan(0);
    expect(notes(both[0]!)).toBeLessThan(notes(firstOnly[0]!));
    expect(both[1]).toBe(firstOnly[1]);
    // Same input, same page; and never past the budget.
    expect(renderDriftPanels(inputs(a, b), budget(200_000, 2))).toEqual(both);
    const listed = (html: string) => html.slice(html.indexOf('<div class="dr-list">'), html.lastIndexOf("</details>")).length;
    expect(listed(both[0]!) + listed(both[1]!)).toBeLessThanOrEqual(200_000);
  });

  it("says a body too big for what is left does not fit, not that rows before it took the room", () => {
    const w = big(1, "one", "o");
    const html = renderDriftPanel(w, placedRows(w), [], budget(5_000, 1));
    expect(rowsOf(html)).toHaveLength(1);
    expect(html).toContain(
      `<p class="lv-note">No detail drawn: it does not fit in what is left of this page&#39;s budget for drift (10,000,000 characters).</p>`,
    );
    expect(html).toContain(
      `<div class="banner">No detail drawn for 1 drifted resource: it does not fit in what is left of this page&#39;s budget for drift (10,000,000 characters). Its row still says what the plan does about it.</div>`,
    );
    expect(html).not.toContain("before this one");
  });

  it("has an Expand all control for the rows, beside the filters, script-only and not printed", () => {
    const w = many(2);
    const html = panelOf(w);
    expect(html).toContain(
      `<div class="dr-tools dv-js"><div class="pills dr-bar" role="group" aria-label="Filter drift by outcome">`,
    );
    expect(html).toContain(`</div><button type="button" class="icon-btn dr-all" aria-expanded="false">Expand all</button></div>`);
    expect(STYLESHEET).toMatch(/@media print \{[^]*\.dr-tools, \.dr-bar, \.dr-all, \.dr-none, \.dr-link \{ display: none !important; \}/);
  });

  it("defines 'other' with the deposed planned change and the long address", () => {
    const w = workspace([res(A, "update", [attr(["a"])], { deposed: "abc" })], [res(A, "update", [attr(["a"])])]);
    const defs = /<ul class="dr-defs-l">([^]*?)<\/ul>/.exec(panelOf(w))![1]!;
    expect(defs).toContain("drift of a deposed object, a planned change at this address that is for a deposed object,");
    expect(defs).toContain("an address of 4,096 characters or more (one that long may be cut in a model, so it is never matched)");
  });

  const many = (n: number) =>
    parsePlan(rawPlan([], Array.from({ length: n }, (_, i) => ({ address: `aws_thing.r${i}`, actions: ["update"], before: { size: i }, after: { size: i + 1 } }))), {
      label: "many",
      now: NOW,
    });
});

/* ------------------------------------------------------------------ *
 * the stylesheet the tab shares
 * ------------------------------------------------------------------ */

describe("pressed filter pills", () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  it("keep 4.5:1 where the pressed pill is the accent with its contrast colour", () => {
    for (const skin of ["terraform", "aws"] as const) {
      for (const mode of ["light", "dark"] as const) {
        const p = skinPalette(skin, mode);
        expect(ratio(p["accent-contrast"]!, p.accent!), `${skin} ${mode}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("leave the github row's kind in muted text, which keeps 4.5:1 where faint text does not", () => {
    expect(STYLESHEET).toContain('[data-skin="github"] .res .kind { color: var(--text-muted); }');
    for (const mode of ["light", "dark"] as const) {
      const p = skinPalette("github", mode);
      for (const bg of [p.surface!, p["surface-alt"]!]) expect(ratio(p["text-muted"]!, bg), mode).toBeGreaterThanOrEqual(4.5);
    }
    // A row's head sits on the alternate surface.
    const light = skinPalette("github", "light");
    expect(ratio(light["text-faint"]!, light["surface-alt"]!)).toBeLessThan(4.5);
  });

  it("draw the count in the pill's own colour, not faded, and drop dead rules", () => {
    expect(STYLESHEET).toContain(".pill .n { font-variant-numeric: tabular-nums; font-weight: 400; margin-left: 4px; }");
    expect(STYLESHEET).not.toMatch(/\.pill \.n \{[^}]*opacity/);
    expect(STYLESHEET).not.toContain(".anchor-btn");
  });
});
