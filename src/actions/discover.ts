import * as core from "../gh/core";
import { createClient } from "../gh/api";
import { readFile } from "node:fs/promises";

import { isAffected, parseConfig, type WorkspaceDefinition } from "../discover/config";
import { listChangedFiles } from "../discover/changed-files";
import { booleanInput, describeError, stringInput, tokenInput } from "./inputs";
import { pullRequestPayload, resolveRunContext } from "../gh/context";
import { writeJobSummary } from "./summary";

type Mode = "changed" | "all";

function parseMode(value: string): Mode {
  const normalised = value.trim().toLowerCase();
  if (normalised === "" || normalised === "changed") return "changed";
  if (normalised === "all") return "all";
  throw new Error(`Invalid mode "${value}". Expected "changed" or "all".`);
}

/** Flatten a definition into a matrix leg, with free-form keys spread on top. */
function toMatrixEntry(ws: WorkspaceDefinition): Record<string, unknown> {
  return {
    ...ws.extra,
    name: ws.name,
    slug: ws.slug,
    dir: ws.dir,
    ...(ws.workspace ? { workspace: ws.workspace } : {}),
  };
}

async function run(): Promise<void> {
  const configPath = stringInput("config", ".tf-diff-viz.yml");
  const mode = parseMode(stringInput("mode"));

  const source = await readFile(configPath, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") {
      throw new Error(
        `Config file not found: ${configPath}. Create one, or point \`config\` at your file. ` +
          "See the README for the format.",
      );
    }
    throw error;
  });

  const { workspaces } = parseConfig(source);
  core.info(`Loaded ${workspaces.length} workspace definition(s) from ${configPath}.`);

  let selected = workspaces;

  if (mode === "changed") {
    const runContext = resolveRunContext();
    const pull = pullRequestPayload();

    const base = stringInput("base-ref") || pull?.base?.sha || process.env["GITHUB_BASE_REF"] || "";
    const head = stringInput("head-ref") || pull?.head?.sha || runContext.headSha;

    if (!base) {
      core.info("No base ref available (not a pull request); planning every workspace.");
    } else {
      const token = tokenInput();
      const result = await listChangedFiles({
        ...(token ? { octokit: createClient(token) } : {}),
        owner: runContext.owner,
        repo: runContext.repo,
        base,
        head,
        ...(runContext.prNumber ? { prNumber: runContext.prNumber } : {}),
      });

      if (result.degraded) {
        core.info("Could not determine the change set; planning every workspace.");
      } else {
        core.info(`${result.files.length} file(s) changed between ${base} and ${head}.`);
        core.debug(result.files.join("\n"));
        selected = workspaces.filter((ws) => isAffected(ws, result.files));
      }
    }
  }

  const names = selected.map((ws) => ws.name);
  core.info(
    selected.length === 0
      ? "No workspace is affected by this change."
      : `Planning: ${names.join(", ")}`,
  );

  const include = selected.map(toMatrixEntry);

  core.setOutput("matrix", JSON.stringify({ include }));
  core.setOutput("include", JSON.stringify(include));
  core.setOutput("workspaces", JSON.stringify(names));
  core.setOutput("count", selected.length);
  core.setOutput("has-changes", selected.length > 0);
  core.setOutput("all-workspaces", JSON.stringify(workspaces.map((ws) => ws.name)));

  if (booleanInput("summary", true)) {
    const rows = workspaces.map((ws) => {
      const planned = names.includes(ws.name);
      return `| ${planned ? "✅" : "⏭️"} | ${ws.name} | \`${ws.dir}\` |`;
    });
    await writeJobSummary(
      [
        "### Workspaces selected for planning",
        "",
        "| | Workspace | Directory |",
        "|:--:|---|---|",
        ...rows,
      ].join("\n"),
    );
  }
}

run().catch((error: unknown) => {
  core.setFailed(describeError(error));
});
