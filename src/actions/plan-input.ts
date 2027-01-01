import * as core from "../gh/core";
import { run } from "../gh/exec";
import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

/**
 * Load a terraform plan.
 *
 * Accepts the JSON produced by `terraform show -json tfplan`, and falls back to
 * invoking terraform itself when handed a binary plan file, so callers do not
 * need a separate conversion step in their workflow.
 */
export async function loadPlan(
  planPath: string,
  options: { workingDirectory?: string; terraformBin?: string } = {},
): Promise<unknown> {
  const raw = await readFile(planPath).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") {
      throw new Error(
        `Plan file not found: ${planPath}. Did the plan step run, and does the path match?`,
      );
    }
    throw error;
  });

  // Terraform's binary plan format starts with a PK zip header.
  const looksBinary = raw.length >= 2 && raw[0] === 0x50 && raw[1] === 0x4b;

  if (!looksBinary) {
    const text = raw.toString("utf8");
    try {
      return JSON.parse(text);
    } catch (error) {
      const hint = text.trimStart().startsWith("Terraform")
        ? " The file looks like human-readable plan output; use `terraform show -json` instead of `terraform show`."
        : "";
      throw new Error(`Could not parse ${planPath} as JSON.${hint} ${(error as Error).message}`);
    }
  }

  core.info(`${basename(planPath)} is a binary plan file, converting with terraform show -json.`);
  return convertWithTerraform(planPath, options);
}

async function convertWithTerraform(
  planPath: string,
  options: { workingDirectory?: string; terraformBin?: string },
): Promise<unknown> {
  const bin = options.terraformBin || "terraform";

  // `planPath` is relative to the step's directory, where the file was read,
  // while terraform runs in the root, so it needs the absolute path.
  const absolutePath = resolve(planPath);

  const { code, stdout, stderr } = await run(bin, ["show", "-json", absolutePath], {
    cwd: options.workingDirectory || process.cwd(),
  });

  if (code !== 0) {
    // Terraform's message names the path it was given; say it as the input did.
    const detail = stderr.replaceAll(absolutePath, () => planPath).trim();
    throw new Error(
      `\`${bin} show -json ${planPath}\` exited with ${code}. ` +
        "The working directory must be initialised with the same backend and providers " +
        `that produced the plan.\n${detail}`,
    );
  }

  const text = stdout.toString("utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`terraform produced output that is not valid JSON: ${(error as Error).message}`);
  }
}
