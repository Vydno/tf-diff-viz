import * as core from "../gh/core";
import { run } from "../gh/exec";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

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

  const { code, stdout, stderr } = await run(bin, ["show", "-json", planPath], {
    cwd: options.workingDirectory || process.cwd(),
  });

  if (code !== 0) {
    throw new Error(
      `\`${bin} show -json ${planPath}\` exited with ${code}. ` +
        "The working directory must be initialised with the same backend and providers " +
        `that produced the plan.\n${stderr.trim()}`,
    );
  }

  const text = stdout.toString("utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`terraform produced output that is not valid JSON: ${(error as Error).message}`);
  }
}
