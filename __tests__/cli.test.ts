import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, posix, resolve, win32 } from "node:path";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { findLocal } from "../scripts/media/local";
import { UsageError, parseCliArgs, reportDirectory } from "../src/cli/args";

const ROOT = resolve(__dirname, "..");
const CLI = join(ROOT, "bin", "tf-diff-viz.mjs");
const fixture = (name: string) => join(ROOT, "fixtures", name);

interface Run {
  stdout: string;
  stderr: string;
  status: number;
  cwd: string;
}

function runCli(args: string[], cwd?: string): Run {
  const dir = cwd ?? mkdtempSync(join(tmpdir(), "tfdv-cli-"));
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { stdout, stderr: "", status: 0, cwd: dir };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      stdout: failure.stdout ?? "",
      stderr: failure.stderr ?? "",
      status: failure.status ?? 1,
      cwd: dir,
    };
  }
}

/**
 * A stand-in for the terraform CLI: writes a zip-magic plan file and prints a
 * fixture for `show -json`. Lets the --run path be exercised without installing
 * terraform or touching a real cloud account.
 */
function stubTerraform(dir: string, planFixture: string): string {
  const path = join(dir, "fake-terraform");
  writeFileSync(
    path,
    [
      "#!/bin/sh",
      'if [ "$1" = "plan" ]; then',
      "  for arg in \"$@\"; do",
      "    case \"$arg\" in -out=*) out=\"${arg#-out=}\" ;; esac",
      "  done",
      '  printf "PK\\003\\004stub" > "$out"',
      '  echo "planned in $(pwd)" >&2',
      '  echo "$@" > "$TFDV_ARGS_LOG"',
      "  exit 0",
      "fi",
      'if [ "$1" = "show" ]; then',
      '  cat "$TFDV_FIXTURE"',
      "  exit 0",
      "fi",
      "exit 64",
    ].join("\n"),
    "utf8",
  );
  chmodSync(path, 0o755);
  void planFixture;
  return path;
}

describe("reportDirectory", () => {
  it.each([
    ["below the working directory", "/w/repo/envs/prod", "envs/prod"],
    ["below it, with a name that starts with dots", "/w/repo/..prod", "..prod"],
    ["the working directory", "/w/repo", undefined],
    ["its parent", "/w", undefined],
    ["beside it, with a name that starts the same", "/w/repo-two/prod", undefined],
    ["somewhere else", "/home/someone/prod", undefined],
  ])("%s", (_, dir, shown) => {
    expect(reportDirectory(dir, "/w/repo", posix)).toBe(shown);
  });

  it.each([
    ["below the working directory", "C:\\repo\\envs\\prod", "envs/prod"],
    ["beside it", "C:\\other\\prod", undefined],
    ["on another drive", "D:\\infra\\prod", undefined],
  ])("on Windows, %s", (_, dir, shown) => {
    expect(reportDirectory(dir, "C:\\repo", win32)).toBe(shown);
  });
});

describe("parseCliArgs", () => {
  it("derives a label from the plan's directory", () => {
    const parsed = parseCliArgs(["envs/prod/tfplan"]);
    expect(parsed).not.toBe("help");
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed.targets[0]).toMatchObject({ label: "prod", path: "envs/prod/tfplan" });
  });

  it("accepts an explicit label=path form", () => {
    const parsed = parseCliArgs(["staging=a/b/tfplan"]);
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed.targets[0]).toMatchObject({ label: "staging", path: "a/b/tfplan" });
  });

  it("does not mistake a Windows drive letter for a label", () => {
    const parsed = parseCliArgs(["C:/infra/tfplan"]);
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed.targets[0]?.path).toBe("C:/infra/tfplan");
  });

  it("forwards arguments after -- to terraform", () => {
    const parsed = parseCliArgs(["--run", "--", "-var-file=dev.tfvars", "-target=aws_s3_bucket.a"]);
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed.terraformArgs).toEqual(["-var-file=dev.tfvars", "-target=aws_s3_bucket.a"]);
  });

  it("takes a repeat threshold: the default, 0 for off, or a whole number from 2", () => {
    const threshold = (...args: string[]) => {
      const parsed = parseCliArgs([...args, "tfplan"]);
      if (parsed === "help" || parsed === "version") throw new Error("unreachable");
      return parsed.repeatThreshold;
    };
    expect(threshold()).toBe(5);
    expect(threshold("--repeat-threshold", "0")).toBe(0);
    expect(threshold("--repeat-threshold=12")).toBe(12);
    expect(() => threshold("--repeat-threshold", "1")).toThrow(UsageError);
    expect(() => threshold("--repeat-threshold", "lots")).toThrow(/must be 0 \(off\) or a whole number from 2/);
    expect(() => threshold("--repeat-threshold=")).toThrow(/needs a value/);
  });

  it("rejects combinations that cannot work", () => {
    expect(() => parseCliArgs([])).toThrow(/No plan given/);
    expect(() => parseCliArgs(["--run", "tfplan"])).toThrow(/takes no plan arguments/);
    expect(() => parseCliArgs(["-C", "infra", "tfplan"])).toThrow(/only applies with --run/);
    expect(() => parseCliArgs(["tfplan", "--", "-refresh=false"])).toThrow(/needs --run/);
    expect(() => parseCliArgs(["a/tfplan", "a/tfplan"])).toThrow(/Duplicate workspace label/);
    expect(() => parseCliArgs(["--max-resources", "0", "tfplan"])).toThrow(/positive integer/);
    expect(() => parseCliArgs(["--nope"])).toThrow(UsageError);
  });

  it("takes a modules.json and a base one for a single plan", () => {
    const parsed = parseCliArgs(["tfplan", "--modules", "m.json", "--base-modules", "b.json"]);
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed).toMatchObject({ modules: "m.json", baseModules: "b.json" });
    const plain = parseCliArgs(["tfplan"]);
    if (plain === "help" || plain === "version") throw new Error("unreachable");
    expect("modules" in plain).toBe(false);
    expect(() => parseCliArgs(["tfplan", "--base-modules", "b.json"])).toThrow(/needs --modules too/);
    expect(() => parseCliArgs(["a=x/tfplan", "b=y/tfplan", "--modules", "m.json"])).toThrow(/exactly one plan/);
    expect(() => parseCliArgs(["tfplan", "--modules", ""])).toThrow(/needs a path/);
  });

  it("masks sensitive values unless --show-sensitive is given", () => {
    const parsed = (args: string[]) => {
      const options = parseCliArgs(args);
      if (options === "help" || options === "version") throw new Error("expected options");
      return options;
    };
    expect(parsed(["tfplan.json"]).showSensitive).toBe(false);
    expect(parsed(["tfplan.json", "--show-sensitive"]).showSensitive).toBe(true);
  });

  it("plans the current directory by default with --run", () => {
    const parsed = parseCliArgs(["--run"]);
    if (parsed === "help" || parsed === "version") throw new Error("unreachable");
    expect(parsed.targets).toHaveLength(1);
    expect(parsed.targets[0]?.dir).toBe(resolve("."));
  });
});

describe("tf-diff-viz CLI", () => {
  beforeAll(() => {
    if (!existsSync(CLI)) throw new Error(`Missing ${CLI}. Run \`npm run build\` first.`);
  });

  it("prints help and exits cleanly", () => {
    const result = runCli(["--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("visual terraform plan diffs, locally");
  });

  it("renders a report from plan JSON without needing terraform", () => {
    const result = runCli([fixture("plan-mixed.json"), "-o", "report.html"]);
    expect(result.status).toBe(0);
    const html = readFileSync(join(result.cwd, "report.html"), "utf8");
    expect(html).toContain("aws_s3_bucket.legacy_logs");
    expect(result.stdout).toContain("2 to add, 2 to change, 1 to replace, 1 to destroy");
  });

  describe("says nothing of where on the machine the plan was", () => {
    const PLANS = join(ROOT, "examples", "plans");
    const names = readdirSync(PLANS, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    /** A copy of the examples, so that the directory is one no plan could mention by chance. */
    const repo = realpathSync(mkdtempSync(join(tmpdir(), "tfdv-repo-")));
    beforeAll(() => {
      cpSync(PLANS, join(repo, "plans"), { recursive: true });
      for (const name of names) {
        const packed = join(repo, "plans", name, "plan.json.gz");
        if (existsSync(packed)) writeFileSync(join(repo, "plans", name, "plan.json"), gunzipSync(readFileSync(packed)));
      }
    });

    /** The report and the model of an example, the way `cwd` and `plan` name it. */
    function draw(name: string, cwd: string, plan: string): { html: string; model: string } {
      const at = (file: string) => join(repo, "plans", name, file);
      const modules = existsSync(at("modules.json")) ? ["--modules", at("modules.json"), "--base-modules", at("base-modules.json")] : [];
      const result = runCli([plan, ...modules, "-o", "r.html", "--json", "m.json"], cwd);
      expect(result.status, result.stderr).toBe(0);
      const [html, model] = ["r.html", "m.json"].map((file) => readFileSync(join(cwd, file), "utf8")) as [string, string];
      // By name too, which also finds a way there such as `../tfdv-repo-x/plans`.
      for (const text of [html, model]) {
        expect(text.includes("tfdv-repo-")).toBe(false);
        expect(findLocal(text, { paths: [repo, ROOT, tmpdir(), realpathSync(tmpdir()), homedir()], names: [] })).toBeUndefined();
      }
      return { html, model };
    }
    const shown = (html: string) => /<span>dir <code>([^<]*)<\/code>/.exec(html)?.[1];

    it.each(names)("%s, by a relative and by an absolute path", (name) => {
      for (const plan of [`plans/${name}/plan.json`, join(repo, "plans", name, "plan.json")]) {
        const { html, model } = draw(name, repo, plan);
        expect(shown(html)).toBe(`plans/${name}`);
        expect(JSON.parse(model).workspaces[0].directory).toBe(`plans/${name}`);
      }
    });

    it("names no directory for a plan in the current one, or outside it", () => {
      const elsewhere = mkdtempSync(join(tmpdir(), "tfdv-cli-"));
      for (const [cwd, plan] of [
        [join(repo, "plans", "drift"), "plan.json"],
        [join(repo, "plans", "mixed"), "../drift/plan.json"],
        [elsewhere, join(repo, "plans", "drift", "plan.json")],
      ] as const) {
        const { html, model } = draw("drift", cwd, plan);
        expect(html).toContain("<h1>drift</h1>");
        expect(shown(html)).toBeUndefined();
        expect(JSON.parse(model).workspaces[0]).not.toHaveProperty("directory");
      }
    });
  });

  it("writes index.html when the output has no .html extension", () => {
    const result = runCli([fixture("plan-mixed.json"), "-o", "out/dir"]);
    expect(result.status).toBe(0);
    expect(existsSync(join(result.cwd, "out", "dir", "index.html"))).toBe(true);
  });

  it("combines several roots into one report and lists their providers", () => {
    const result = runCli([
      `prod=${fixture("plan-mixed.json")}`,
      `platform=${fixture("plan-multi-provider.json")}`,
      "-o",
      "report.html",
      "--json",
      "model.json",
    ]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("providers: aws, aws.us, cloudflare, datadog");

    const html = readFileSync(join(result.cwd, "report.html"), "utf8");
    expect(html).toContain('data-ws="prod"');
    expect(html).toContain('data-ws="platform"');

    const model = JSON.parse(readFileSync(join(result.cwd, "model.json"), "utf8"));
    expect(model.workspaces).toHaveLength(2);
  });

  it("prints only the path in quiet mode", () => {
    const result = runCli([fixture("plan-mixed.json"), "-o", "r.html", "--quiet"]);
    // macOS resolves /var through a symlink, so compare the real paths.
    expect(result.stdout.trim()).toBe(join(realpathSync(result.cwd), "r.html"));
  });

  it("shows sensitive values in the HTML only with --show-sensitive, and warns on stderr even when quiet", () => {
    const secrets = ["SECRET-create-password", "SECRET-update-new", "SECRET-map-new", "SECRET-list-new", "SECRET-output-new"];
    const run = (extra: string[]) => {
      const cwd = mkdtempSync(join(tmpdir(), "tfdv-cli-"));
      const result = spawnSync(process.execPath, [CLI, fixture("plan-sensitive.json"), "-o", "r.html", "--json", "m.json", "--quiet", ...extra], {
        cwd,
        encoding: "utf8",
      });
      expect(result.status).toBe(0);
      return {
        ...result,
        cwd,
        html: readFileSync(join(cwd, "r.html"), "utf8"),
        model: readFileSync(join(cwd, "m.json"), "utf8"),
      };
    };

    const shown = run(["--show-sensitive"]);
    for (const secret of secrets) {
      expect(shown.html).toContain(secret);
      for (const text of [shown.model, shown.stdout, shown.stderr]) expect(text).not.toContain(secret);
    }
    expect(shown.html).toContain('data-sensitive="unmasked"');
    // stdout stays the path alone, for scripts; the warning goes to stderr.
    expect(shown.stdout.trim()).toBe(join(realpathSync(shown.cwd), "r.html"));
    expect(shown.stderr).toContain("shows the values terraform marked sensitive");
    expect(shown.stderr).toContain("m.json stays masked");

    const masked = run([]);
    for (const secret of secrets) expect(masked.html + masked.model + masked.stderr).not.toContain(secret);
    expect(masked.stderr).toBe("");
    expect(masked.html).not.toContain("data-sensitive");
  });

  it("runs terraform plan itself and reports the result", () => {
    // The real path: macOS keeps temp dirs behind a symlink, and a path through one is not below the working directory.
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "tfdv-run-")));
    const infra = join(dir, "infra");
    mkdirSync(infra);
    const bin = stubTerraform(dir, fixture("plan-mixed.json"));
    const argsLog = join(dir, "args.txt");

    const stdout = execFileSync(
      process.execPath,
      [CLI, "--run", "-C", infra, "--bin", bin, "-o", "report.html", "--", "-var-file=dev.tfvars"],
      {
        cwd: dir,
        encoding: "utf8",
        env: { ...process.env, TFDV_FIXTURE: fixture("plan-mixed.json"), TFDV_ARGS_LOG: argsLog },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    expect(stdout).toContain("1 to destroy");
    expect(existsSync(join(dir, "report.html"))).toBe(true);

    // The plan ran in the requested directory with our extra arguments appended.
    const passed = readFileSync(argsLog, "utf8");
    expect(passed).toContain("-input=false");
    expect(passed).toContain("-var-file=dev.tfvars");

    const html = readFileSync(join(dir, "report.html"), "utf8");
    expect(/<span>dir <code>([^<]*)<\/code>/.exec(html)?.[1]).toBe("infra");
    expect(html.includes("tfdv-run-")).toBe(false);
  });

  it("explains a missing binary instead of crashing", () => {
    const result = runCli(["--run", "--bin", "/nonexistent/terraform"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("is not on your PATH");
  });

  it("adds a Modules tab only with --modules", () => {
    const result = runCli([
      fixture("plan-multi-provider.json"),
      "--modules",
      fixture("modules-multi-provider.json"),
      "--base-modules",
      fixture("modules-multi-provider-base.json"),
      "-o",
      "report.html",
      "--json",
      "model.json",
    ]);
    expect(result.status).toBe(0);
    const html = readFileSync(join(result.cwd, "report.html"), "utf8");
    expect(html).toContain('data-tab="modules"');
    expect(html).toContain("module.dns");
    const model = readFileSync(join(result.cwd, "model.json"), "utf8");
    expect(JSON.parse(model).workspaces[0].modules.rows).toHaveLength(7);
    expect(model).not.toMatch(/"Dir"/);
    const plain = runCli([fixture("plan-multi-provider.json"), "-o", "report.html"]);
    expect(readFileSync(join(plain.cwd, "report.html"), "utf8")).not.toContain('data-tab="modules"');
  });

  it("reads the modules.json a real terraform init wrote with terraform test runs, leaving those entries out", () => {
    // terraform 1.17.2: a root call named `test`, and test files whose run
    // blocks have their own module (`test.tests.01_basic.setup`, …).
    const result = runCli([fixture("plan-terraform-test.json"), "--modules", fixture("modules-terraform-test.json"), "-o", "report.html", "--json", "model.json"]);
    expect(result.status).toBe(0);
    const html = readFileSync(join(result.cwd, "report.html"), "utf8");
    expect(html).toContain("5 <code>modules.json</code> entries with <code>test.…</code> keys left out (written for <code>terraform test</code> runs).");
    expect(html).not.toMatch(/01_basic|my-feature/);
    const modules = JSON.parse(readFileSync(join(result.cwd, "model.json"), "utf8")).workspaces[0].modules;
    expect(modules.rows.map((r: { key: string }) => r.key)).toEqual(["main", "test", "test.init_stuff", "test.main"]);
    expect(modules.testEntries).toBe(5);
  });

  it("explains a modules file it cannot use, before planning anything", () => {
    const missing = runCli([fixture("plan-mixed.json"), "--modules", "nope.json"]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("--modules: file not found: nope.json");
    const invalid = runCli([fixture("plan-mixed.json"), "--modules", fixture("plan-mixed.json")]);
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain("has no `Modules` array");
    const base = runCli(["--run", "--bin", "/nonexistent/terraform", "--modules", fixture("modules-multi-provider.json"), "--base-modules", "gone.json"]);
    expect(base.status).toBe(1);
    expect(base.stderr).toContain("--base-modules: file not found: gone.json");
  });

  it("explains a missing plan file", () => {
    const result = runCli(["nope.json"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Plan file not found");
  });

  it("explains a state file handed over as a plan", () => {
    const result = runCli([fixture("state-not-plan.json")]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("looks like terraform state");
  });
});
