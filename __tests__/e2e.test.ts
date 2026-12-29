import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "..");
const REPORT_BUNDLE = join(ROOT, "dist", "index.mjs");
const AGGREGATE_BUNDLE = join(ROOT, "aggregate", "dist", "index.mjs");
const DISCOVER_BUNDLE = join(ROOT, "discover", "dist", "index.mjs");

/** Parse the `name<<EOF\nvalue\nEOF` format actions write to $GITHUB_OUTPUT. */
function parseOutputs(file: string): Record<string, string> {
  const outputs: Record<string, string> = {};
  const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^([^<]+)<<(.+)$/.exec(lines[i] ?? "");
    if (!match) continue;
    const [, name, delimiter] = match;
    const value: string[] = [];
    for (i++; i < lines.length && lines[i] !== delimiter; i++) value.push(lines[i] ?? "");
    outputs[name!.trim()] = value.join("\n");
  }
  return outputs;
}

interface RunResult {
  stdout: string;
  outputs: Record<string, string>;
  summary: string;
  workdir: string;
  status: number;
}

function runAction(bundle: string, inputs: Record<string, string>, cwd?: string): RunResult {
  const workdir = cwd ?? mkdtempSync(join(tmpdir(), "tfdv-"));
  const outputFile = join(workdir, "_outputs.txt");
  const summaryFile = join(workdir, "_summary.md");
  writeFileSync(outputFile, "");
  writeFileSync(summaryFile, "");

  const env: NodeJS.ProcessEnv = {
    PATH: process.env["PATH"] ?? "",
    HOME: process.env["HOME"] ?? "",
    GITHUB_OUTPUT: outputFile,
    GITHUB_STEP_SUMMARY: summaryFile,
    GITHUB_REPOSITORY: "acme/infra",
    GITHUB_SHA: "1111111111111111111111111111111111111111",
    GITHUB_RUN_ID: "9001",
    GITHUB_SERVER_URL: "https://github.com",
    GITHUB_REF: "refs/pull/7/merge",
  };
  for (const [key, value] of Object.entries(inputs)) {
    env[`INPUT_${key.toUpperCase()}`] = value;
  }

  let status = 0;
  let stdout = "";
  try {
    stdout = execFileSync(process.execPath, [bundle], { cwd: workdir, env, encoding: "utf8" });
  } catch (error) {
    const failure = error as { status?: number; stdout?: string };
    status = failure.status ?? 1;
    stdout = failure.stdout ?? "";
  }

  return {
    stdout,
    status,
    workdir,
    outputs: parseOutputs(outputFile),
    summary: readFileSync(summaryFile, "utf8"),
  };
}

describe("bundled actions", () => {
  beforeAll(() => {
    for (const bundle of [REPORT_BUNDLE, AGGREGATE_BUNDLE, DISCOVER_BUNDLE]) {
      if (!existsSync(bundle)) throw new Error(`Missing ${bundle}. Run \`npm run build\` first.`);
    }
  });

  describe("report", () => {
    let result: RunResult;

    beforeAll(() => {
      result = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "plan-mixed.json"),
        label: "dev / eu-west-1",
        "working-directory": "envs/dev/eu-west-1",
        check: "false",
        "out-dir": "out",
      });
    });

    it("exits cleanly", () => {
      expect(result.status).toBe(0);
    });

    it("writes a self-contained HTML report", () => {
      const html = readFileSync(join(result.workdir, "out", "index.html"), "utf8");
      expect(html).toContain("<!doctype html>");
      expect(html).toContain("dev / eu-west-1");
      expect(html).toContain("aws_s3_bucket.legacy_logs");
      // No external requests: everything is inlined.
      expect(html).not.toMatch(/<script[^>]+src=/);
      expect(html).not.toMatch(/<link[^>]+stylesheet/);
    });

    it("writes a model the aggregate action can consume", () => {
      const model = JSON.parse(readFileSync(join(result.workdir, "out", "tf-diff-viz.json"), "utf8"));
      expect(model.schema).toBe(2);
      expect(model.label).toBe("dev / eu-west-1");
      expect(model.counts).toMatchObject({ create: 2, delete: 1, replace: 1 });
    });

    it("never writes a sensitive value to disk", () => {
      for (const name of ["index.html", "tf-diff-viz.json"]) {
        const content = readFileSync(join(result.workdir, "out", name), "utf8");
        expect(content).not.toContain("hunter2");
        expect(content).not.toContain("postgres://user:pass");
      }
      expect(result.summary).not.toContain("hunter2");
    });

    it("exports counters other steps can branch on", () => {
      expect(result.outputs).toMatchObject({
        slug: "dev-eu-west-1",
        create: "2",
        delete: "1",
        replace: "1",
        total: "6",
        destructive: "2",
        "has-changes": "true",
        errored: "false",
      });
      expect(result.outputs["summary"]).toBe("2 to add, 2 to change, 1 to replace, 1 to destroy");
    });

    it("writes the diff to the job summary", () => {
      expect(result.summary).toContain("```diff");
      expect(result.summary).toContain("aws_instance.web");
    });

    it("fails the step when fail-on matches destructive changes", () => {
      const failed = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "plan-mixed.json"),
        label: "dev",
        check: "false",
        "fail-on": "destroy",
      });
      expect(failed.status).toBe(1);
      expect(failed.stdout).toContain("destroyed or replaced");
    });

    it("stays green for the same plan under the default policy", () => {
      const ok = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "plan-mixed.json"),
        label: "dev",
        check: "false",
      });
      expect(ok.status).toBe(0);
    });

    it("survives an environment with no job summary, such as act", () => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-nosum-"));
      const outputFile = join(workdir, "_outputs.txt");
      writeFileSync(outputFile, "");
      let status = 0;
      try {
        execFileSync(process.execPath, [REPORT_BUNDLE], {
          cwd: workdir,
          encoding: "utf8",
          env: {
            PATH: process.env["PATH"] ?? "",
            GITHUB_OUTPUT: outputFile,
            GITHUB_REPOSITORY: "acme/infra",
            INPUT_PLAN: join(ROOT, "fixtures", "plan-mixed.json"),
            INPUT_CHECK: "false",
            // GITHUB_STEP_SUMMARY deliberately absent.
          },
        });
      } catch (error) {
        status = (error as { status?: number }).status ?? 1;
      }
      expect(status).toBe(0);
      expect(parseOutputs(outputFile)["has-changes"]).toBe("true");
    });

    it("explains a missing plan file instead of throwing a stack trace", () => {
      const missing = runAction(REPORT_BUNDLE, { plan: "nope.json", check: "false" });
      expect(missing.status).toBe(1);
      expect(missing.stdout).toContain("Plan file not found");
    });

    it("adds a Modules tab from modules-json, compared with base-modules-json", () => {
      const run = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "plan-multi-provider.json"),
        label: "platform",
        "modules-json": join(ROOT, "fixtures", "modules-multi-provider.json"),
        "base-modules-json": join(ROOT, "fixtures", "modules-multi-provider-base.json"),
        check: "false",
        "out-dir": "out",
      });
      expect(run.status).toBe(0);
      const html = readFileSync(join(run.workdir, "out", "index.html"), "utf8");
      expect(html).toContain('data-tab="modules"');
      expect(html).toContain("Major version change");
      const model = readFileSync(join(run.workdir, "out", "tf-diff-viz.json"), "utf8");
      expect(JSON.parse(model).modules.rows).toHaveLength(7);
      expect(model).not.toMatch(/"Dir"|\.terraform\/modules\//);
    });

    it("has no Modules tab without modules-json, and reads paths from the step's directory", () => {
      expect(readFileSync(join(result.workdir, "out", "index.html"), "utf8")).not.toContain('data-tab="modules"');
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-mod-"));
      copyFileSync(join(ROOT, "fixtures", "modules-multi-provider.json"), join(workdir, "modules.json"));
      const run = runAction(REPORT_BUNDLE, { plan: join(ROOT, "fixtures", "plan-multi-provider.json"), "modules-json": "modules.json", check: "false", "out-dir": "out" }, workdir);
      expect(run.status).toBe(0);
      expect(readFileSync(join(workdir, "out", "index.html"), "utf8")).toContain('data-tab="modules"');
    });

    it("fails the step on a modules file it was given but cannot use", () => {
      const plan = join(ROOT, "fixtures", "plan-multi-provider.json");
      const missing = runAction(REPORT_BUNDLE, { plan, "modules-json": "nope.json", check: "false" });
      expect(missing.status).toBe(1);
      expect(missing.stdout).toContain('Input "modules-json": file not found: nope.json');
      const invalid = runAction(REPORT_BUNDLE, { plan, "modules-json": plan, check: "false" });
      expect(invalid.status).toBe(1);
      expect(invalid.stdout).toMatch(/Input "modules-json" \(.*plan-multi-provider\.json\) has no `Modules` array/);
      const alone = runAction(REPORT_BUNDLE, { plan, "base-modules-json": join(ROOT, "fixtures", "modules-multi-provider-base.json"), check: "false" });
      expect(alone.status).toBe(1);
      expect(alone.stdout).toContain('needs "modules-json" too');
    });

    it("explains a state file mistaken for a plan", () => {
      const wrong = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "state-not-plan.json"),
        check: "false",
      });
      expect(wrong.status).toBe(1);
      expect(wrong.stdout).toContain("::error::Error: This file looks like terraform state");
      expect(wrong.stdout).toContain("looks like terraform state");
    });
  });

  it("aggregates a leg's Modules tab from its model, with no input of its own", () => {
    const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-mod-"));
    const legDir = join(workdir, "reports", "platform");
    mkdirSync(legDir, { recursive: true });
    const leg = runAction(REPORT_BUNDLE, {
      plan: join(ROOT, "fixtures", "plan-multi-provider.json"),
      label: "platform",
      "modules-json": join(ROOT, "fixtures", "modules-multi-provider.json"),
      check: "false",
      "out-dir": "out",
    });
    copyFileSync(join(leg.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
    const run = runAction(AGGREGATE_BUNDLE, { "reports-dir": "reports", "out-dir": "site", comment: "none", check: "false" }, workdir);
    expect(run.status).toBe(0);
    const html = readFileSync(join(workdir, "site", "index.html"), "utf8");
    expect(html).toContain('data-tab="modules"');
    expect(html).toContain("module.queue");
  });

  describe("aggregate", () => {
    let result: RunResult;

    beforeAll(() => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-"));
      // Simulate two matrix legs whose artifacts were downloaded side by side.
      for (const [dir, fixture, label] of [
        ["dev", "plan-mixed.json", "dev / eu-west-1"],
        ["prod", "plan-no-changes.json", "prod / us-east-1"],
      ] as const) {
        const legDir = join(workdir, "reports", dir);
        mkdirSync(legDir, { recursive: true });
        const leg = runAction(REPORT_BUNDLE, {
          plan: join(ROOT, "fixtures", fixture),
          label,
          check: "false",
          "out-dir": "out",
        });
        copyFileSync(join(leg.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
      }

      result = runAction(
        AGGREGATE_BUNDLE,
        {
          "reports-dir": "reports",
          "out-dir": "site",
          comment: "none",
          check: "false",
          "base-url": "https://reports.example.com/pr-7",
          "expected-workspaces": "dev / eu-west-1\nprod / us-east-1\nstaging / eu-central-1",
        },
        workdir,
      );
    });

    it("merges both workspaces", () => {
      expect(result.outputs["workspaces"]).toBe("2");
    });

    it("fails the step because an expected workspace never reported", () => {
      expect(result.status).toBe(1);
      expect(result.stdout).toContain("No plan was reported for: staging / eu-central-1");
    });

    it("exits cleanly when every expected workspace reported", () => {
      const complete = runAction(
        AGGREGATE_BUNDLE,
        {
          "reports-dir": "reports",
          "out-dir": "site2",
          comment: "none",
          check: "false",
          "expected-workspaces": "dev / eu-west-1, prod / us-east-1",
        },
        result.workdir,
      );
      expect(complete.status).toBe(0);
      expect(complete.outputs["missing"]).toBe("");
    });

    it("sums the counters across workspaces", () => {
      expect(result.outputs).toMatchObject({ create: "2", delete: "1", replace: "1", total: "6" });
    });

    it("renders one page containing every workspace", () => {
      const html = readFileSync(join(result.workdir, "site", "index.html"), "utf8");
      expect(html).toContain('data-ws="dev-eu-west-1"');
      expect(html).toContain('data-ws="prod-us-east-1"');
      expect(html).toContain("Workspaces (2)");
    });

    it("reports a workspace that never produced a plan", () => {
      expect(result.outputs["missing"]).toBe("staging / eu-central-1");
      expect(result.summary).toContain("staging / eu-central-1");
      expect(result.summary).toContain("[!CAUTION]");
    });

    it("links workspaces to the published report", () => {
      expect(result.summary).toContain("https://reports.example.com/pr-7/index.html#dev-eu-west-1");
    });

    it("handles an empty reports directory without crashing", () => {
      const empty = runAction(AGGREGATE_BUNDLE, {
        "reports-dir": "nothing-here",
        comment: "none",
        check: "false",
      });
      expect(empty.status).toBe(0);
      expect(empty.outputs["workspaces"]).toBe("0");
    });
  });

  describe("discover", () => {
    it("selects only the workspaces touched by the change set", () => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-disc-"));
      writeFileSync(
        join(workdir, ".tf-diff-viz.yml"),
        [
          "defaults:",
          "  watch: [modules/**]",
          "workspaces:",
          "  - {name: dev, dir: envs/dev}",
          "  - {name: prod, dir: envs/prod}",
        ].join("\n"),
      );
      const result = runAction(DISCOVER_BUNDLE, { mode: "all" }, workdir);
      expect(result.status).toBe(0);
      expect(result.outputs["count"]).toBe("2");
      expect(JSON.parse(result.outputs["matrix"]!).include).toEqual([
        { name: "dev", slug: "dev", dir: "envs/dev" },
        { name: "prod", slug: "prod", dir: "envs/prod" },
      ]);
    });

    it("explains a missing config file", () => {
      const result = runAction(DISCOVER_BUNDLE, { config: "absent.yml" });
      expect(result.status).toBe(1);
      expect(result.stdout).toContain("Config file not found");
    });
  });
});
