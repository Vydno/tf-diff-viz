import * as core from "../gh/core";
import { createClient } from "../gh/api";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

import type { ModulesInput } from "../core/modules";
import { readManifest } from "../core/modules-file";
import { parsePlan } from "../core/parse";
import { parseRepeatThreshold } from "../core/repeated";
import { decide, parseFailOn } from "../core/policy";
import { renderHtml } from "../core/render/html";
import { parseSkin } from "../core/render/skins";
import {
  changeSentence,
  renderCheckOutput,
  renderJobSummary,
} from "../core/render/markdown";
import {
  addCounts,
  destructiveChanges,
  emptyCounts,
  totalChanges,
  type AggregateReport,
  type WorkspaceReport,
} from "../core/types";
import { slugify } from "../core/util";
import { upsertCheckRun } from "../gh/checks";
import { resolveRunContext } from "../gh/context";
import { booleanInput, describeError, numberInput, stringInput, tokenInput } from "./inputs";
import { loadPlan } from "./plan-input";
import { writeJobSummary } from "./summary";

const MODEL_FILENAME = "tf-diff-viz.json";
const REPORT_FILENAME = "index.html";

/**
 * Empty for the default, 0 to turn detection off, otherwise a whole number
 * from 2. Here rather than in inputs.ts, which the discover action bundles too.
 */
function repeatThresholdInput(name = "repeat-threshold"): number {
  return parseRepeatThreshold(core.getInput(name), `Input "${name}"`);
}

/** Publish the counters other workflow steps are likely to branch on. */
function exportOutputs(report: WorkspaceReport, outDir: string): void {
  const { counts } = report;
  core.setOutput("slug", report.slug);
  core.setOutput("label", report.label);
  core.setOutput("out-dir", outDir);
  core.setOutput("report-file", join(outDir, REPORT_FILENAME));
  core.setOutput("model-file", join(outDir, MODEL_FILENAME));
  core.setOutput("create", counts.create);
  core.setOutput("update", counts.update);
  core.setOutput("delete", counts.delete);
  core.setOutput("replace", counts.replace);
  core.setOutput("read", counts.read);
  core.setOutput("total", totalChanges(counts));
  core.setOutput("destructive", destructiveChanges(counts));
  core.setOutput("has-changes", totalChanges(counts) > 0);
  core.setOutput("errored", report.errored);
  core.setOutput("summary", changeSentence(counts));
}

/**
 * `modules-json`, and `base-modules-json` to compare it with: read only when
 * given, relative to the working directory of the step like `plan`. A file
 * given that cannot be read or is not a modules.json fails the step.
 */
async function modulesInput(): Promise<ModulesInput | undefined> {
  const path = stringInput("modules-json");
  const basePath = stringInput("base-modules-json");
  if (path === "") {
    if (basePath !== "") {
      throw new Error('Input "base-modules-json" is compared with "modules-json", so it needs "modules-json" too.');
    }
    return undefined;
  }
  const manifest = await readManifest(path, 'Input "modules-json"');
  if (basePath === "") return { manifest };
  return { manifest, base: await readManifest(basePath, 'Input "base-modules-json"') };
}

async function run(): Promise<void> {
  const planPath = core.getInput("plan", { required: true });
  const workingDirectory = stringInput("working-directory");
  const outDir = resolve(stringInput("out-dir", "tf-diff-viz-report"));
  const failOn = parseFailOn(stringInput("fail-on"));

  const runContext = resolveRunContext({
    prNumber: numberInput("pr-number", 0) || undefined,
    headSha: stringInput("head-sha") || undefined,
  });

  const label =
    stringInput("label") ||
    stringInput("workspace") ||
    workingDirectory ||
    basename(process.cwd());

  // Read before the plan, so a wrong path fails before terraform runs.
  const modules = await modulesInput();

  core.info(`Reading plan ${planPath} for "${label}".`);
  const plan = await loadPlan(planPath, {
    workingDirectory: workingDirectory || undefined,
    terraformBin: stringInput("terraform-bin") || undefined,
  });

  const report = parsePlan(plan, {
    label,
    slug: stringInput("slug") || slugify(label),
    directory: workingDirectory || undefined,
    workspace: stringInput("workspace") || undefined,
    includeDataSources: booleanInput("include-data-sources", false),
    includeDrift: booleanInput("include-drift", true),
    maxAttrsPerResource: numberInput("max-attributes", 500),
    maxResources: numberInput("max-resources", 2000),
    repeatThreshold: repeatThresholdInput(),
    ...(modules ? { modules } : {}),
    meta: {
      repo: runContext.slug,
      sha: runContext.headSha,
      ...(runContext.ref ? { ref: runContext.ref } : {}),
      ...(runContext.prNumber ? { prNumber: runContext.prNumber } : {}),
      ...(runContext.runId ? { runId: runContext.runId } : {}),
      ...(runContext.runUrl ? { runUrl: runContext.runUrl } : {}),
      ...(runContext.actor ? { actor: runContext.actor } : {}),
    },
  });

  const reportUrl = stringInput("report-url");
  if (reportUrl) report.reportUrl = reportUrl;

  core.info(`${report.label}: ${changeSentence(report.counts)}.`);

  const aggregate: AggregateReport = {
    schema: report.schema,
    generatedAt: report.generatedAt,
    workspaces: [report],
    counts: addCounts(emptyCounts(), report.counts),
    meta: report.meta,
  };

  const title = stringInput("title", "Terraform plan");
  const theme = parseSkin(stringInput("theme"));

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, MODEL_FILENAME), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(
    join(outDir, REPORT_FILENAME),
    renderHtml(aggregate, { title: `${title} — ${report.label}`, theme }),
    "utf8",
  );
  core.info(`Wrote ${join(outDir, REPORT_FILENAME)}`);

  if (booleanInput("job-summary", true)) {
    await writeJobSummary(
      renderJobSummary(aggregate, {
        title,
        ...(runContext.runUrl ? { runUrl: runContext.runUrl } : {}),
      }),
    );
  }

  const decision = decide(report.counts, report.errored, failOn);

  if (booleanInput("check", true)) {
    const token = tokenInput();
    if (!token) {
      core.warning("`check` is enabled but no `github-token` was provided; skipping the check run.");
    } else {
      const checkName = stringInput("check-name") || `terraform plan (${report.label})`;
      const output = renderCheckOutput(report);
      const result = await upsertCheckRun({
        octokit: createClient(token),
        owner: runContext.owner,
        repo: runContext.repo,
        headSha: runContext.headSha,
        name: checkName,
        conclusion: decision.conclusion,
        title: output.title,
        summary: output.summary,
        text: output.text,
        detailsUrl: report.reportUrl || runContext.runUrl || "",
      });
      if (result.url) {
        core.info(`Check run ${result.action}: ${result.url}`);
        core.setOutput("check-url", result.url);
      }
    }
  }

  exportOutputs(report, outDir);

  if (decision.conclusion === "failure" && booleanInput("fail-step", true)) {
    core.setFailed(decision.reason);
  } else if (decision.conclusion === "failure") {
    core.warning(decision.reason);
  }
}

run().catch((error: unknown) => {
  core.setFailed(describeError(error));
});
