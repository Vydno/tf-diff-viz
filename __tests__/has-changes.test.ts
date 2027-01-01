import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { planSentence, renderCheckOutput, renderCheckSummary, renderComment, renderJobSummary, workspaceSentence } from "../src/core/render/markdown";
import { addCounts, emptyCounts, totalChanges, type AggregateReport, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";

/**
 * `has-changes` against terraform's own verdict. Each entry of
 * `fixtures/exit-codes.json` is a plan made by terraform 1.17.3, OpenTofu
 * 1.13.14 or terraform 1.8.5, cut down to what a report reads, with the exit code
 * that `plan -detailed-exitcode` gave for it.
 */

const ROOT = resolve(__dirname, "..");
type Plan = Record<string, unknown> & { resource_changes?: { change: { actions: string[] } }[] };
const MEASURED = JSON.parse(readFileSync(join(ROOT, "fixtures", "exit-codes.json"), "utf8")) as Record<string, { exitCode: number; plan: Plan }>;
const CASES = Object.entries(MEASURED).map(([name, { exitCode, plan }]) => ({ name, exitCode, plan }));

/** terraform exits 2, and its plan reads as one with nothing to do but for `applyable`: a limit in docs/configuration.md. */
const unexplained = (name: string, plan: Plan) => name.endsWith("destroy-data-only") && !("applyable" in plan);
/** The other way round: terraform exits 0, and but for `applyable` its plan is the `-refresh-only` one, which exits 2. Also a limit there. */
const ambiguous = (name: string, plan: Plan) => /^(opentofu: )?drift-of-the-last-resource$/.test(name) && !("applyable" in plan);
const verdict = (name: string, plan: Plan, exitCode: number) => (exitCode === 2 && !unexplained(name, plan)) || ambiguous(name, plan);

const plan = (name: string): Plan => structuredClone(MEASURED[name]!.plan);
const report = (input: unknown, label = "dev") => parsePlan(input, { label });
const reread = (ws: WorkspaceReport) => sanitizeWorkspaceReport(JSON.parse(JSON.stringify(ws)));
const aggregate = (...workspaces: WorkspaceReport[]): AggregateReport => ({
  schema: 2,
  generatedAt: "2026-12-30T10:00:00.000Z",
  workspaces,
  counts: workspaces.reduce((sum, ws) => addCounts(sum, ws.counts), emptyCounts()),
  meta: {},
});
/** Everything a reader sees of a run but the HTML report, by name. */
const texts = (run: AggregateReport) => {
  const check = renderCheckOutput(run.workspaces[0]!);
  return {
    comment: renderComment(run).body,
    "job summary": renderJobSummary(run),
    "check title": check.title,
    "check summary": check.summary,
    "aggregate check": renderCheckSummary(run).body,
    "comment of a large plan": renderComment(run, { maxLength: 700 }).body,
  };
};

describe("has-changes", () => {
  it.each(CASES)("is terraform's exit code for $name", ({ name, plan, exitCode }) => {
    const ws = report(plan);
    const expected = verdict(name, plan, exitCode);
    expect(ws.hasChanges).toBe(expected);
    expect(reread(ws)).toMatchObject({ hasChanges: expected });
    expect(reread(ws).other).toEqual(ws.other);
  });

  it.each(CASES.filter(({ name }) => !name.startsWith("terraform 1.8")))("is the same without `applyable` for $name", ({ name, plan, exitCode }) => {
    const { applyable: _, ...older } = plan;
    expect(report(older).hasChanges).toBe(verdict(name, older, exitCode));
  });

  it("takes terraform's word over what the plan holds", () => {
    expect(report({ ...plan("no-op"), applyable: true }).hasChanges).toBe(true);
    expect(report({ ...plan("outputs"), applyable: false }).hasChanges).toBe(false);
    // Anything but a boolean is no word of terraform's.
    for (const applyable of ["true", "false", 1, null]) {
      expect(report({ ...plan("no-op"), applyable }).hasChanges).toBe(false);
      expect(report({ ...plan("outputs"), applyable }).hasChanges).toBe(true);
    }
  });

  it("is not set by drift that a plan only reports", () => {
    const { applyable: _, ...older } = plan("no-op");
    const idle = { ...older, resource_drift: plan("refresh-only-drift")["resource_drift"] };
    expect(report(idle)).toMatchObject({ hasChanges: false });
    expect(report(idle).drift).toHaveLength(1);
  });

  it("cannot tell drift of the last resource from `-refresh-only` without `applyable`", () => {
    const DRIFTED = "1 drifted resource to record in the state";
    const { terraform_version: _, resource_drift: [drift], ...rest } = plan("opentofu: drift-of-the-last-resource") as Plan & { resource_drift: unknown[] };
    const { terraform_version: __, resource_drift: [refreshed], ...refreshOnly } = plan("opentofu: refresh-only-drift") as Plan & { resource_drift: unknown[] };
    expect({ ...rest, drift }).toEqual({ ...refreshOnly, drift: refreshed });
    expect(workspaceSentence(report(plan("opentofu: drift-of-the-last-resource")))).toBe(DRIFTED);
    // Only terraform's `false` says that there is nothing to record.
    for (const applyable of [true, "false", 0, null]) {
      const ws = report({ ...plan("drift-of-the-last-resource"), applyable });
      expect(ws).toMatchObject({ hasChanges: true, other: { refreshed: 1 } });
      expect(workspaceSentence(ws)).toBe(DRIFTED);
    }
  });

  it("counts an import that gives no id", () => {
    const { applyable: _, ...older } = plan("import");
    (older.resource_changes![1]!.change as Record<string, unknown>)["importing"] = { identity: { name: "x" } };
    expect(report(older)).toMatchObject({ hasChanges: true, other: { imports: 1 } });
  });

  it("is worked out for a model written before it was kept", () => {
    const old = (name: string) => {
      const { hasChanges: _, other: __, ...model } = JSON.parse(JSON.stringify(report(plan(name)))) as Record<string, unknown>;
      return sanitizeWorkspaceReport(model).hasChanges;
    };
    expect(["outputs", "create", "data-read-at-apply", "no-op", "errored-with-changes"].map(old)).toEqual([true, true, true, false, false]);
  });

  it("is not taken from a model that lists changes and denies them", () => {
    const model = { ...report(plan("create")), hasChanges: false };
    expect(reread(model).hasChanges).toBe(true);
    expect(reread({ ...model, errored: true, hasChanges: true }).hasChanges).toBe(false);
    expect(reread({ ...report(plan("no-op")), other: { imports: -1, moves: "2", refreshed: 0 } as never })).not.toHaveProperty("other");
  });

  it("still refuses what is not a plan", () => {
    expect(() => report({ format_version: "1.2" })).toThrow(/no `resource_changes`/);
    expect(() => report({ planned_values: {}, resource_changes: {} })).toThrow(/no `resource_changes`/);
    for (const planned_values of ["x", 1, [], null, true]) expect(() => report({ planned_values })).toThrow(/no `resource_changes`/);
    expect(() => report({ values: {} })).toThrow(/terraform state/);
  });
});

describe("what a plan without resource changes says", () => {
  const SENTENCES: [name: string, sentence: string, empty: string][] = [
    ["outputs", "outputs only: 3", "No resource changes. See Outputs (3)."],
    ["import", "1 to import", "No resource changes: 1 to import."],
    ["moved", "1 to move", "No resource changes: 1 to move."],
    ["import-move-and-output", "1 to import, 1 to move, 1 output to change", "No resource changes: 1 to import, 1 to move, 1 output to change. See Outputs (1)."],
    ["data-read-at-apply", "1 data source to read", "No resource changes. See Data reads (1)."],
    ["action-invoke", "1 action to invoke", "No resource changes: 1 action to invoke."],
    ["refresh-only-drift", "1 drifted resource to record in the state", "No resource changes: 1 drifted resource to record in the state. See Drift (1)."],
    ["no-op", "no changes", "No changes. Infrastructure matches the configuration."],
    ["drift-of-the-last-resource", "no changes", "No resource changes. See Drift (1)."],
  ];

  it.each(SENTENCES)("%s: %s", (name, sentence, empty) => {
    const ws = report(plan(name));
    expect(totalChanges(ws.counts)).toBe(0);
    for (const model of [ws, reread(ws)]) {
      expect(workspaceSentence(model)).toBe(sentence);
      const run = aggregate(model);
      for (const [where, text] of Object.entries(texts(run))) {
        expect(text, where).toContain(sentence);
        if (sentence !== "no changes") expect(text, where).not.toMatch(/no changes/i);
      }
      const html = renderHtml(run);
      expect(html).toContain(`<div>${empty}</div>`);
      expect(renderCheckOutput(model).summary).toContain(`### ${sentence === "no changes" ? "✅" : "📝"} dev`);
    }
  });

  it("reads as an idle plan when terraform says that its drift is not to be recorded", () => {
    const ws = report(plan("drift-of-the-last-resource"));
    expect(ws).not.toHaveProperty("other");
    expect(ws.drift).toHaveLength(1);
    const idle = JSON.parse(JSON.stringify(plan("drift-of-a-removed-resource")).replaceAll("g.txt", "./f.txt")) as Plan;
    expect(texts(aggregate(ws))).toEqual(texts(aggregate(report(idle))));
    expect(renderHtml(aggregate(ws))).toContain('data-panel="drift"');
    // Nor does it add to what another workspace does.
    expect(planSentence(aggregate(ws, report(plan("refresh-only-drift"))))).toBe("1 drifted resource to record in the state");
  });

  it("names a change it cannot, rather than none", () => {
    const ws = report({ ...plan("no-op"), applyable: true });
    expect(workspaceSentence(ws)).toBe("changes outside resources");
    expect(renderHtml(aggregate(ws))).toContain("No resource changes, but applying this plan changes something that this report does not list.");
  });

  it("counts them beside the zeros in the report's header", () => {
    const stats = (name: string) => [...renderHtml(aggregate(report(plan(name)))).matchAll(/<div class="stat"><b>(\d+)<\/b><span>([^<]+)</g)].map(([, n, text]) => `${n} ${text}`);
    expect(stats("import-move-and-output")).toEqual(["1 to import", "1 to move", "1 output to change"]);
    expect(stats("outputs")).toEqual(["3 outputs to change"]);
    // Reads have a count of their own, and a plan that changes resources reads as before.
    for (const name of ["data-read-at-apply", "destroy", "no-op"]) expect(stats(name)).toEqual([]);
  });

  it("leaves the sentence of a plan that changes resources as it was", () => {
    expect(workspaceSentence(report(plan("destroy")))).toBe("1 to destroy");
    expect(workspaceSentence(report(plan("import-and-update")))).toBe("1 to change");
    expect(workspaceSentence(report(plan("forget")))).toBe("1 to forget");
    // Counted once, as the update it is.
    expect(report(plan("import-and-update"))).not.toHaveProperty("other");
  });

  it("shows in the table and the folds of several workspaces", () => {
    const run = aggregate(...["no-op", "outputs", "import", "forget", "create"].map((name) => report(plan(name), name)));
    const { body } = renderComment(run);
    for (const row of [
      "| ✅ | no-op | 0 | 0 | 0 | 0 |",
      "| 📝 | outputs — outputs only: 3 | 0 | 0 | 0 | 0 |",
      "| 📝 | import — 1 to import | 0 | 0 | 0 | 0 |",
      "| 📝 | forget — 1 to forget | 0 | 0 | 0 | 0 |",
      "| 📝 | create | 1 | 0 | 0 | 0 |",
    ]) expect(body).toContain(`\n${row}\n`);
    expect(body).toContain("📝 <b>outputs</b> — outputs only: 3");
    expect(renderHtml(run)).toContain(">outputs — outputs only: 3</option>");
  });

  it("adds them up over the workspaces when none changes resources", () => {
    const run = aggregate(...["no-op", "outputs", "import", "import"].map((name) => report(plan(name))));
    expect(planSentence(run)).toBe("2 to import, 3 outputs to change");
    expect(planSentence(aggregate(report(plan("no-op")), report(plan("outputs")), report(plan("outputs"))))).toBe("outputs only: 6");
  });

  it("keeps the byte limits", () => {
    const many = Array.from({ length: 400 }, (_, i) => report(plan(i % 2 ? "outputs" : "import"), `ünï/${i}`));
    for (const maxLength of [900, 3_000, 20_000]) {
      expect(renderComment(aggregate(...many), { maxLength }).body.length).toBeLessThanOrEqual(maxLength);
      expect(Buffer.byteLength(renderJobSummary(aggregate(...many), { maxLength }))).toBeLessThanOrEqual(maxLength);
      expect(Buffer.byteLength(renderCheckSummary(aggregate(...many), { maxLength }).body)).toBeLessThanOrEqual(maxLength);
    }
  });
});

describe("what an errored plan says", () => {
  const NOTHING = "The plan errored; terraform listed no changes.";
  const IMPORT = { ...plan("import"), errored: true, applyable: false };
  const DRIFT = { ...plan("drift-of-a-removed-resource"), errored: true, applyable: false };
  const LAST = "errored-drift-of-the-last-resource";
  const SAYS: [name: string, input: Plan, sentence: string, empty: string | undefined][] = [
    ["nothing listed", plan("errored-nothing-listed"), "plan errored", NOTHING],
    ["nothing listed, no resources", plan("errored-no-resources"), "plan errored", NOTHING],
    ["nothing listed, OpenTofu", plan("opentofu: errored-nothing-listed"), "plan errored", NOTHING],
    ["only drift", DRIFT, "plan errored", `${NOTHING} See Drift (1).`],
    ["only drift, of the last resource", plan(LAST), "plan errored", `${NOTHING} See Drift (1).`],
    ["only drift, of the last resource, OpenTofu", plan(`opentofu: ${LAST}`), "plan errored", `${NOTHING} See Drift (1).`],
    ["an import", IMPORT, "plan errored — 1 to import", "No resource changes: 1 to import."],
    ["an update", plan("errored-with-changes"), "plan errored — 1 to change", undefined],
  ];

  it.each(SAYS)("%s", (_, input, sentence, empty) => {
    for (const model of [report(input), reread(report(input))]) {
      expect(workspaceSentence(model)).toBe(sentence);
      const run = aggregate(model);
      const html = renderHtml(run);
      for (const [where, text] of Object.entries({ ...texts(run), html })) {
        expect(text, where).not.toMatch(/(?<!listed )\bno changes\b|Infrastructure matches/i);
      }
      for (const text of [renderComment(run).body, renderJobSummary(run), renderCheckSummary(run).body, renderCheckOutput(model).summary]) {
        expect(text).toContain(`**${sentence}.**`);
      }
      expect(renderCheckOutput(model).title).toBe(sentence.replace("plan", "Plan"));
      // Where the diff would be.
      for (const text of [renderComment(run).body, renderCheckOutput(model).text]) {
        expect(text.includes(`_${NOTHING}_`)).toBe(sentence === "plan errored");
        expect(text.includes("_No resource changes._")).toBe(sentence === "plan errored — 1 to import");
      }
      if (empty !== undefined) expect(html).toContain(`<div class="empty"><div>${empty}</div></div>`);
      else expect(html).not.toContain(`<div class="empty"><div>`);
    }
  });

  it("shows among other workspaces", () => {
    const run = aggregate(...["no-op", "errored-nothing-listed", "errored-with-changes", "create"].map((name) => report(plan(name), name)));
    expect(planSentence(run)).toBe("plan errored — 1 to add, 1 to change");
    const { body } = renderComment(run);
    for (const row of ["| ✅ | no-op | 0 | 0 | 0 | 0 |", "| ❌ | errored-nothing-listed — plan errored | 0 | 0 | 0 | 0 |", "| ❌ | errored-with-changes | 0 | 1 | 0 | 0 |"]) {
      expect(body).toContain(`\n${row}\n`);
    }
    expect(body).toContain("❌ <b>errored-nothing-listed</b> — plan errored</summary>");
    const html = renderHtml(run);
    for (const option of ["no-op — no changes", "errored-nothing-listed — plan errored", "errored-with-changes — plan errored — 1 to change", "create — 1 to add"]) {
      expect(html).toContain(`>${option}</option>`);
    }
    // The one that is done says so as before.
    expect(html).toContain(`<div class="empty"><div class="big">✓</div><div>No changes. Infrastructure matches the configuration.</div></div>`);
  });
});

interface Posted {
  body?: string;
  conclusion?: string;
  output?: { title: string; summary: string };
}

/** Runs a built action against a stand-in for GitHub's API, and gives what it set and posted. */
async function runAction(bundle: string, inputs: Record<string, string>, cwd = mkdtempSync(join(tmpdir(), "tfdv-has-"))) {
  const posted: Posted[] = [];
  const server = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk) => (text += chunk));
    request.on("end", () => {
      if (request.method === "POST") posted.push(JSON.parse(text) as Posted);
      response.end(JSON.stringify(request.method === "POST" ? { id: 1 } : request.url!.includes("/comments") ? [] : {}));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const [outputFile, summaryFile] = [join(cwd, "outputs.txt"), join(cwd, "summary.md")];
  for (const file of [outputFile, summaryFile]) writeFileSync(file, "");
  const env = {
    PATH: process.env["PATH"] ?? "",
    GITHUB_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    GITHUB_OUTPUT: outputFile,
    GITHUB_STEP_SUMMARY: summaryFile,
    GITHUB_REPOSITORY: "acme/infra",
    GITHUB_SHA: "1".repeat(40),
    GITHUB_RUN_ID: "9001",
    ...Object.fromEntries(Object.entries({ "github-token": "t", "pr-number": "7", "head-sha": "1".repeat(40), ...inputs }).map(([name, value]) => [`INPUT_${name.toUpperCase()}`, value])),
  };
  const { status, stdout } = await new Promise<{ status: number; stdout: string }>((done) =>
    execFile(process.execPath, [join(ROOT, bundle)], { cwd, env }, (error, out) => done({ status: error ? 1 : 0, stdout: out })),
  );
  server.close();
  const outputs = Object.fromEntries([...readFileSync(outputFile, "utf8").matchAll(/^([\w-]+)<<(\S+)\n(.*?)\n\2$/gms)].map(([, name, , value]) => [name!, value!]));
  const check = posted.find((item) => item.output);
  return { cwd, status, stdout, outputs, summary: readFileSync(summaryFile, "utf8"), check, comment: posted.find((item) => item.body)?.body };
}

/** Which `fail-on` values fail a run, by what it holds. */
const FAILS: [name: string, failOn: string[]][] = [
  ["outputs", ["changes"]],
  ["import", ["changes"]],
  ["moved", ["changes"]],
  ["forget", ["changes"]],
  ["data-read-at-apply", ["changes"]],
  ["refresh-only-drift", ["changes"]],
  ["no-op", []],
  ["destroy", ["destroy", "changes"]],
  ["errored-with-changes", ["error", "destroy", "changes"]],
  ["errored-nothing-listed", ["error", "destroy", "changes"]],
  ["drift-of-the-last-resource", []],
  ["opentofu: drift-of-the-last-resource", ["changes"]],
  ["errored-drift-of-the-last-resource", ["error", "destroy", "changes"]],
  ["opentofu: errored-drift-of-the-last-resource", ["error", "destroy", "changes"]],
];

describe("the actions", () => {
  it.each(FAILS)("give %s the same has-changes, and fail it for %j", { timeout: 60_000 }, async (name, failing) => {
    const expected = { "has-changes": String(verdict(name, plan(name), MEASURED[name]!.exitCode)), summary: workspaceSentence(report(plan(name))) };
    const cwd = mkdtempSync(join(tmpdir(), "tfdv-has-"));
    writeFileSync(join(cwd, "plan.json"), JSON.stringify(plan(name)));
    writeFileSync(join(cwd, "idle.json"), JSON.stringify(plan("no-op")));
    mkdirSync(join(cwd, "reports"));
    await runAction("dist/index.mjs", { plan: "idle.json", label: "idle", check: "false", "out-dir": "reports/idle" }, cwd);

    for (const failOn of ["none", "error", "destroy", "changes"]) {
      const one = await runAction("dist/index.mjs", { plan: "plan.json", label: name, "out-dir": "reports/one", "site-dir": "site", "fail-on": failOn }, cwd);
      const all = await runAction("aggregate/dist/index.mjs", { "reports-dir": "reports", "out-dir": "all", "fail-on": failOn }, cwd);
      const conclusion = failing.includes(failOn) ? "failure" : "success";
      for (const run of [one, all]) {
        expect(run.outputs).toMatchObject(expected);
        expect({ failOn, conclusion: run.check?.conclusion, status: run.status }).toEqual({ failOn, conclusion, status: conclusion === "failure" ? 1 : 0 });
        expect(run.check!.output!.title).toBe(expected.summary.replace("plan errored", "Plan errored"));
        expect(run.check!.output!.summary).toContain(`**${expected.summary}.**`);
        expect(run.summary).toContain(`**${expected.summary}.**`);
        expect(run.stdout).toContain(`: ${expected.summary}.`);
      }
      expect(all.comment).toContain(`**${expected.summary}.**`);
      expect(all.outputs["workspaces"]).toBe("2");
      const record = JSON.parse(readFileSync(join(cwd, "site", one.outputs["site-path"]!, "run.json"), "utf8")) as { hasChanges: boolean };
      expect(String(record.hasChanges)).toBe(expected["has-changes"]);
    }
  });
});

it("the aggregate's check says so when a workspace did not report", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "tfdv-has-"));
  writeFileSync(join(cwd, "idle.json"), JSON.stringify(plan("no-op")));
  await runAction("dist/index.mjs", { plan: "idle.json", label: "idle", check: "false", "out-dir": "reports/idle" }, cwd);
  const run = await runAction("aggregate/dist/index.mjs", { "reports-dir": "reports", "out-dir": "all", "expected-workspaces": "idle,lost" }, cwd);
  expect(run.check!.output!.title).toMatch(/^Plan errored/);
  expect(run.outputs["summary"]).toBe("no changes");
});

it("the CLI says what such a plan changes", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "tfdv-has-"));
  for (const name of ["outputs", "import", "errored-nothing-listed", "errored-with-changes"]) writeFileSync(join(cwd, `${name}.json`), JSON.stringify(plan(name)));
  const stdout = await new Promise<string>((done) => execFile(process.execPath, [join(ROOT, "bin/tf-diff-viz.mjs"), "one=outputs.json", "two=import.json", "three=errored-nothing-listed.json", "four=errored-with-changes.json"], { cwd }, (_, out) => done(out)));
  expect(stdout).toMatch(/one +outputs only: 3\n/);
  expect(stdout).toMatch(/two +1 to import\n/);
  expect(stdout).toMatch(/three +plan errored\n/);
  expect(stdout).toMatch(/four +plan errored — 1 to change\n/);
});
