import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, realpathSync, existsSync, mkdirSync, copyFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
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

/** `extraEnv` adds to the runner's variables, or removes one given `undefined`. */
function runAction(
  bundle: string,
  inputs: Record<string, string>,
  cwd?: string,
  extraEnv: Record<string, string | undefined> = {},
): RunResult {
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
  for (const [key, value] of Object.entries(extraEnv)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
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

    describe("given a binary plan", () => {
      /**
       * A repository with `infra/tfplan`, and a stand-in for terraform that opens
       * the plan from the directory it runs in, as terraform does, and prints the
       * fixture. It logs that directory and its arguments.
       */
      const repository = () => {
        const workdir = realpathSync(mkdtempSync(join(tmpdir(), "tfdv-bin-")));
        mkdirSync(join(workdir, "infra"));
        writeFileSync(join(workdir, "infra", "tfplan"), "PK\u0003\u0004stub");
        const terraform = join(workdir, "fake-terraform");
        writeFileSync(
          terraform,
          [
            "#!/bin/sh",
            `{ pwd; printf '%s\\n' "$@"; } > '${join(workdir, "calls.txt")}'`,
            'if [ ! -f "$3" ]; then',
            '  echo "Error loading statefile: open $3: no such file or directory" >&2',
            "  exit 1",
            "fi",
            'if grep -q broken "$3"; then',
            '  echo "Error: $3 is not a plan of this root" >&2',
            "  exit 1",
            "fi",
            `cat '${join(ROOT, "fixtures", "plan-mixed.json")}'`,
          ].join("\n"),
        );
        chmodSync(terraform, 0o755);
        const report = (inputs: Record<string, string>) =>
          runAction(REPORT_BUNDLE, { "terraform-bin": terraform, check: "false", "out-dir": "out", ...inputs }, workdir);
        const calls = () => readFileSync(join(workdir, "calls.txt"), "utf8").trimEnd().split("\n");
        return { workdir, report, calls };
      };

      it("finds a plan relative to the step's directory and runs terraform in working-directory", () => {
        const { workdir, report, calls } = repository();
        const result = report({ plan: "infra/tfplan", "working-directory": "infra" });
        expect(result.stdout).not.toContain("::error");
        expect(result.status).toBe(0);
        expect(result.outputs["create"]).toBe("2");
        expect(calls()).toEqual([join(workdir, "infra"), "show", "-json", join(workdir, "infra", "tfplan")]);
        for (const name of ["index.html", "tf-diff-viz.json"]) {
          expect(readFileSync(join(workdir, "out", name), "utf8")).not.toContain(workdir);
        }
        expect(result.summary).not.toContain(workdir);
      });

      it("takes an absolute plan path as it is", () => {
        const { workdir, report, calls } = repository();
        const plan = join(workdir, "infra", "tfplan");
        expect(report({ plan, "working-directory": "infra" }).status).toBe(0);
        expect(calls()).toEqual([join(workdir, "infra"), "show", "-json", plan]);
      });

      it("runs terraform in the step's directory without working-directory", () => {
        const { workdir, report, calls } = repository();
        expect(report({ plan: "infra/tfplan" }).status).toBe(0);
        expect(calls()).toEqual([workdir, "show", "-json", join(workdir, "infra", "tfplan")]);
      });

      it("names the plan in an error as the input did, not by the runner's path", () => {
        const { workdir, report } = repository();
        writeFileSync(join(workdir, "infra", "tfplan"), "PK\u0003\u0004broken");
        const result = report({ plan: "infra/tfplan", "working-directory": "infra" });
        expect(result.status).toBe(1);
        expect(result.stdout).toContain("show -json infra/tfplan` exited with 1");
        expect(result.stdout).toContain("Error: infra/tfplan is not a plan of this root");
        expect(result.stdout).not.toContain(join(workdir, "infra"));
      });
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

  describe("show-sensitive and site-dir", () => {
    const SHA = "0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b";
    const SLUG = "prod-eu-west-1";
    const PREFIX = `runs/pr-12/${SHA}/9001-3/${SLUG}/`;
    const SECRETS = [
      "SECRET-create-password",
      "SECRET-update-new",
      "SECRET-map-new",
      "SECRET-list-new",
      "SECRET-replace-old-key",
      "SECRET-delete-result",
      "SECRET-output-new",
      "SECRET-output-unchanged",
    ];
    let pullEnv: Record<string, string>;
    let result: RunResult;

    beforeAll(() => {
      const eventDir = mkdtempSync(join(tmpdir(), "tfdv-event-"));
      const eventPath = join(eventDir, "event.json");
      writeFileSync(eventPath, JSON.stringify({ pull_request: { number: 12, head: { sha: SHA, ref: "feature/x" } } }));
      pullEnv = { GITHUB_EVENT_PATH: eventPath, GITHUB_RUN_ATTEMPT: "3", GITHUB_ACTOR: "octocat" };
      result = runAction(
        REPORT_BUNDLE,
        {
          plan: join(ROOT, "fixtures", "plan-sensitive.json"),
          label: "prod / eu-west-1",
          check: "false",
          "out-dir": "out",
          "site-dir": "site",
          "show-sensitive": "true",
        },
        undefined,
        pullEnv,
      );
    });

    it("exits cleanly", () => {
      expect(result.status).toBe(0);
    });

    it("shows the sensitive values in the HTML report only", () => {
      const html = readFileSync(join(result.workdir, "out", "index.html"), "utf8");
      // An unchanged output is listed without its value, sensitive or not.
      for (const secret of SECRETS.filter((s) => s !== "SECRET-output-unchanged")) expect(html).toContain(secret);
      expect(html).toContain('data-sensitive="unmasked"');
      const masked = [
        readFileSync(join(result.workdir, "out", "tf-diff-viz.json"), "utf8"),
        result.summary,
        result.stdout,
        JSON.stringify(result.outputs),
        readFileSync(join(result.workdir, "site", PREFIX, "run.json"), "utf8"),
      ];
      for (const text of masked) for (const secret of SECRETS) expect(text).not.toContain(secret);
    });

    it("warns that the HTML holds secrets", () => {
      expect(result.stdout).toMatch(/::warning::show-sensitive is on: the HTML report in .*out and .*site shows the values terraform marked sensitive/);
    });

    it("writes the site tree of the contract", () => {
      const site = join(result.workdir, "site");
      // The action resolves against its real directory; macOS keeps temp dirs behind a symlink.
      expect(result.outputs["site-dir"]).toBe(realpathSync(site));
      expect(result.outputs["site-path"]).toBe(PREFIX);
      expect(readFileSync(join(site, PREFIX, "index.html"), "utf8")).toBe(readFileSync(join(result.workdir, "out", "index.html"), "utf8"));

      const runJson = readFileSync(join(site, PREFIX, "run.json"), "utf8");
      expect(runJson.endsWith("}\n")).toBe(true);
      const record = JSON.parse(runJson);
      expect(record).toMatchObject({
        schema: 1,
        workspace: "prod / eu-west-1",
        slug: SLUG,
        scope: "pr-12",
        pr: 12,
        sha: SHA,
        ref: "feature/x",
        actor: "octocat",
        repository: "acme/infra",
        run: "9001-3",
        runUrl: "https://github.com/acme/infra/actions/runs/9001",
        hasChanges: true,
        destructive: true,
        sensitive: true,
        path: `${PREFIX}index.html`,
      });
      // The counts the action's own outputs give.
      expect(record.counts).toEqual({
        create: Number(result.outputs["create"]),
        update: Number(result.outputs["update"]),
        delete: Number(result.outputs["delete"]),
        replace: Number(result.outputs["replace"]),
        total: Number(result.outputs["total"]),
      });
      const model = JSON.parse(readFileSync(join(result.workdir, "out", "tf-diff-viz.json"), "utf8"));
      expect(record.createdAt).toBe(model.generatedAt);

      const entries = readdirSync(join(site, "index", "workspaces", SLUG));
      expect(entries).toEqual([`${String(9999999999999 - Date.parse(record.createdAt)).padStart(13, "0")}-9001-3.json`]);
      expect(readFileSync(join(site, "index", "workspaces", SLUG, entries[0]!), "utf8")).toBe(runJson);
    });

    it("keeps the site masked without show-sensitive", () => {
      const plain = runAction(
        REPORT_BUNDLE,
        { plan: join(ROOT, "fixtures", "plan-sensitive.json"), label: "prod / eu-west-1", check: "false", "out-dir": "out", "site-dir": "site" },
        undefined,
        { ...pullEnv, GITHUB_EVENT_PATH: undefined, GITHUB_RUN_ATTEMPT: undefined },
      );
      expect(plain.status).toBe(0);
      expect(plain.stdout).not.toContain("show-sensitive");
      // Without a pull request the run is manual, on GITHUB_SHA, first attempt.
      const prefix = "runs/manual/1111111111111111111111111111111111111111/9001-1/prod-eu-west-1/";
      expect(plain.outputs["site-path"]).toBe(prefix);
      const html = readFileSync(join(plain.workdir, "site", prefix, "index.html"), "utf8");
      for (const secret of SECRETS) expect(html).not.toContain(secret);
      expect(html).not.toContain("data-sensitive");
      expect(JSON.parse(readFileSync(join(plain.workdir, "site", prefix, "run.json"), "utf8"))).toMatchObject({
        scope: "manual",
        pr: null,
        sensitive: false,
        ref: "",
      });
    });

    it("fails before writing anything when it cannot name the run", () => {
      const failed = runAction(
        REPORT_BUNDLE,
        { plan: join(ROOT, "fixtures", "plan-sensitive.json"), check: "false", "out-dir": "out", "site-dir": "site" },
        undefined,
        { GITHUB_RUN_ID: undefined },
      );
      expect(failed.status).toBe(1);
      expect(failed.stdout).toContain("site-dir needs the workflow run id");
      expect(existsSync(join(failed.workdir, "out"))).toBe(false);
      expect(existsSync(join(failed.workdir, "site"))).toBe(false);
    });

    const PLAN = join(ROOT, "fixtures", "plan-sensitive.json");
    const site = (inputs: Record<string, string>, cwd?: string, env: Record<string, string | undefined> = pullEnv) =>
      runAction(REPORT_BUNDLE, { plan: PLAN, label: "prod", check: "false", "out-dir": "out", "site-dir": "site", ...inputs }, cwd, env);
    const event = (payload: unknown) => {
      const path = join(mkdtempSync(join(tmpdir(), "tfdv-event-")), "event.json");
      writeFileSync(path, JSON.stringify(payload));
      return { GITHUB_EVENT_PATH: path, GITHUB_REF: "refs/heads/main", GITHUB_RUN_ATTEMPT: "1" };
    };
    const files = (dir: string): string[] =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => !entry.isDirectory())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
        .sort();

    describe("a pull request the event does not carry", () => {
      const EVENTS: [string, unknown, Record<string, string>][] = [
        ["issue_comment", { issue: { number: 12, pull_request: {} } }, {}],
        ["workflow_run with pr-number", { workflow_run: { id: 1 } }, { "pr-number": "12" }],
        ["another pull request's event", { pull_request: { number: 7, head: { sha: "7".repeat(40), ref: "other" } } }, { "pr-number": "12" }],
      ];

      it.each(EVENTS)("fails on %s without head-sha, before terraform runs", (_name, payload, inputs) => {
        const failed = site({ ...inputs, plan: "no-such-plan", "terraform-bin": "no-such-terraform" }, undefined, event(payload));
        expect(failed.status).toBe(1);
        expect(failed.stdout).toContain("the commit of pull request #12 is not known");
        expect(failed.stdout).toContain("Set `head-sha`");
        expect(existsSync(join(failed.workdir, "site"))).toBe(false);
      });

      it.each(EVENTS)("takes head-sha on %s, and does not give the workflow's branch for the pull request's", (_name, payload, inputs) => {
        const run = site({ ...inputs, "head-sha": SHA }, undefined, event(payload));
        expect(run.status).toBe(0);
        expect(run.outputs["site-path"]).toBe(`runs/pr-12/${SHA}/9001-1/prod/`);
        expect(JSON.parse(readFileSync(join(run.workdir, "site", run.outputs["site-path"]!, "run.json"), "utf8"))).toMatchObject({ pr: 12, sha: SHA, ref: "" });
      });

      it("changes nothing without site-dir", () => {
        const run = site({ "site-dir": "" }, undefined, event(EVENTS[0]![1]));
        expect(run.status).toBe(0);
        expect(JSON.parse(readFileSync(join(run.workdir, "out", "tf-diff-viz.json"), "utf8")).meta).toMatchObject({ prNumber: 12, ref: "refs/heads/main", sha: "1".repeat(40) });
      });

      it("still names the branch of a run with no pull request", () => {
        const run = site({}, undefined, event({}));
        expect(JSON.parse(readFileSync(join(run.workdir, "site", run.outputs["site-path"]!, "run.json"), "utf8"))).toMatchObject({ pr: null, sha: "1".repeat(40), ref: "main" });
      });
    });

    describe("what is in site-dir already", () => {
      const refused = (run: RunResult, message: string | RegExp) => {
        expect(run.status).toBe(1);
        expect(run.stdout).toMatch(message);
        // Before the plan is read.
        expect(run.stdout).not.toContain("Reading plan");
      };

      it("refuses a directory that holds anything but the tree", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        mkdirSync(join(cwd, "site", "runs"), { recursive: true });
        writeFileSync(join(cwd, "site", "index.html"), "planted");
        refused(site({}, cwd), /site already holds "index\.html", and everything in it would be published/);
        expect(files(join(cwd, "site"))).toEqual(["index.html"]);
      });

      it("refuses an out-dir inside it", () => {
        refused(site({ "out-dir": "site" }), "site-dir must not hold out-dir");
        refused(site({ "out-dir": "site/runs/out" }), "site-dir must not hold out-dir");
        expect(site({ "out-dir": "site-out" }).status).toBe(0);
      });

      it.each([
        ["itself", "site", "directory"],
        ["runs", "site/runs", "directory"],
        ["the pull request's directory", "site/runs/pr-12", "directory"],
        ["the workspace's directory", `site/runs/pr-12/${SHA}/9001-3/prod`, "directory"],
        ["index", "site/index", "directory"],
        ["the workspace's index", "site/index/workspaces/prod", "directory"],
        ["the page", `site/runs/pr-12/${SHA}/9001-3/prod/index.html`, "file"],
        ["the page, leading nowhere", `site/runs/pr-12/${SHA}/9001-3/prod/index.html`, "nothing"],
      ])("refuses to write through a symbolic link at %s", (_name, at, target) => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const outside = join(cwd, "outside");
        mkdirSync(outside);
        writeFileSync(join(outside, "file"), "untouched");
        mkdirSync(join(cwd, at, ".."), { recursive: true });
        symlinkSync(target === "directory" ? outside : join(outside, target === "file" ? "file" : "none"), join(cwd, at));
        refused(site({}, cwd), /is a symbolic link, and the action does not write through one/);
        expect(readdirSync(outside)).toEqual(["file"]);
        expect(readFileSync(join(outside, "file"), "utf8")).toBe("untouched");
      });

      it("says that all of it will be published", () => {
        expect(result.stdout).toMatch(/::warning::show-sensitive is on: .*Everything in .*site will be published, not only what this step writes there/);
        expect(site({}).stdout).toMatch(/Everything in .*site will be published/);
      });

      it("takes several workspaces of one job, and keeps every page", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        for (const label of ["one", "two", "three"]) expect(site({ label }, cwd).status).toBe(0);
        expect(files(join(cwd, "site")).filter((file) => file.endsWith("index.html"))).toEqual(
          ["one", "three", "two"].map((slug) => `runs/pr-12/${SHA}/9001-3/${slug}/index.html`),
        );
        expect(files(join(cwd, "site"))).toHaveLength(9);
      });

      it("refuses a second workspace with the slug of the first, and leaves the first alone", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const first = site({ label: "Prod_EU" }, cwd);
        expect(first.status).toBe(0);
        const page = join(cwd, "site", first.outputs["site-path"]!, "index.html");
        const before = readFileSync(page, "utf8");
        refused(site({ label: "prod-eu" }, cwd), /already holds a report for the slug "prod-eu" in this run: "Prod_EU" and "prod-eu" would be the same page/);
        expect(readFileSync(page, "utf8")).toBe(before);
        expect(files(join(cwd, "site"))).toHaveLength(3);
      });

      it("knows a workspace again by a label longer than run.json holds", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const label = `prod ${"\u{1F600}y".repeat(150)}`;
        const slug = "prod";
        const first = site({ label, slug }, cwd);
        expect(first.status).toBe(0);
        const record = JSON.parse(readFileSync(join(cwd, "site", first.outputs["site-path"]!, "run.json"), "utf8"));
        expect(Array.from(record.workspace)).toHaveLength(120);
        const again = site({ label, slug }, cwd);
        expect(again.status).toBe(0);
        expect(again.stdout).toContain("::warning::Replaced the page this run had already written for");
        // Another call finds the tree in order, and another label is still another workspace.
        expect(site({ label: "other" }, cwd).status).toBe(0);
        refused(site({ label: `x${label}`, slug }, cwd), 'already holds a report for the slug "prod" in this run');
        expect(files(join(cwd, "site"))).toHaveLength(6);
      });

      it("refuses a second workspace whose long label differs only where run.json cuts it", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const long = `infra/${"x".repeat(130)}`;
        const first = site({ label: `${long}/dev`, slug: "same" }, cwd);
        expect(first.status).toBe(0);
        const page = join(cwd, "site", first.outputs["site-path"]!, "index.html");
        const before = readFileSync(page, "utf8");
        // The slug comes from the first 80 characters, so labels alone can meet like this too.
        refused(site({ label: `${long}/prod`, slug: "same" }, cwd), 'already holds a report for the slug "same" in this run');
        expect(readFileSync(page, "utf8")).toBe(before);
        expect(site({ label: `${long}/dev`, slug: "same" }, cwd).status).toBe(0);
        expect(files(join(cwd, "site"))).toHaveLength(3);
      });

      it("takes a page from another version of the action", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        expect(site({ label: "one" }, cwd).status).toBe(0);
        for (const file of files(join(cwd, "site")).filter((path) => path.endsWith(".json"))) {
          const path = join(cwd, "site", file);
          writeFileSync(path, readFileSync(path, "utf8").replace(/"version": "[^"]*"/, '"version": "99.0.0-rc.1"'));
        }
        expect(site({ label: "two" }, cwd).status).toBe(0);
        expect(site({ label: "one" }, cwd).status).toBe(0);
        expect(files(join(cwd, "site"))).toHaveLength(6);
      });

      it.each(["1.5", "10000000000", "0", "00", "012", "1e3", "0x10", "+12", "12.0"])("refuses the pull request number %s before the plan is read", (number) => {
        refused(site({ "pr-number": number, "head-sha": SHA }), "is not a pull request number");
        refused(site({ "pr-number": number }), "is not a pull request number");
        refused(site({ "pr-number": number }, undefined, event({})), "is not a pull request number");
      });

      it("takes an empty pr-number for one not given", () => {
        for (const number of ["", " "]) {
          expect(site({ "pr-number": number }).outputs["site-path"]).toBe(`runs/pr-12/${SHA}/9001-3/prod/`);
          expect(site({ "pr-number": number }, undefined, event({})).outputs["site-path"]).toBe(`runs/manual/${"1".repeat(40)}/9001-1/prod/`);
        }
        expect(site({ "pr-number": " 13 ", "head-sha": SHA }, undefined, event({})).outputs["site-path"]).toBe(`runs/pr-13/${SHA}/9001-1/prod/`);
      });

      it.each([["0", 12], ["1e3", 1000], ["0x10", 16]])("reads the pull request number %s as before without site-dir", (number, expected) => {
        const run = site({ "site-dir": "", "pr-number": number });
        expect(run.status).toBe(0);
        expect(JSON.parse(readFileSync(join(run.workdir, "out", "tf-diff-viz.json"), "utf8")).meta.prNumber).toBe(expected);
      });

      it("says that another version may have written a record it does not know", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        expect(site({ label: "one" }, cwd).status).toBe(0);
        for (const file of files(join(cwd, "site")).filter((path) => path.endsWith(".json"))) {
          const path = join(cwd, "site", file);
          writeFileSync(path, readFileSync(path, "utf8").replace(/ *"version": "[^"]*",\n/, ""));
        }
        refused(site({ label: "two" }, cwd), "Another version of the action may have written it: use one version in the whole job.");
      });

      it("refuses a page it cannot tell the workspace of", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const directory = join(cwd, "site", "runs", "pr-12", SHA, "9001-3", "prod");
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, "index.html"), "planted");
        refused(site({}, cwd), "no record of whose it is");
      });

      it("takes the same call again, and refuses to publish what another attempt left", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        expect(site({}, cwd).status).toBe(0);
        const again = site({}, cwd);
        expect(again.status).toBe(0);
        expect(again.stdout).toContain('::warning::Replaced the page this run had already written for "prod"');
        // One page, one record and one index entry, which is the record.
        const tree = files(join(cwd, "site"));
        expect(tree).toHaveLength(3);
        expect(readFileSync(join(cwd, "site", tree[0]!), "utf8")).toBe(readFileSync(join(cwd, "site", tree[2]!), "utf8"));

        // A re-run is another run, and starts from an empty directory on a runner.
        const next = { ...pullEnv, GITHUB_RUN_ATTEMPT: "4" };
        refused(site({}, cwd, next), /already holds .*"runs\/pr-12\/[0-9a-f]{40}\/9001-3"/);
        const rerun = site({ "site-dir": "site-4" }, cwd, next);
        expect(rerun.status).toBe(0);
        expect(rerun.stdout).not.toContain("Replaced");
        expect(files(join(cwd, "site"))).toEqual(tree);
      });

      it("takes a directory that is there and empty, and one several levels from being there", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        mkdirSync(join(cwd, "site"));
        expect(site({}, cwd).status).toBe(0);
        expect(site({ "site-dir": "a/b/site" }, cwd).status).toBe(0);
        expect(files(join(cwd, "a", "b", "site"))).toEqual(files(join(cwd, "site")).map((file) => expect.stringMatching(file.startsWith("index") ? /^index/ : file)));
      });

      const RUN = `runs/pr-12/${SHA}/9001-3`;
      /** A working directory whose site has what an earlier call wrote for "one". */
      const withEarlier = () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        expect(site({ label: "one" }, cwd).status).toBe(0);
        return cwd;
      };
      const plant = (path: string) => {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, "PLANTED-content");
      };

      it.each<[string, string, string, string?]>([
        ["in runs", "runs/evil.html", "runs/evil.html"],
        ["in another scope", `runs/x/evil.html`, "runs/x"],
        ["in another pull request", `runs/pr-13/${SHA}/9001-3/one/index.html`, "runs/pr-13"],
        ["in another commit", `runs/pr-12/${"f".repeat(40)}/9001-3/one/index.html`, `runs/pr-12/${"f".repeat(40)}`],
        ["in another run", `runs/pr-12/${SHA}/9002-1/one/index.html`, `runs/pr-12/${SHA}/9002-1`],
        ["below a name like a slug", `${RUN}/evil/x`, `${RUN}/evil/x`],
        ["beside the workspaces", `${RUN}/evil.html`, `${RUN}/evil.html`],
        ["beside the workspaces, named like one", `${RUN}/evil`, "", "is in the way: it is not a directory"],
        ["with a slug that is none", `${RUN}/-x/index.html`, `${RUN}/-x`],
        ["with a slug the Worker would not read", `${RUN}/a_b/index.html`, `${RUN}/a_b`],
        ["beside a page", `${RUN}/one/evil.html`, `${RUN}/one/evil.html`],
        ["below a page", `${RUN}/one/deep/evil.html`, `${RUN}/one/deep`],
        ["in index", "index/evil.html", "index/evil.html"],
        ["in the workspaces of index", "index/workspaces/evil/evil.html", "index/workspaces/evil/evil.html"],
        ["in the index, for another run", "index/workspaces/one/8202000000000-9002-1.json", "index/workspaces/one/8202000000000-9002-1.json"],
        ["in the index, for this run", "index/workspaces/one/0000000000000-9001-3.json", "index/workspaces/one/0000000000000-9001-3.json"],
        ["in the index, for a workspace with no page", "index/workspaces/ghost/0000000000000-9001-3.json", "index/workspaces/ghost/0000000000000-9001-3.json"],
      ])("refuses a file planted %s, and says which", (_name, at, named, message = `already holds "${named}", and everything in it would be published`) => {
        const cwd = withEarlier();
        plant(join(cwd, "site", at));
        const before = files(join(cwd, "site"));
        const run = site({}, cwd);
        refused(run, message);
        expect(run.stdout).toContain(`"${named || at}"`);
        expect(run.stdout).not.toContain("PLANTED");
        expect(files(join(cwd, "site"))).toEqual(before);
      });

      it("names three of many, on one line whatever they are called", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        for (const name of ["a\n::warning::x", "b", "c", "d", "e"]) plant(join(cwd, "site", "runs", name));
        const run = site({}, cwd);
        refused(run, /and 2 more, and everything/);
        expect(run.stdout).not.toMatch(/^::warning::/m);
      });

      it.each<[string, (record: Record<string, unknown>) => unknown]>([
        ["is not JSON", () => "PLANTED"],
        ["is not a record", () => ({ workspace: "one", createdAt: "2026-12-17T09:30:00.000Z" })],
        ["names another pull request", (record) => ({ ...record, pr: 13 })],
        ["leads to another page", (record) => ({ ...record, path: "runs/x/evil.html" })],
        ["has a key too many", (record) => ({ ...record, extra: "PLANTED" })],
        ["has a version that is none", (record) => ({ ...record, version: "PLANTED" })],
        ["has a longer label than the action writes", (record) => ({ ...record, workspace: "x".repeat(121) })],
        ["has a value of another type", (record) => ({ ...record, actor: { PLANTED: 1 } })],
      ])("refuses another workspace's page whose run.json %s", (_name, change) => {
        const cwd = withEarlier();
        const file = join(cwd, "site", RUN, "one", "run.json");
        const planted = change(JSON.parse(readFileSync(file, "utf8")));
        writeFileSync(file, typeof planted === "string" ? planted : `${JSON.stringify(planted, null, 2)}\n`);
        const run = site({}, cwd);
        refused(run, /slug "one" in this run .*no record of whose it is/);
        expect(run.stdout).not.toContain("PLANTED");
      });

      it("refuses a record without its page, without its index entry, or with another", () => {
        const pageless = withEarlier();
        rmSync(join(pageless, "site", RUN, "one", "index.html"));
        refused(site({}, pageless), "no record of whose it is");
        const cwd = withEarlier();
        const directory = join(cwd, "site", "index", "workspaces", "one");
        const entry = join(directory, readdirSync(directory)[0]!);
        writeFileSync(entry, "PLANTED");
        refused(site({}, cwd), "has no index entry with the same content");
        rmSync(entry);
        refused(site({}, cwd), "has no index entry with the same content");
      });

      const LINK_AT = ["evil", "runs/evil", "runs/pr-12/evil", `runs/pr-12/${SHA}/evil`, `${RUN}/two`, `${RUN}/one/evil`, "index/evil", "index/workspaces/two", "index/workspaces/one/1-9001-3.json"];
      it.each(LINK_AT.flatMap((at) => ["directory", "file", "nothing"].map((target) => [at, target] as const)))(
        "refuses a symbolic link at %s to a %s, though it writes nothing there",
        (at, target) => {
          const cwd = withEarlier();
          mkdirSync(join(cwd, "outside"));
          writeFileSync(join(cwd, "outside", "file"), "untouched");
          symlinkSync(join(cwd, "outside", target === "directory" ? "" : target === "file" ? "file" : "none"), join(cwd, "site", at));
          const run = site({}, cwd);
          refused(run, `"${at}" in `);
          expect(run.stdout).toContain("is a symbolic link, and the action does not write through one");
          expect(run.stdout).not.toContain("untouched");
        },
      );

      it("refuses a named pipe, without waiting on it", (context) => {
        const cwd = withEarlier();
        try {
          execFileSync("mkfifo", [join(cwd, "site", RUN, "one", "pipe")], { stdio: "ignore" });
        } catch {
          context.skip();
        }
        refused(site({}, cwd), `"${RUN}/one/pipe" in `);
        rmSync(join(cwd, "site", RUN, "one", "run.json"));
        execFileSync("mv", [join(cwd, "site", RUN, "one", "pipe"), join(cwd, "site", RUN, "one", "run.json")]);
        refused(site({}, cwd), "is neither a file nor a directory");
      });

      it("refuses a file whose name is not UTF-8", (context) => {
        const cwd = withEarlier();
        try {
          writeFileSync(Buffer.concat([Buffer.from(join(cwd, "site", RUN, "one") + "/"), Buffer.from([0xff, 0xfe])]), "PLANTED");
        } catch {
          context.skip(); // macOS takes no such name.
        }
        refused(site({}, cwd), "already holds");
      });

      it("gives up on a tree of more than 10,000 entries", () => {
        const cwd = mkdtempSync(join(tmpdir(), "tfdv-"));
        const directory = join(cwd, "site", RUN);
        for (let i = 0; i <= 10_000; i++) mkdirSync(join(directory, `w${i}`), { recursive: true });
        refused(site({}, cwd), "holds more than 10000 files and directories");
      }, 60_000);

      describe("links above it", () => {
        /** The real path, so that no link of the system's is in the way unless a test wants one. */
        const make = () => realpathSync(mkdtempSync(join(tmpdir(), "tfdv-")));

        it.each([
          ["out of the workspace", (cwd: string) => join(cwd, "..", `${basename(cwd)}-outside`)],
          ["elsewhere in the workspace", (cwd: string) => join(cwd, "elsewhere")],
        ])("refuses a parent in the workspace that is a link %s", (_name, to) => {
          const cwd = make();
          mkdirSync(to(cwd));
          symlinkSync(to(cwd), join(cwd, "build"));
          for (const env of [{ GITHUB_WORKSPACE: cwd }, { GITHUB_WORKSPACE: undefined }]) {
            for (const dir of ["build/site", "build/deep/site", join(cwd, "build", "site")]) {
              const run = site({ "site-dir": dir }, cwd, { ...pullEnv, ...env });
              refused(run, `${join(cwd, "build")} is a symbolic link`);
            }
          }
          expect(readdirSync(to(cwd))).toEqual([]);
        });

        it("refuses one that leads nowhere yet, and one reached through a link outside the workspace", () => {
          const cwd = make();
          const outside = make();
          symlinkSync(join(outside, "none"), join(cwd, "build"));
          symlinkSync(join(cwd, "build"), join(outside, "via"));
          for (const dir of ["build/site", join(outside, "via", "site")]) {
            refused(site({ "site-dir": dir }, cwd, { ...pullEnv, GITHUB_WORKSPACE: cwd }), `${join(cwd, "build")} is a symbolic link`);
          }
          expect(readdirSync(outside)).toEqual(["via"]);
        });

        it("follows a link above it outside the workspace, and gives the path as it was given", () => {
          const cwd = make();
          const outside = make();
          mkdirSync(join(outside, "real"));
          symlinkSync(join(outside, "real"), join(outside, "temp"));
          const given = join(outside, "temp", "site");
          for (const label of ["one", "two", "two"]) {
            const run = site({ "site-dir": given, label }, cwd, { ...pullEnv, GITHUB_WORKSPACE: cwd });
            expect(run.status).toBe(0);
            expect(run.outputs["site-dir"]).toBe(given);
          }
          expect(files(join(outside, "real", "site"))).toHaveLength(6);
        });

        it("takes a workspace that is itself behind a link", () => {
          const real = make();
          mkdirSync(join(real, "work"));
          symlinkSync(join(real, "work"), join(real, "link"));
          const cwd = join(real, "link");
          const run = site({ "site-dir": join(cwd, "build", "site") }, cwd, { ...pullEnv, GITHUB_WORKSPACE: cwd });
          expect(run.status).toBe(0);
          expect(files(join(real, "work", "build", "site"))).toHaveLength(3);
        });

        it("refuses an out-dir that a link takes into it", () => {
          const cwd = make();
          symlinkSync(join(cwd, "site"), join(cwd, "out"));
          refused(site({}, cwd), "site-dir must not hold out-dir");
          refused(site({ "out-dir": "out/runs/deep" }, cwd), "site-dir must not hold out-dir");
          expect(existsSync(join(cwd, "site"))).toBe(false);
        });

        it.each(["index.html", "tf-diff-viz.json"])("refuses an out-dir whose %s is a link into it", (name) => {
          const cwd = withEarlier();
          const page = join(cwd, "site", RUN, "one", "index.html");
          const before = readFileSync(page, "utf8");
          rmSync(join(cwd, "out", name));
          symlinkSync(page, join(cwd, "out", name));
          refused(site({}, cwd), "site-dir must not hold out-dir");
          expect(readFileSync(page, "utf8")).toBe(before);
        });

        it("still writes an out-dir that is a link to anywhere else, and a site-dir inside out-dir", () => {
          const cwd = make();
          mkdirSync(join(cwd, "elsewhere"));
          symlinkSync(join(cwd, "elsewhere"), join(cwd, "out"));
          expect(site({}, cwd).status).toBe(0);
          expect(readdirSync(join(cwd, "elsewhere")).sort()).toEqual(["index.html", "tf-diff-viz.json"]);
          expect(site({ "out-dir": "report", "site-dir": "report/site" }, cwd).status).toBe(0);
        });
      });
    });

    it("warns when two workspaces share the slug workspace-url links by", () => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-same-"));
      for (const label of ["Prod_EU", "prod-eu", "other"]) {
        const leg = site({ label });
        const legDir = join(workdir, "reports", label);
        mkdirSync(legDir, { recursive: true });
        copyFileSync(join(leg.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
      }
      const inputs = { "reports-dir": "reports", "out-dir": "combined", comment: "none", check: "false" };
      const linked = runAction(AGGREGATE_BUNDLE, { ...inputs, "workspace-url": "https://plans.example.com/{slug}/" }, workdir);
      expect(linked.status).toBe(0);
      const warnings = linked.stdout.split("\n").filter((line) => line.startsWith("::warning::"));
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('"Prod_EU"');
      expect(warnings[0]).toContain('"prod-eu"');
      expect(warnings[0]).toContain("have the same slug");
      expect(runAction(AGGREGATE_BUNDLE, { ...inputs, "base-url": "https://plans.example.com" }, workdir).stdout).not.toContain("::warning::");
    });

    it("puts a slug input where the aggregate's workspace-url links to", () => {
      const leg = runAction(REPORT_BUNDLE, {
        plan: join(ROOT, "fixtures", "plan-sensitive.json"),
        check: "false",
        slug: "../Prod_EU",
        "out-dir": "out",
        "site-dir": "site",
      });
      expect(leg.status).toBe(0);
      // Never a path of its own choosing: the slug's segment is the one the rebuild gives it.
      const prefix = leg.outputs["site-path"] ?? "";
      expect(prefix).toMatch(/^runs\/manual\/[0-9a-f]{40}\/\d+-\d+\/prod-eu\/$/);
      expect(existsSync(join(leg.workdir, "site", prefix, "index.html"))).toBe(true);

      const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-slug-"));
      const legDir = join(workdir, "reports", "prod");
      mkdirSync(legDir, { recursive: true });
      copyFileSync(join(leg.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
      const run = runAction(
        AGGREGATE_BUNDLE,
        { "reports-dir": "reports", "out-dir": "combined", comment: "none", check: "false", "workspace-url": "https://plans.example.com/{slug}/" },
        workdir,
      );
      expect(run.status).toBe(0);
      expect(run.summary).toContain("https://plans.example.com/prod-eu/");
    });

    it("links each workspace to its own page from the masked model alone", () => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-sens-"));
      const legDir = join(workdir, "reports", "prod");
      mkdirSync(legDir, { recursive: true });
      copyFileSync(join(result.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
      const run = runAction(
        AGGREGATE_BUNDLE,
        {
          "reports-dir": "reports",
          "out-dir": "combined",
          comment: "none",
          check: "false",
          "base-url": "https://plans.example.com/pr-12",
          "workspace-url": `https://plans.example.com/runs/pr-12/${SHA}/9001-3/{slug}/index.html`,
        },
        workdir,
      );
      expect(run.status).toBe(0);
      expect(run.summary).toContain(`https://plans.example.com/${PREFIX}index.html`);
      expect(run.summary).not.toContain("index.html#prod-eu-west-1");
      for (const text of [run.summary, run.stdout, readFileSync(join(workdir, "combined", "index.html"), "utf8")]) {
        for (const secret of SECRETS) expect(text).not.toContain(secret);
      }
    });

    it("warns and keeps base-url links for an unusable workspace-url", () => {
      const workdir = mkdtempSync(join(tmpdir(), "tfdv-agg-sens-"));
      const legDir = join(workdir, "reports", "prod");
      mkdirSync(legDir, { recursive: true });
      copyFileSync(join(result.workdir, "out", "tf-diff-viz.json"), join(legDir, "tf-diff-viz.json"));
      const run = runAction(
        AGGREGATE_BUNDLE,
        {
          "reports-dir": "reports",
          comment: "none",
          check: "false",
          "base-url": "https://plans.example.com/pr-12",
          "workspace-url": "https://{slug}.plans.example.com/",
        },
        workdir,
      );
      expect(run.status).toBe(0);
      expect(run.stdout).toContain("::warning::Ignoring workspace-url");
      expect(run.summary).toContain("https://plans.example.com/pr-12/index.html#prod-eu-west-1");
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

    describe("expected-workspaces as a JSON array", () => {
      const aggregate = (expected: string, workdir = result.workdir) =>
        runAction(
          AGGREGATE_BUNDLE,
          { "reports-dir": "reports", "out-dir": "site3", comment: "none", check: "false", "expected-workspaces": expected },
          workdir,
        );

      it("takes the output of discover for a name with a comma", () => {
        const workdir = mkdtempSync(join(tmpdir(), "tfdv-comma-"));
        writeFileSync(join(workdir, ".tf-diff-viz.yml"), "workspaces:\n  - {name: 'one, two', dir: a}\n  - {name: 'three, four', dir: b}\n");
        const selected = runAction(DISCOVER_BUNDLE, { mode: "all" }, workdir).outputs["workspaces"]!;
        const [leg] = JSON.parse(selected) as string[];
        runAction(
          REPORT_BUNDLE,
          { plan: join(ROOT, "fixtures", "plan-mixed.json"), label: leg!, check: "false", "out-dir": "reports/one" },
          workdir,
        );

        const run = aggregate(selected, workdir);
        expect(run.status).toBe(1);
        expect(run.outputs["missing"]).toBe("three, four");
        expect(run.summary).toContain("No plan was reported for `three, four`.");

        expect(aggregate(JSON.stringify([leg]), workdir)).toMatchObject({ status: 0, outputs: { missing: "" } });
      });

      it("takes an empty array, and one over several lines", () => {
        expect(aggregate("[]").status).toBe(0);
        expect(aggregate('\n[\n  "dev / eu-west-1",\n  "prod / us-east-1"\n]\n').status).toBe(0);
      });

      it.each([
        ['["dev", 1]', "Item 2 is not a string."],
        ['[["dev"]]', "Item 1 is not a string."],
        ["[null]", "Item 1 is not a string."],
      ])("fails on %s", (expected, reason) => {
        const run = aggregate(expected);
        expect(run.status).toBe(1);
        expect(run.stdout).toContain('Input "expected-workspaces" starts with "[", so it must be a JSON array of strings');
        expect(run.stdout).toContain(reason);
      });

      it.each(["['dev']", '["dev", "prod"', "[dev], prod"])("says why %s is not JSON", (expected) => {
        // The wording is the JSON parser's, and differs between Node versions.
        let reason = "";
        try {
          JSON.parse(expected);
        } catch (error) {
          reason = (error as Error).message;
        }
        expect(reason).not.toBe("");

        const run = aggregate(expected);
        expect(run.status).toBe(1);
        expect(run.stdout).toContain(`so it must be a JSON array of strings, such as ["dev", "prod"]. ${reason}`);
      });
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
