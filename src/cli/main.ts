import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { ModulesFileError, type ModulesInput } from "../core/modules";
import { readManifest } from "../core/modules-file";
import { PlanParseError, parsePlan, type ParseOptions } from "../core/parse";
import { renderHtml } from "../core/render/html";
import { workspaceSentence } from "../core/render/markdown";
import {
  SCHEMA_VERSION,
  addCounts,
  destructiveChanges,
  emptyCounts,
  totalChanges,
  type AggregateReport,
  type WorkspaceReport,
} from "../core/types";
import { slugify, uniqueSlug } from "../core/util";
import { VERSION } from "../version";
import { HELP, UsageError, parseCliArgs, reportDirectory, type CliOptions, type PlanTarget } from "./args";

/** Built at runtime so the source file stays free of control characters. */
const ESC = String.fromCharCode(27);
const colour = (code: string, text: string): string =>
  process.stdout.isTTY ? `${ESC}[${code}m${text}${ESC}[0m` : text;
const bold = (text: string) => colour("1", text);
const dim = (text: string) => colour("2", text);
const red = (text: string) => colour("31", text);
const green = (text: string) => colour("32", text);
const yellow = (text: string) => colour("33", text);

/** Run a command, letting its stderr through so terraform's own errors stay visible. */
function run(bin: string, args: string[], cwd: string): { code: number; stdout: string } {
  const result = spawnSync(bin, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 512 * 1024 * 1024,
    stdio: ["ignore", "pipe", "inherit"],
  });

  if (result.error) {
    const error = result.error as NodeJS.ErrnoException;
    if (error.code === "ENOENT") {
      throw new UsageError(
        `\`${bin}\` is not on your PATH. Install terraform, or pass --bin (for example --bin tofu).`,
      );
    }
    throw error;
  }
  return { code: result.status ?? 1, stdout: result.stdout ?? "" };
}

/** `terraform plan -out=<temp>` in the target directory. */
function createPlan(target: PlanTarget, options: CliOptions): string {
  const file = join(mkdtempSync(join(tmpdir(), "tf-diff-viz-")), "tfplan");
  const args = ["plan", "-input=false", `-out=${file}`, ...options.terraformArgs];

  if (!options.quiet) {
    process.stderr.write(dim(`$ ${options.bin} ${args.join(" ")}  (in ${target.dir})`) + "\n");
  }

  const { code } = run(options.bin, args, target.dir);
  if (code !== 0) {
    throw new UsageError(
      `\`${options.bin} plan\` failed in ${target.dir}. ` +
        "Has the directory been initialised, and are your credentials set?",
    );
  }
  return file;
}

async function loadPlanJson(
  path: string,
  target: PlanTarget,
  options: CliOptions,
): Promise<unknown> {
  const raw = await readFile(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") throw new UsageError(`Plan file not found: ${path}`);
    if (error.code === "EISDIR") {
      throw new UsageError(`${path} is a directory. Point at the plan file itself, or use --run.`);
    }
    throw error;
  });

  // Terraform's binary plan format is a zip, so it starts with "PK".
  const looksBinary = raw.length >= 2 && raw[0] === 0x50 && raw[1] === 0x4b;
  if (!looksBinary) {
    try {
      return JSON.parse(raw.toString("utf8"));
    } catch {
      // Fall through and let terraform diagnose it.
    }
  }

  const { code, stdout } = run(options.bin, ["show", "-json", resolve(path)], target.dir);
  if (code !== 0) {
    throw new UsageError(
      `\`${options.bin} show -json\` failed in ${target.dir}. A saved plan can only be read ` +
        "from the directory it was created in, after `terraform init`.",
    );
  }
  try {
    return JSON.parse(stdout);
  } catch {
    throw new UsageError(`${options.bin} did not produce valid JSON for ${path}.`);
  }
}

function openInBrowser(file: string): void {
  const command =
    process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
  const child = spawn(command, [file], {
    detached: true,
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  child.on("error", () => {
    process.stderr.write(yellow(`Could not open a browser. Open ${file} yourself.`) + "\n");
  });
  child.unref();
}

function summarise(ws: WorkspaceReport): string {
  const tint =
    ws.errored || destructiveChanges(ws.counts) > 0 ? red : ws.hasChanges || totalChanges(ws.counts) > 0 ? yellow : green;
  const providers = (ws.providers ?? []).map((p) => p.label).join(", ");
  const head = `  ${bold(ws.label.padEnd(22))} ${tint(workspaceSentence(ws))}`;
  return providers ? `${head}\n  ${" ".repeat(22)} ${dim(`providers: ${providers}`)}` : head;
}

async function main(argv: string[]): Promise<number> {
  const parsed = parseCliArgs(argv);
  if (parsed === "help") {
    process.stdout.write(HELP);
    return 0;
  }
  if (parsed === "version") {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }

  const options = parsed;
  const workspaces: WorkspaceReport[] = [];
  // With --show-sensitive, the same plans parsed keeping sensitive values,
  // for the HTML report alone; --json and the summary use `workspaces`.
  const shownWorkspaces: WorkspaceReport[] = [];
  const takenSlugs = new Set<string>();
  const generatedAt = new Date();

  // Read before any plan, so a wrong path fails before terraform runs.
  let modules: ModulesInput | undefined;
  if (options.modules !== undefined) {
    const manifest = await readManifest(options.modules, "--modules");
    modules = options.baseModules !== undefined ? { manifest, base: await readManifest(options.baseModules, "--base-modules") } : { manifest };
  }

  for (const target of options.targets) {
    const path = options.run ? createPlan(target, options) : target.path;
    const json = await loadPlanJson(path, target, options);

    const directory = reportDirectory(target.dir);
    const parseOptions: ParseOptions = {
      label: target.label,
      slug: uniqueSlug(slugify(target.label), takenSlugs),
      now: () => generatedAt,
      ...(directory !== undefined ? { directory } : {}),
      includeDataSources: options.includeDataSources,
      includeDrift: options.includeDrift,
      maxResources: options.maxResources,
      maxAttrsPerResource: options.maxAttributes,
      repeatThreshold: options.repeatThreshold,
      ...(modules ? { modules } : {}),
    };
    const report = parsePlan(json, parseOptions);
    workspaces.push(report);
    shownWorkspaces.push(options.showSensitive ? parsePlan(json, { ...parseOptions, showSensitive: true }) : report);
  }

  const aggregate: AggregateReport = {
    schema: SCHEMA_VERSION,
    generatedAt: generatedAt.toISOString(),
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta: {},
  };

  // `-o report.html` writes that file; `-o some/dir` writes some/dir/index.html.
  const out =
    extname(options.out) === ".html"
      ? resolve(options.out)
      : join(resolve(options.out), "index.html");
  await mkdir(join(out, ".."), { recursive: true });
  await writeFile(
    out,
    renderHtml({ ...aggregate, workspaces: shownWorkspaces }, { title: options.title, theme: options.theme, version: `v${VERSION}` }),
    "utf8",
  );

  if (options.json) {
    const jsonPath = resolve(options.json);
    await mkdir(join(jsonPath, ".."), { recursive: true });
    await writeFile(jsonPath, `${JSON.stringify(aggregate, null, 2)}\n`, "utf8");
  }

  if (options.quiet) {
    process.stdout.write(`${out}\n`);
  } else {
    process.stdout.write("\n");
    for (const ws of workspaces) process.stdout.write(`${summarise(ws)}\n`);
    process.stdout.write(`\n  ${dim("report")} ${pathToFileURL(out).href}\n\n`);
  }

  // On stderr, so it never mixes with the path --quiet prints for scripts,
  // and printed with --quiet too: it is about where the file may go.
  if (options.showSensitive) {
    process.stderr.write(
      `${yellow("warning")} ${out} shows the values terraform marked sensitive, secrets among them. ` +
        `Do not commit, upload or share it; keep it where only people allowed to see those secrets can open it.` +
        `${options.json ? ` ${resolve(options.json)} stays masked.` : ""}\n`,
    );
  }

  if (options.open) openInBrowser(out);
  return 0;
}

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    if (error instanceof UsageError) {
      process.stderr.write(`${red("error")} ${error.message}\n\nRun \`tf-diff-viz --help\`.\n`);
    } else if (error instanceof PlanParseError || error instanceof ModulesFileError) {
      process.stderr.write(`${red("error")} ${error.message}\n`);
    } else {
      process.stderr.write(
        `${red("error")} ${error instanceof Error ? error.stack : String(error)}\n`,
      );
    }
    process.exit(1);
  });
