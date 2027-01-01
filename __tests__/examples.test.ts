import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { exampleFiles, variants } from "../scripts/example-variants.mjs";
import { parseYaml } from "../src/discover/yaml";

/**
 * The example workflows against the actions they use. actionlint checks the
 * workflow syntax, but it cannot see the inputs of `Vydno/tf-diff-viz@v1`, and
 * GitHub only warns about an unknown one: a typo in `show-sensitive` or
 * `site-dir` would go unnoticed.
 */

const ROOT = join(__dirname, "..");

type Node = Record<string, unknown>;

/**
 * Read a workflow or action file with the repository's own strict parser, which
 * throws on anything outside its subset. That subset has no block scalars, so
 * each `key: |` or `key: >-` first becomes one quoted line. Line numbers in an
 * error are those of the shortened text.
 */
function readYaml(source: string): Node {
  const out: string[] = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    const block = /^( *(?:- )*)([\w-]+): *[|>][+-]?$/.exec(line);
    if (!block) {
      out.push(line);
      continue;
    }
    const indent = (block[1] as string).length;
    const text: string[] = [];
    while (i + 1 < lines.length && (lines[i + 1] === "" || /^ */.exec(lines[i + 1] as string)![0].length > indent)) {
      text.push((lines[++i] as string).trim());
    }
    out.push(`${block[1]}${block[2]}: ${JSON.stringify(text.join("\n"))}`);
  }
  return node(parseYaml(out.join("\n")), "the file");
}

function node(value: unknown, what: string): Node {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${what} is not a mapping`);
  return value as Node;
}

interface Action {
  inputs: Set<string>;
  required: string[];
  outputs: Set<string>;
}

function readAction(path: string): Action {
  const action = readYaml(readFileSync(join(ROOT, path), "utf8"));
  const inputs = node(action["inputs"], `${path}: inputs`);
  return {
    inputs: new Set(Object.keys(inputs)),
    required: Object.keys(inputs).filter((name) => node(inputs[name], name)["required"] === true),
    outputs: new Set(Object.keys(node(action["outputs"], `${path}: outputs`))),
  };
}

const ACTIONS = new Map<string, Action>([
  ["Vydno/tf-diff-viz@v1", readAction("action.yml")],
  ["Vydno/tf-diff-viz/aggregate@v1", readAction("aggregate/action.yml")],
  ["Vydno/tf-diff-viz/discover@v1", readAction("discover/action.yml")],
]);

/** Every string in a parsed value, keys left out. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(strings);
}

function references(value: unknown, context: "steps" | "needs"): [string, string][] {
  const pattern = new RegExp(`\\b${context}\\.([\\w-]+)\\.outputs\\.([\\w-]+)`, "g");
  return strings(value).flatMap((text) => [...text.matchAll(pattern)].map((m) => [m[1], m[2]] as [string, string]));
}

/** What is wrong with a workflow's use of this repository's actions and of outputs. */
function problems(source: string): { found: string[]; used: number } {
  const found: string[] = [];
  let used = 0;
  const jobs = node(readYaml(source)["jobs"], "jobs");
  for (const [jobName, value] of Object.entries(jobs)) {
    const job = node(value, jobName);
    if (!Array.isArray(job["steps"])) throw new Error(`${jobName}: steps is not a list`);
    const steps = (job["steps"] as unknown[]).map((step) => node(step, `a step of ${jobName}`));
    const byId = new Map<string, Node>();
    for (const step of steps) {
      if (typeof step["id"] === "string") byId.set(step["id"], step);
      const uses = step["uses"];
      if (typeof uses !== "string" || !/tf-diff-viz/i.test(uses)) continue;
      const action = ACTIONS.get(uses);
      if (!action) {
        found.push(`${jobName}: unknown action ${uses}`);
        continue;
      }
      used++;
      const given = step["with"] === undefined ? [] : Object.keys(node(step["with"], `${uses}: with`));
      for (const name of given) if (!action.inputs.has(name)) found.push(`${jobName}: ${uses} has no input ${name}`);
      for (const name of action.required) if (!given.includes(name)) found.push(`${jobName}: ${uses} needs ${name}`);
    }

    for (const [id, output] of references(job, "steps")) {
      const step = byId.get(id);
      const action = ACTIONS.get(String(step?.["uses"]));
      const known = action
        ? action.outputs.has(output)
        : typeof step?.["run"] === "string" && step["run"].includes(`${output}=`) && step["run"].includes("GITHUB_OUTPUT");
      if (!known) found.push(`${jobName}: nothing sets steps.${id}.outputs.${output}`);
    }
    for (const [name, output] of references(job, "needs")) {
      const outputs = jobs[name] === undefined ? undefined : node(jobs[name], name)["outputs"];
      if (outputs === undefined || !(output in node(outputs, `${name}: outputs`))) {
        found.push(`${jobName}: nothing sets needs.${name}.outputs.${output}`);
      }
    }
  }
  return { found, used };
}

const read = (file: string): string => readFileSync(join(ROOT, file), "utf8");

describe("example workflows", () => {
  const files = exampleFiles();
  const all = files.flatMap((file) => [
    [file, read(file)] as const,
    ...variants(read(file), file).map((variant) => [`${file} with ${variant.name}`, variant.source] as const),
  ]);

  it.each(all)("%s uses inputs and outputs that exist", (_, source) => {
    const { found, used } = problems(source);
    expect(found).toEqual([]);
    expect(used).toBeGreaterThan(0);
  });

  it("pass the workspaces discover selected as JSON, so a comma in a name is kept", () => {
    const wired = files.flatMap((file) => (/^ *expected-workspaces: (.*needs\.discover.*)$/m.exec(read(file)) ?? []).slice(1));
    expect(wired).toEqual(Array(2).fill("${{ needs.discover.outputs.selected }}"));
  });

  it("have these optional lines", () => {
    // Written out, so that a marker lost in an edit is noticed.
    const r2 = ["all-options", "history-worker", "show-sensitive"];
    expect(Object.fromEntries(files.map((file) => [file, variants(read(file), file).map((v) => v.name).sort()]))).toEqual({
      "examples/fork-safe.yml": ["terraform-plan-comment"],
      "examples/matrix.yml": [],
      "examples/single-workspace.yml": [],
      "examples/workflows/r2-matrix.yml": r2,
      "examples/workflows/r2-monorepo.yml": r2,
      "examples/workflows/r2-single-workspace.yml": r2,
      "examples/workflows/s3-single-workspace.yml": ["presigned-link"],
    });
  });
});

/** The steps of every job, with the job's name. */
function allSteps(source: string): { job: string; step: Node }[] {
  return Object.entries(node(readYaml(source)["jobs"], "jobs")).flatMap(([job, value]) =>
    (node(value, job)["steps"] as unknown[]).map((step) => ({ job, step: node(step, `a step of ${job}`) })),
  );
}

/** What makes a storage workflow publish more than it should, or to more people. */
function leaks(source: string): string[] {
  const found: string[] = [];
  const events = Object.keys(node(readYaml(source)["on"], "on"));
  // The only event these are written for. pull_request_target would hand the
  // secrets and the OIDC token to a pull request from a fork.
  if (events.join() !== "pull_request") found.push(`runs on ${events.join()}`);
  for (const { job, step } of allSteps(source)) {
    const uses = String(step["uses"] ?? "");
    const given = step["with"] === undefined ? {} : node(step["with"], `${uses}: with`);
    if ("show-sensitive" in given) found.push(`${job}: show-sensitive is set`);
    // Everyone who can read the repository can open an artifact, so only the
    // masked model may be one: not site-dir, out-dir or a path that is either.
    if (/upload.*artifact/i.test(uses) && given["path"] !== "${{ steps.report.outputs.model-file }}") {
      found.push(`${job}: uploads ${String(given["path"])} as an artifact`);
    }
  }
  return found;
}

describe("storage workflows", () => {
  const files = exampleFiles().filter((file) => file.startsWith("examples/workflows/"));

  it("are the four that these checks were written for", () => {
    expect(files.map((file) => file.replace("examples/workflows/", ""))).toEqual([
      "r2-matrix.yml",
      "r2-monorepo.yml",
      "r2-single-workspace.yml",
      "s3-single-workspace.yml",
    ]);
  });

  it.each(files)("%s as shipped keeps secrets and unmasked pages in", (file) => {
    expect(leaks(read(file))).toEqual([]);
  });

  it.each(files)("%s with its optional lines shows secrets only where the option says so", (file) => {
    for (const variant of variants(read(file), file)) {
      const expected = ["show-sensitive", "all-options"].includes(variant.name) ? [expect.stringMatching(/: show-sensitive is set$/)] : [];
      expect(leaks(variant.source), variant.name).toEqual(expected);
    }
  });

  it("r2-monorepo.yml selects the terraform workspace before it plans", () => {
    const steps = allSteps(read("examples/workflows/r2-monorepo.yml"))
      .filter(({ job }) => job === "plan")
      .map(({ step }) => step);
    const at = (command: string): number => steps.findIndex((step) => String(step["run"]).startsWith(command));
    const select = at("terraform workspace select");
    expect(steps[select]).toEqual({
      if: "matrix.workspace",
      run: 'terraform workspace select -- "$WORKSPACE"',
      "working-directory": "${{ matrix.dir }}",
      env: { WORKSPACE: "${{ matrix.workspace }}" },
    });
    expect(select).toBeGreaterThan(at("terraform init"));
    expect(select).toBeLessThan(at("terraform plan"));
  });
});

/**
 * The trusted half has write permissions and handles an artifact that a fork
 * wrote, so what decides where it writes has to come from the event.
 */
describe("fork-safe.yml", () => {
  const FAKE_GH = `#!/bin/sh
printf '%s\\n' "$@" > "$GH_ARGS"
if [ -z "$PULLS" ]; then printf '%s' "$GH_ANSWER"; exit; fi
while [ "$#" -gt 0 ] && [ "$1" != --jq ]; do shift; done
printf '%s' "$PULLS" | jq -r "\${2:?no --jq filter}"
`;
  const untrusted = read("examples/fork-safe.yml");
  const trusted = variants(untrusted, "examples/fork-safe.yml").find(({ name }) => name === "terraform-plan-comment")!.source;
  const steps = allSteps(trusted).map(({ step }) => step);
  const using = (action: string): Node => node(steps.find((step) => String(step["uses"]).startsWith(action))?.["with"], action);
  const lookup = steps.find((step) => step["id"] === "pr");

  // Whole mappings, so that a permission, a trigger or a step that is added
  // fails here like one that is changed.
  it("gives the untrusted half one trigger and read access only", () => {
    const { on, permissions, jobs } = readYaml(untrusted);
    expect(on).toEqual({ pull_request: null });
    expect(permissions).toEqual({ contents: "read" });
    // No `permissions` of the job's own, which would replace those above.
    expect(Object.entries(node(jobs, "jobs")).map(([name, job]) => [name, Object.keys(node(job, name))])).toEqual([["plan", ["runs-on", "steps"]]]);
  });

  it("runs the trusted half after a successful pull request plan, with these permissions", () => {
    const { on, permissions, jobs } = readYaml(trusted);
    expect(on).toEqual({ workflow_run: { workflows: [readYaml(untrusted)["name"]], types: ["completed"] } });
    expect(permissions).toEqual({ contents: "read", actions: "read", "pull-requests": "write", checks: "write" });
    expect(jobs).toEqual({
      comment: {
        if: "github.event.workflow_run.event == 'pull_request' && github.event.workflow_run.conclusion == 'success'",
        "runs-on": "ubuntu-latest",
        steps: expect.any(Array),
      },
    });
  });

  it("has these steps in the trusted half and no other", () => {
    // No checkout, and nothing but the aggregate action after the download: a
    // script there could read the artifact through a glob into $GITHUB_ENV.
    expect(steps).toEqual([
      // What the script and its variables do is tested below.
      { name: "Find the pull request", id: "pr", env: expect.any(Object), run: expect.any(String) },
      {
        uses: "actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333",
        with: {
          name: "tf-diff-viz-report",
          path: "tf-diff-viz-reports",
          "run-id": "${{ github.event.workflow_run.id }}",
          "github-token": "${{ github.token }}",
        },
      },
      {
        uses: "Vydno/tf-diff-viz/aggregate@v1",
        with: {
          "reports-dir": "tf-diff-viz-reports",
          "pr-number": "${{ steps.pr.outputs.number }}",
          "head-sha": "${{ github.event.workflow_run.head_sha }}",
        },
      },
    ]);
    // The parser drops comments, and the version is in one.
    const thirdParty = trusted.split("\n").filter((line) => /\buses:/.test(line) && !line.includes("Vydno/tf-diff-viz"));
    expect(thirdParty).toEqual([expect.stringMatching(/@[0-9a-f]{40} # v\d+\.\d+\.\d+$/)]);
  });

  it("takes the commit from the event and the pull request from the lookup", () => {
    const given = using("Vydno/tf-diff-viz/aggregate@");
    expect(given["head-sha"]).toBe("${{ github.event.workflow_run.head_sha }}");
    expect(given["pr-number"]).toBe("${{ steps.pr.outputs.number }}");
  });

  it("looks the pull request up by values of the event only", () => {
    expect(lookup?.["env"]).toEqual({
      GH_TOKEN: "${{ github.token }}",
      HEAD_OWNER: "${{ github.event.workflow_run.head_repository.owner.login }}",
      HEAD_REPO_ID: "${{ github.event.workflow_run.head_repository.id }}",
      HEAD_BRANCH: "${{ github.event.workflow_run.head_branch }}",
      HEAD_SHA: "${{ github.event.workflow_run.head_sha }}",
    });
  });

  it("has no script that touches the artifact", () => {
    const dir = String(using("actions/download-artifact@")["path"]);
    expect(dir).not.toBe("undefined");
    expect(steps.map((step) => String(step["run"] ?? "")).filter((run) => run.includes(dir))).toEqual([]);
    // Nor does the untrusted half offer it the two values.
    expect(untrusted).not.toMatch(/> *\S*(?:pr-number|head-sha)/);
  });

  it("puts no expression into a script, in either half", () => {
    const scripts = [untrusted, trusted].flatMap((source) => allSteps(source).map(({ step }) => String(step["run"] ?? "")));
    expect(scripts.filter((run) => run.includes("${{"))).toEqual([]);
  });

  /**
   * Run the lookup with a `gh` that does not ask GitHub. It prints `answer`, or
   * with PULLS in `env` runs the script's own --jq filter on that JSON.
   */
  function find(answer: string, env: Record<string, string> = {}): { status: number | null; stdout: string; output: string; args: string } {
    if (typeof lookup?.["run"] !== "string") throw new Error("there is no lookup step");
    const dir = mkdtempSync(join(tmpdir(), "fork-safe-"));
    try {
      writeFileSync(join(dir, "gh"), FAKE_GH, { mode: 0o755 });
      for (const name of ["output", "args"]) writeFileSync(join(dir, name), "");
      const { status, stdout } = spawnSync("bash", ["-e", "-c", lookup["run"]], {
        encoding: "utf8",
        env: {
          PATH: `${dir}${delimiter}${process.env["PATH"]}`,
          GH_ANSWER: answer,
          GH_ARGS: join(dir, "args"),
          GITHUB_OUTPUT: join(dir, "output"),
          GITHUB_REPOSITORY: "acme/infra",
          HEAD_OWNER: "fork",
          HEAD_REPO_ID: "42",
          HEAD_BRANCH: "$(exit 9)`exit 9`",
          HEAD_SHA: "a".repeat(40),
          ...env,
        },
      });
      return { status, stdout, output: readFileSync(join(dir, "output"), "utf8"), args: readFileSync(join(dir, "args"), "utf8") };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it("uses the one pull request that matches", () => {
    const { status, output, args } = find("12\n");
    expect({ status, output }).toEqual({ status: 0, output: "number=12\n" });
    expect(args.split("\n")).toEqual(expect.arrayContaining(["--paginate", "repos/acme/infra/pulls", "state=open", "head=fork:$(exit 9)`exit 9`"]));
    for (const field of ["HEAD_REPO_ID", "HEAD_BRANCH", "HEAD_SHA"]) expect(args).toContain(`== env.${field}`);
  });

  it.each([
    ["no match", "", {}, "No open pull request"],
    ["two matches", "12\n13\n", {}, "More than one"],
    ["a deleted head repository", "12\n", { HEAD_REPO_ID: "" }, "names no head repository"],
    ["a commit with a second line", "12\n", { HEAD_SHA: `${"a".repeat(40)}\nnumber=1` }, "no full commit id"],
  ])("stops on %s", (_, answer, env, message) => {
    const { status, stdout, output } = find(answer, env);
    expect({ status, output }).toEqual({ status: 1, output: "" });
    expect(stdout).toContain(`::error::`);
    expect(stdout).toContain(message);
  });

  describe("the lookup's own filter, run with jq", () => {
    // GitHub's runners have jq. There a missing one fails these tests.
    const skip = !process.env["CI"] && spawnSync("jq", ["--version"]).status !== 0;
    if (skip) console.warn("jq is not installed: the tests of the --jq filter in examples/fork-safe.yml are skipped.");

    const env = { HEAD_REPO_ID: "42", HEAD_BRANCH: "feature", HEAD_SHA: "a".repeat(40) };
    const pull = (number: number, head: Node = {}): Node => ({ number, head: { repo: { id: 42 }, ref: "feature", sha: env.HEAD_SHA, ...head } });
    // Each differs from the event in one value only, so every condition counts.
    const others: [string, Node][] = [
      ["another repository", pull(1, { repo: { id: 43 } })],
      ["another branch", pull(2, { ref: "main" })],
      ["another commit", pull(3, { sha: "b".repeat(40) })],
      ["a deleted repository", pull(4, { repo: null })],
    ];
    const findIn = (pulls: Node[]): ReturnType<typeof find> => find("", { ...env, PULLS: JSON.stringify(pulls) });

    it.skipIf(skip)("picks the match from among the others", () => {
      const { status, output } = findIn([...others.map(([, other]) => other), pull(12)]);
      expect({ status, output }).toEqual({ status: 0, output: "number=12\n" });
    });

    it.skipIf(skip).each(others)("does not take a pull request from %s", (_, other) => {
      const { status, stdout, output } = findIn([other]);
      expect({ status, output }).toEqual({ status: 1, output: "" });
      expect(stdout).toContain("No open pull request");
    });

    it.skipIf(skip)("stops on one branch that is open against two bases", () => {
      const { status, stdout, output } = findIn([pull(12), pull(13)]);
      expect({ status, output }).toEqual({ status: 1, output: "" });
      expect(stdout).toContain("More than one");
    });
  });
});

/**
 * The rest of the templates is checked by `terraform test`, see
 * examples/hosting/tests/. That cannot create the upload token: the permission is
 * looked up in a list, and Terraform mocks every list as empty.
 */
describe("the R2 upload token", () => {
  it.each(["r2-access", "r2-access-history"])("%s may only read and write objects in the reports bucket", (name) => {
    const dir = `examples/hosting/${name}`;
    const tokens = readdirSync(join(ROOT, dir))
      .filter((file) => file.endsWith(".tf"))
      .flatMap((file) => read(`${dir}/${file}`).match(/^resource "cloudflare_(?:account|api)_token".*/gm) ?? []);
    expect(tokens).toEqual(['resource "cloudflare_account_token" "upload" {']);

    const source = read(`${dir}/token.tf`).replace(/^ *#.*\n/gm, "");
    expect(source.match(/group\.name.*/g)).toEqual(['group.name == "Workers R2 Storage Bucket Item Write"']);
    const policies = /^  policies = \[\{\n([\s\S]*?)^  \}\]$/m.exec(source)?.[1];
    expect(policies?.split("\n").map((line) => line.trim().replace(/ +/g, " "))).toEqual([
      'effect = "allow"',
      "permission_groups = [{ id = local.object_write_id }]",
      "resources = jsonencode({",
      '"com.cloudflare.edge.r2.bucket.${var.account_id}_default_${cloudflare_r2_bucket.reports.name}" = "*"',
      "})",
      "",
    ]);
  });
});

describe("the check itself", () => {
  const workflow = (...step: string[]): string =>
    ["jobs:", "  plan:", "    steps:", "      - id: report", "        uses: Vydno/tf-diff-viz@v1", "        with:", "          plan: tfplan", ...step].join("\n");

  it("finds an input and an output that do not exist", () => {
    expect(problems(workflow("          sho-sensitive: true")).found).toEqual(["plan: Vydno/tf-diff-viz@v1 has no input sho-sensitive"]);
    expect(problems(workflow("      - run: echo ${{ steps.report.outputs.sitedir }}")).found).toEqual([
      "plan: nothing sets steps.report.outputs.sitedir",
    ]);
    expect(problems(workflow("      - run: echo ${{ steps.raport.outputs.site-dir }}")).found).toEqual([
      "plan: nothing sets steps.raport.outputs.site-dir",
    ]);
  });

  it("finds a missing input, an unknown action and an unknown job output", () => {
    expect(problems(workflow().replace("plan: tfplan", "label: x")).found).toEqual(["plan: Vydno/tf-diff-viz@v1 needs plan"]);
    expect(problems(workflow().replace("viz@v1", "viz/report@v1")).found).toEqual(["plan: unknown action Vydno/tf-diff-viz/report@v1"]);
    expect(problems(workflow("      - run: echo ${{ needs.discover.outputs.matrix }}")).found).toEqual([
      "plan: nothing sets needs.discover.outputs.matrix",
    ]);
  });
});

describe("variants", () => {
  const make = (...lines: string[]): string[] => variants(lines.join("\n"), "x.yml").map((v) => v.source);

  it("uncomments the marked lines and deletes the key they replace", () => {
    expect(make("with:", "  url: a", "  # OPTION b: uncomment the next line and delete `url` above", "  # url: b")).toEqual([
      "with:\n  # OPTION b: uncomment the next line and delete `url` above\n  url: b\n",
    ]);
    expect(make("# OPTION b: uncomment the next 2 lines", "# c: true", "# d: true", "# e")).toEqual([
      "# OPTION b: uncomment the next 2 lines\nc: true\nd: true\n# e\n",
    ]);
  });

  it.each([
    ["nothing to uncomment", ["# OPTION b: uncomment the next line", "c: true"]],
    ["nothing after the marker", ["# OPTION b: uncomment the next line"]],
    ["fewer lines than it says", ["# OPTION b: uncomment the next 2 lines", "# c: true"]],
    ["no key to delete", ["# OPTION b: uncomment the next line and delete `url` above", "# url: b"]],
    ["a key of another mapping", ["x:", "  url: a", "y:", "  # OPTION b: uncomment the next line and delete `url` above", "  # url: b"]],
    ["a marker with a typo", ["# OPTION b: uncoment the next line", "# c: true"]],
    ["a setting without a marker", ["with:", "  # show-sensitive: true"]],
    ["a live line below FILE", ["# FILE b.yml: uncomment everything below", "# a: 1", "b: 1"]],
  ])("refuses %s", (_, lines) => {
    expect(() => make(...lines)).toThrow(/^x\.yml:\d+: /);
  });
});
