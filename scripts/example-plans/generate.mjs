/**
 * Regenerate the plans under `examples/plans/` from the configurations kept
 * next to them. No cloud account and no credentials: see
 * `examples/plans/README.md` for how the prior state and the drift are made.
 *
 *   node scripts/example-plans/generate.mjs              # every plan
 *   node scripts/example-plans/generate.mjs drift large  # only these
 *   node scripts/example-plans/generate.mjs --check      # write nothing, fail on a difference
 *
 * Needs git, Node 20 or later, the terraform version below (`TERRAFORM` names
 * the binary when `terraform` on the PATH is another one) and, for
 * `terraform init`, the public provider registry. Provider versions come from
 * each configuration's `.terraform.lock.hcl`.
 */
import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { promisify } from "node:util";
import { startMock, worldOf } from "./mock.mjs";
import { stateFromPlan } from "./state.mjs";

const TERRAFORM_VERSION = "1.17.2";
/** Written over the plan's `timestamp`, the time of the run. */
const TIMESTAMP = "2026-01-15T09:00:00Z";
/** A longer plan is written as `plan.json.gz`. */
const PACK_ABOVE = 1_000_000;
/** Plans on the way to a settled state; references resolve in two or three. */
const MAX_ROUNDS = 8;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PLANS = join(ROOT, "examples", "plans");
const TERRAFORM = process.env.TERRAFORM ?? "terraform";
const run = promisify(execFile);

const args = process.argv.slice(2);
const check = args.includes("--check");
const all = readdirSync(PLANS, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(PLANS, d.name, "config"))).map((d) => d.name);
const names = args.filter((a) => a !== "--check");
for (const name of names) if (!all.includes(name)) throw new Error(`No example plan "${name}". There are: ${all.join(", ")}.`);

const work = realpathSync(mkdtempSync(join(tmpdir(), "tf-diff-viz-plans-")));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));

/** Kept between runs, and ignored by git: the providers are most of a gigabyte. */
const cache = join(ROOT, ".preview", "terraform-plugins");
mkdirSync(cache, { recursive: true });

/* ---------- module sources ---------- */

/**
 * Commit each directory of `module-sources/` to a git repository of its own,
 * so terraform downloads it as it would any module. Returns the registry's
 * list and the rewrites from `https://git.example.com/…` to those copies.
 */
async function publishModules(plan) {
  const registry = {};
  const rewrites = [];
  const sources = join(PLANS, plan, "module-sources");
  if (!existsSync(sources)) return { registry, rewrites };
  for (const kind of ["registry", "git"]) {
    for (const path of readdirSync(join(sources, kind), { recursive: true, withFileTypes: true })) {
      // One directory per version: `registry/platform/network/aws/2.3.1`, `git/platform/tf-edge/v1.5.0`.
      if (!path.isDirectory() || !/^v?\d+\.\d+\.\d+$/.test(path.name)) continue;
      const module = path.parentPath.slice(join(sources, kind).length + 1);
      const version = path.name;
      const repo = join(work, "git", plan, kind, module);
      const git = (...argv) => run("git", ["-C", repo, "-c", "user.name=example", "-c", "user.email=example@example.com", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...argv], { env: baseEnv });
      if (!existsSync(repo)) {
        mkdirSync(repo, { recursive: true });
        await git("init", "--quiet");
      }
      for (const file of readdirSync(repo)) if (file !== ".git") rmSync(join(repo, file), { recursive: true });
      cpSync(join(path.parentPath, version), repo, { recursive: true });
      await git("add", "--all");
      await git("commit", "--quiet", "--allow-empty", "-m", version);
      await git("tag", version);
      if (kind === "registry") (registry[module] ??= {})[version] = `git::file://${repo}?ref=${version}`;
      else rewrites.push([`file://${repo}`, `https://git.example.com/${module}.git`]);
    }
  }
  return { registry, rewrites };
}

/* ---------- terraform ---------- */

/**
 * Everything the tools may see, built from nothing rather than from this
 * shell: no credentials, profile or `TF_VAR_*` of whoever runs this reaches
 * terraform, and `HOME` is an empty directory.
 */
const home = join(work, "home");
mkdirSync(home);
const baseEnv = {
  PATH: process.env.PATH,
  HOME: home,
  TMPDIR: work,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
  CHECKPOINT_DISABLE: "1",
  TF_IN_AUTOMATION: "1",
  TF_CLI_CONFIG_FILE: join(work, "terraform.rc"),
};

function environment(mock, rewrites) {
  const env = {
    ...baseEnv,
    // Fake by construction, and only ever sent to the server above.
    AWS_ACCESS_KEY_ID: "not-a-real-key",
    AWS_SECRET_ACCESS_KEY: "not-a-real-secret",
    AWS_CONFIG_FILE: "/dev/null",
    AWS_SHARED_CREDENTIALS_FILE: "/dev/null",
    AWS_EC2_METADATA_DISABLED: "true",
    AWS_ENDPOINT_URL: mock.url,
    CLOUDFLARE_API_TOKEN: "not-a-real-token-not-a-real-token-000000",
    CLOUDFLARE_BASE_URL: mock.url,
    DD_API_KEY: "not-a-real-key",
    DD_APP_KEY: "not-a-real-key",
    DD_HOST: mock.url,
    GIT_CONFIG_COUNT: String(rewrites.length),
  };
  rewrites.forEach(([to, from], i) => {
    env[`GIT_CONFIG_KEY_${i}`] = `url.${to}.insteadOf`;
    env[`GIT_CONFIG_VALUE_${i}`] = from;
  });
  return env;
}

async function terraform(dir, env, ...argv) {
  try {
    return (await run(TERRAFORM, argv, { cwd: dir, env, maxBuffer: 1 << 30 })).stdout;
  } catch (error) {
    throw new Error(`terraform ${argv.join(" ")} failed in ${dir}:\n${error.stderr || error.message}`);
  }
}

/** Plan a directory on the state in it, and return `terraform show -json` as printed. */
async function plan(dir, env, mock, refresh) {
  // The proxy only for the plan: `init` needs the provider registry.
  const offline = { ...env, HTTPS_PROXY: mock.url, HTTP_PROXY: mock.url };
  mock.refused.length = 0;
  try {
    await terraform(dir, offline, "plan", "-input=false", "-lock=false", `-refresh=${refresh}`, "-out=example.tfplan");
  } finally {
    if (mock.refused.length > 0) console.error(`calls without an answer:\n  ${[...new Set(mock.refused)].join("\n  ")}`);
  }
  if (mock.refused.length > 0) throw new Error("terraform made calls the example's server does not answer.");
  return terraform(dir, offline, "show", "-json", "example.tfplan");
}

/** The attributes that differ in one change, for an error message: what `computed` in state.mjs has to answer. */
function differing({ before, after, after_unknown: unknown, replace_paths: replace }) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {}), ...Object.keys(unknown ?? {})]);
  const forces = new Set((replace ?? []).map(([name]) => name));
  return [...keys].filter((k) => JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])).map((k) => (forces.has(k) ? `${k} (forces replacement)` : k)).join(", ");
}

/** What a plan changes, drifts and outputs, by address: empty when terraform says "No changes". */
function changes(json) {
  return [
    ...(json.resource_changes ?? []).filter((rc) => rc.mode === "managed" && rc.change.actions[0] !== "no-op").map((rc) => `${rc.change.actions.join("/")} ${rc.address} (${differing(rc.change)})`),
    ...(json.resource_drift ?? []).map((rc) => `drift ${rc.address} (${differing(rc.change)})`),
    ...Object.entries(json.output_changes ?? {}).filter(([, o]) => o.actions[0] !== "no-op").map(([name]) => `output ${name}`),
  ];
}

/**
 * Plan and fill in until the configuration in `dir` has nothing left to change
 * on its state; with `refresh`, nor the refresh anything to find.
 */
async function settle(dir, env, mock, refresh) {
  const schemas = JSON.parse(await terraform(dir, env, "providers", "schema", "-json")).provider_schemas;
  let left = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const json = JSON.parse(await plan(dir, env, mock, refresh));
    left = changes(json);
    if (left.length === 0) return;
    writeFileSync(join(dir, "terraform.tfstate"), JSON.stringify(stateFromPlan(json, schemas)));
  }
  throw new Error(`The state of ${dir} does not settle; still changing:\n  ${left.join("\n  ")}`);
}

/* ---------- one example ---------- */

/** A value as terraform prints it: Go's encoder escapes these characters, JavaScript's does not. */
const goJson = (value) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/** Replace a piece of the printed plan, or fail rather than leave it as it is when it is not there. */
function swap(text, from, to) {
  const parts = text.split(from);
  if (parts.length < 2) throw new Error(`Not in the plan as terraform printed it: ${from.slice(0, 80)}`);
  return parts.join(to);
}

/**
 * The plan as terraform printed it, but for what differs between runs of the
 * same plan: its timestamp, and the order of two lists that terraform prints
 * in any order and that mean the same in every one, `relevant_attributes` and
 * the `child_modules` of a module that is itself nested. The rest is not
 * parsed and written again, so its bytes stay terraform's.
 */
function steady(printed) {
  const json = JSON.parse(printed);
  let text = swap(printed.trimEnd(), `"timestamp":${goJson(json.timestamp)}`, `"timestamp":"${TIMESTAMP}"`);

  const sort = (name, list, key) => {
    const from = `"${name}":${goJson(list)}`;
    list.sort((a, b) => (key(a) < key(b) ? -1 : 1));
    const to = `"${name}":${goJson(list)}`;
    if (from !== to) text = swap(text, from, to);
  };
  if (json.relevant_attributes) sort("relevant_attributes", json.relevant_attributes, goJson);
  // Innermost first, so that a list is looked for with what is inside it already sorted.
  const sortModules = (module) => {
    for (const child of module?.child_modules ?? []) sortModules(child);
    if (module?.child_modules) sort("child_modules", module.child_modules, (child) => child.address);
  };
  sortModules(json.planned_values?.root_module);
  sortModules(json.prior_state?.values?.root_module);
  return `${text}\n`;
}

/** The state this script wrote for a base configuration. */
const readState = (dir) => JSON.parse(readFileSync(join(dir, "terraform.tfstate"), "utf8"));

async function generate(name) {
  const source = join(PLANS, name);
  const { registry, rewrites } = await publishModules(name);
  const mock = await startMock(registry);
  try {
    writeFileSync(baseEnv.TF_CLI_CONFIG_FILE, [
      `plugin_cache_dir = ${JSON.stringify(cache)}`,
      `host "registry.example.com" { services = { "modules.v1" = "${mock.url}/v1/modules/" } }`,
    ].join("\n"));
    const env = environment(mock, rewrites);

    // `base/` holds the files that differ on the base branch, over a copy of the rest.
    const base = join(work, name, "base");
    const head = join(work, name, "head");
    cpSync(join(source, "config"), head, { recursive: true });
    cpSync(join(source, "config"), base, { recursive: true });
    if (existsSync(join(source, "base"))) cpSync(join(source, "base"), base, { recursive: true });

    await terraform(head, env, "init", "-input=false");
    cpSync(join(head, ".terraform.lock.hcl"), join(base, ".terraform.lock.hcl"));
    await terraform(base, env, "init", "-input=false");
    await settle(base, env, mock, false);
    // Only the drift example refreshes. First from an account that holds just
    // what the state says, until that finds no drift: the state then has what
    // the provider reads back. Then from the account edited by `cloud.json`.
    const cloud = join(source, "cloud.json");
    const refresh = existsSync(cloud);
    if (refresh) {
      mock.world = worldOf(readState(base), {});
      await settle(base, env, mock, true);
      mock.world = worldOf(readState(base), JSON.parse(readFileSync(cloud, "utf8")));
    }
    cpSync(join(base, "terraform.tfstate"), join(head, "terraform.tfstate"));

    const printed = await plan(head, env, mock, refresh);
    const json = JSON.parse(printed);
    const text = steady(printed);
    if (text.includes(work)) throw new Error(`${name}: the plan holds a path of this machine.`);

    // The large plan is several megabytes as text and under 3% of that packed.
    if (text.length > PACK_ABOVE) write(join(source, "plan.json.gz"), text);
    else write(join(source, "plan.json"), text);
    // Only a missing lock: `init` never moves a locked version, but it adds its
    // own platform's hash, which would differ from one machine to another.
    const lock = join(source, "config", ".terraform.lock.hcl");
    if (!existsSync(lock)) write(lock, readFileSync(join(head, ".terraform.lock.hcl"), "utf8"));
    if (existsSync(join(source, "module-sources"))) {
      for (const [dir, file] of [[head, "modules.json"], [base, "base-modules.json"]]) {
        write(join(source, file), readFileSync(join(dir, ".terraform", "modules", "modules.json"), "utf8").trimEnd() + "\n");
      }
    }

    const tally = {};
    for (const rc of json.resource_changes ?? []) {
      const action = rc.mode === "data" ? "data" : rc.change.actions.length > 1 ? "replace" : rc.change.actions[0];
      tally[action] = (tally[action] ?? 0) + 1;
    }
    console.log(`${name}: ${Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(", ")}; ${json.resource_drift?.length ?? 0} drifted; ${text.length} bytes`);
  } finally {
    mock.close();
  }
}

let stale = 0;
/** Write a generated file, or with --check say whether it is what the repository has. */
function write(path, text) {
  const packed = path.endsWith(".gz");
  const old = !existsSync(path) ? undefined : packed ? gunzipSync(readFileSync(path)).toString("utf8") : readFileSync(path, "utf8");
  // Compared unpacked: two zlib versions may pack the same text differently.
  if (old === text) return;
  if (check) {
    stale += 1;
    console.error(`differs: ${path.slice(ROOT.length + 1)}`);
  } else writeFileSync(path, packed ? gzipSync(text, { level: 9 }) : text);
}

const { terraform_version: version } = JSON.parse(await (async () => {
  writeFileSync(baseEnv.TF_CLI_CONFIG_FILE, "");
  return terraform(work, baseEnv, "version", "-json");
})());
if (version !== TERRAFORM_VERSION) {
  throw new Error(`The plans are made with terraform ${TERRAFORM_VERSION}, and ${TERRAFORM} is ${version}. Set TERRAFORM to that version's binary.`);
}
for (const name of names.length > 0 ? names : all) await generate(name);
if (stale > 0) process.exitCode = 1;
