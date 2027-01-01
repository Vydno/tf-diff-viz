import { parseRepeatThreshold } from "../core/repeated";
import { parseSkin, type Skin } from "../core/render/skins";
import { parseArgs } from "node:util";
import nodePath, { basename, dirname, resolve } from "node:path";

export interface PlanTarget {
  /** Display name for this workspace. */
  label: string;
  /** Path to the binary plan or its JSON. */
  path: string;
  /** Directory terraform is invoked in when the plan needs converting. */
  dir: string;
}

export interface CliOptions {
  targets: PlanTarget[];
  out: string;
  json?: string;
  run: boolean;
  bin: string;
  open: boolean;
  includeDataSources: boolean;
  includeDrift: boolean;
  maxResources: number;
  maxAttributes: number;
  /** Resources a change has to repeat on to be listed once; 0 is off. */
  repeatThreshold: number;
  title: string;
  theme: Skin;
  quiet: boolean;
  /** Draw the values terraform marked sensitive in the HTML report; the JSON model stays masked. */
  showSensitive: boolean;
  /** Extra arguments forwarded to `terraform plan` after `--`. */
  terraformArgs: string[];
  /** A `.terraform/modules/modules.json` for the one plan: adds the Modules tab. */
  modules?: string;
  /** The same file from a base-branch run, to compare with `modules`. */
  baseModules?: string;
}

export class UsageError extends Error {}

export const HELP = `tf-diff-viz — visual terraform plan diffs, locally

Usage
  tf-diff-viz [options] [<label>=]<plan>...
  tf-diff-viz --run [options] [-- <terraform plan args>]

Arguments
  <plan>   A saved plan (\`terraform plan -out=tfplan\`) or the JSON from
           \`terraform show -json\`. Prefix with \`label=\` to name the workspace;
           otherwise the containing directory is used. Repeat for several roots.

Options
  -o, --out <path>       Output HTML file, or a directory to write index.html into.
                         Default: tf-diff-viz-report/index.html
      --json <path>      Also write the normalised model as JSON.
      --run              Run \`terraform plan -out=<temp>\` first, in each target
                         directory (default: the current directory).
  -C, --chdir <dir>      Directory to plan in with --run. Repeat for several roots.
      --bin <name>       Terraform binary. Use \`tofu\` for OpenTofu. Default: terraform
      --open             Open the report in the default browser when it is written.
      --data-sources     Kept for compatibility: data source reads always get
                         their own tab in the HTML report.
      --no-drift         Exclude changes made outside terraform.
      --max-resources <n>   Default: 2000
      --max-attributes <n>  Default: 500
      --repeat-threshold <n>
                         List an attribute change made identically to at least
                         this many resources once, and fold it out of their
                         cards. 0 turns it off. Default: 5
      --modules <path>   The .terraform/modules/modules.json that \`terraform init\`
                         wrote for the plan's root: adds a Modules tab. One plan
                         only. Without it there is no Modules tab.
      --base-modules <path>
                         The same file from a run on the base branch: the
                         Modules tab then compares versions with it. Needs
                         --modules.
      --title <text>     Report heading. Default: Terraform plan
      --theme <name>     github, terraform or aws. Default: github
      --show-sensitive   Show the values terraform marked sensitive in the HTML
                         report, secrets among them. --json stays masked.
                         Keep the HTML where only people allowed to see
                         those secrets can open it.
  -q, --quiet            Only print the output path (and, with
                         --show-sensitive, a warning on stderr).
  -h, --help             Show this help.
  -V, --version          Show the version.

Examples
  # Plan the current directory and open the result
  tf-diff-viz --run --open

  # Render a plan you already have
  tf-diff-viz tfplan --open

  # Several roots in one report
  tf-diff-viz prod=envs/prod/tfplan dev=envs/dev/tfplan -o plan.html

  # Pass arguments through to terraform
  tf-diff-viz --run -C infra --open -- -var-file=dev.tfvars

  # Add the Modules tab, compared with a modules.json kept from the base branch
  tf-diff-viz tfplan --modules .terraform/modules/modules.json --base-modules base.json
`;

/**
 * The directory as the report may name it: relative to the one the CLI runs
 * in, with `/` on every system. Undefined for that directory itself and for one
 * outside it, because the way there could only be told by a path of this
 * machine, and the report is made to be passed on.
 */
export function reportDirectory(dir: string, cwd: string = process.cwd(), path: typeof nodePath = nodePath): string | undefined {
  const inside = path.relative(cwd, dir);
  // On Windows the way to another drive is an absolute path.
  if (inside === "" || path.isAbsolute(inside)) return undefined;
  const steps = inside.split(path.sep);
  return steps[0] === ".." ? undefined : steps.join("/");
}

/** `prod=envs/prod/tfplan` -> label `prod`; a bare path is named after its directory. */
function toTarget(argument: string): PlanTarget {
  const separator = argument.indexOf("=");
  // A Windows drive letter is not a label separator.
  const hasLabel = separator > 1;
  const label = hasLabel ? argument.slice(0, separator) : "";
  const path = hasLabel ? argument.slice(separator + 1) : argument;

  if (path === "") throw new UsageError(`Missing a plan path in "${argument}".`);

  const dir = dirname(resolve(path));
  return { label: label || basename(dir) || "plan", path, dir };
}

function positiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new UsageError(`--${name} must be a positive integer, got "${raw}".`);
  }
  return value;
}

function repeatThreshold(raw: string | undefined): number {
  if (raw !== undefined && raw.trim() === "") throw new UsageError("--repeat-threshold needs a value.");
  try {
    return parseRepeatThreshold(raw, "--repeat-threshold");
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
}

export function parseCliArgs(argv: readonly string[]): CliOptions | "help" | "version" {
  // Everything after a bare `--` belongs to terraform, not to us.
  const separator = argv.indexOf("--");
  const own = separator === -1 ? [...argv] : argv.slice(0, separator);
  const terraformArgs = separator === -1 ? [] : [...argv.slice(separator + 1)];

  let parsed;
  try {
    parsed = parseArgs({
      args: own,
      allowPositionals: true,
      options: {
        out: { type: "string", short: "o" },
        json: { type: "string" },
        run: { type: "boolean", default: false },
        chdir: { type: "string", short: "C", multiple: true },
        bin: { type: "string" },
        open: { type: "boolean", default: false },
        "data-sources": { type: "boolean", default: false },
        "no-drift": { type: "boolean", default: false },
        "max-resources": { type: "string" },
        "max-attributes": { type: "string" },
        "repeat-threshold": { type: "string" },
        modules: { type: "string" },
        "base-modules": { type: "string" },
        title: { type: "string" },
        theme: { type: "string" },
        "show-sensitive": { type: "boolean", default: false },
        quiet: { type: "boolean", short: "q", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "V", default: false },
      },
    });
  } catch (error) {
    throw new UsageError((error as Error).message);
  }

  const values = parsed.values;
  if (values.help) return "help";
  if (values.version) return "version";

  const run = values.run === true;
  const dirs = (values.chdir as string[] | undefined) ?? [];

  if (!run && dirs.length > 0) {
    throw new UsageError("--chdir only applies with --run. Pass a plan path instead.");
  }
  if (run && parsed.positionals.length > 0) {
    throw new UsageError("--run generates the plans itself, so it takes no plan arguments.");
  }
  if (!run && parsed.positionals.length === 0) {
    throw new UsageError("No plan given. Pass a plan file, or use --run to create one.");
  }
  if (!run && terraformArgs.length > 0) {
    throw new UsageError("Arguments after `--` are forwarded to terraform, which needs --run.");
  }

  const targets: PlanTarget[] = run
    ? (dirs.length > 0 ? dirs : ["."]).map((dir) => {
        const absolute = resolve(dir);
        return { label: basename(absolute) || "plan", path: "", dir: absolute };
      })
    : parsed.positionals.map(toTarget);

  const seen = new Set<string>();
  for (const target of targets) {
    if (seen.has(target.label)) {
      throw new UsageError(
        `Duplicate workspace label "${target.label}". Give one an explicit \`label=path\` prefix.`,
      );
    }
    seen.add(target.label);
  }

  const options: CliOptions = {
    targets,
    out: (values.out as string | undefined) ?? "tf-diff-viz-report",
    run,
    bin: (values.bin as string | undefined) ?? "terraform",
    open: values.open === true,
    includeDataSources: values["data-sources"] === true,
    includeDrift: values["no-drift"] !== true,
    maxResources: positiveInt(values["max-resources"] as string | undefined, 2000, "max-resources"),
    maxAttributes: positiveInt(values["max-attributes"] as string | undefined, 500, "max-attributes"),
    repeatThreshold: repeatThreshold(values["repeat-threshold"] as string | undefined),
    title: (values.title as string | undefined) ?? "Terraform plan",
    theme: parseSkin(values.theme as string | undefined),
    quiet: values.quiet === true,
    showSensitive: values["show-sensitive"] === true,
    terraformArgs,
  };
  const json = values.json as string | undefined;
  if (json) options.json = json;

  const modules = values.modules as string | undefined;
  const baseModules = values["base-modules"] as string | undefined;
  if (modules === "") throw new UsageError("--modules needs a path.");
  if (baseModules === "") throw new UsageError("--base-modules needs a path.");
  if (baseModules !== undefined && modules === undefined) {
    throw new UsageError("--base-modules is compared with --modules, so it needs --modules too.");
  }
  if (modules !== undefined && targets.length > 1) {
    throw new UsageError("--modules belongs to one plan's root, so it takes exactly one plan.");
  }
  if (modules !== undefined) options.modules = modules;
  if (baseModules !== undefined) options.baseModules = baseModules;

  return options;
}
