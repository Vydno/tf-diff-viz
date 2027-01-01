import * as core from "../gh/core";
import { createClient } from "../gh/api";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

import type { ModulesInput } from "../core/modules";
import { readManifest } from "../core/modules-file";
import { parsePlan, type ParseOptions } from "../core/parse";
import { parseRepeatThreshold } from "../core/repeated";
import { decide, parseFailOn } from "../core/policy";
import { renderHtml } from "../core/render/html";
import { parseSkin } from "../core/render/skins";
import {
  renderCheckOutput,
  renderJobSummary,
  workspaceSentence,
} from "../core/render/markdown";
import {
  addCounts,
  destructiveChanges,
  emptyCounts,
  totalChanges,
  type AggregateReport,
  type WorkspaceReport,
} from "../core/types";
import { SiteLayoutError, branchName, checkPrNumber, runRecord, siteLocation } from "../core/site";
import { slugify } from "../core/util";
import { upsertCheckRun } from "../gh/checks";
import { resolveRunContext } from "../gh/context";
import { booleanInput, describeError, numberInput, stringInput, tokenInput } from "./inputs";
import { loadPlan } from "./plan-input";
import { checkSiteDir, writeReal, writeSite } from "./site-dir";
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
  core.setOutput("has-changes", report.hasChanges);
  core.setOutput("errored", report.errored);
  core.setOutput("summary", workspaceSentence(report));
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

  const siteInput = stringInput("site-dir");
  if (siteInput) checkPrNumber(stringInput("pr-number"));
  const runContext = resolveRunContext({
    prNumber: numberInput("pr-number", 0) || undefined,
    headSha: stringInput("head-sha") || undefined,
  });

  const label =
    stringInput("label") ||
    stringInput("workspace") ||
    workingDirectory ||
    basename(process.cwd());
  const slug = stringInput("slug") || slugify(label);

  // Where the site tree goes, worked out before the plan is read, so a run
  // that cannot name its own path fails before terraform runs.
  const siteDir = siteInput ? resolve(siteInput) : undefined;
  const site = siteDir
    ? siteLocation({
        prNumber: runContext.prNumber,
        headSha: runContext.headSha,
        runId: runContext.runId,
        runAttempt: runContext.runAttempt,
        // The aggregate action rebuilds every model's slug through slugify
        // and fills `workspace-url` with that, so the tree has to use the same
        // form or a `slug` input like "Prod_EU" would be linked where it is not.
        slug: slugify(slug),
      })
    : undefined;
  if (siteDir && runContext.headShaIsWorkflows) {
    throw new SiteLayoutError(
      `site-dir: the commit of pull request #${runContext.prNumber} is not known. This event does not carry it, and ${runContext.headSha || "GITHUB_SHA"} is the workflow's own. ` +
        "Set `head-sha` to the commit the plan is for.",
    );
  }

  const outFiles = [join(outDir, MODEL_FILENAME), join(outDir, REPORT_FILENAME)];
  if (siteDir && site) await checkSiteDir(siteDir, outDir, outFiles, site, label);

  const showSensitive = booleanInput("show-sensitive", false);
  if (showSensitive) {
    const where = [outDir, ...(siteDir ? [siteDir] : [])].join(" and ");
    core.warning(
      `show-sensitive is on: the HTML report in ${where} shows the values terraform marked sensitive, secrets among them. ` +
        "Never upload it as a workflow artifact or to public hosting; publish it only where everyone who can read it may see those secrets. " +
        (siteDir ? `Everything in ${siteDir} will be published, not only what this step writes there. ` : "") +
        `${MODEL_FILENAME}, the job summary, the check run, the pull request comment and these logs stay masked.`,
    );
  }

  // Read before the plan, so a wrong path fails before terraform runs.
  const modules = await modulesInput();

  core.info(`Reading plan ${planPath} for "${label}".`);
  const plan = await loadPlan(planPath, {
    workingDirectory: workingDirectory || undefined,
    terraformBin: stringInput("terraform-bin") || undefined,
  });

  // Both parses below share one clock, so the masked model and the page
  // drawn with values shown say the same time.
  const generatedAt = new Date();
  const parseOptions: ParseOptions = {
    label,
    slug,
    now: () => generatedAt,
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
  };
  // Everything but the HTML report is drawn from the masked model. With
  // `show-sensitive` the plan is parsed a second time, keeping sensitive
  // values, for `renderHtml` alone; that model is never written or logged.
  const report = parsePlan(plan, parseOptions);
  const shown = showSensitive ? parsePlan(plan, { ...parseOptions, showSensitive: true }) : report;

  const reportUrl = stringInput("report-url");
  if (reportUrl) {
    report.reportUrl = reportUrl;
    shown.reportUrl = reportUrl;
  }

  core.info(`${report.label}: ${workspaceSentence(report)}.`);

  const aggregate: AggregateReport = {
    schema: report.schema,
    generatedAt: report.generatedAt,
    workspaces: [report],
    counts: addCounts(emptyCounts(), report.counts),
    meta: report.meta,
  };

  const title = stringInput("title", "Terraform plan");
  const theme = parseSkin(stringInput("theme"));

  const html = renderHtml(shown === report ? aggregate : { ...aggregate, workspaces: [shown] }, {
    title: `${title} — ${report.label}`,
    theme,
  });

  const model = `${JSON.stringify(report, null, 2)}\n`;
  if (siteDir && site) {
    // Checked again: terraform may have run since, and a link in out-dir could
    // put the model or this page where another workspace's page is.
    const real = await checkSiteDir(siteDir, outDir, outFiles, site, label);
    for (const [i, content] of [model, html].entries()) await writeReal(real[i]!, content);
  } else {
    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, MODEL_FILENAME), model, "utf8");
    await writeFile(join(outDir, REPORT_FILENAME), html, "utf8");
  }
  core.info(`Wrote ${join(outDir, REPORT_FILENAME)}`);

  if (siteDir && site) {
    const record = runRecord(site, {
      workspace: report.label,
      // Without the pull request's payload its branch is not known, and the workflow's own is not it.
      ref: runContext.refIsWorkflows ? "" : branchName(runContext.ref),
      actor: runContext.actor ?? "",
      repository: runContext.slug,
      runUrl: runContext.runUrl ?? "",
      createdAt: report.generatedAt,
      counts: report.counts,
      hasChanges: report.hasChanges,
      sensitive: showSensitive,
    });
    if (await writeSite(siteDir, site, record, html)) {
      core.warning(`Replaced the page this run had already written for "${report.label}" in ${siteDir}.`);
    }
    core.info(`Wrote ${join(siteDir, ...site.prefix.split("/"))} for the site. Everything in ${siteDir} will be published.`);
    core.setOutput("site-dir", siteDir);
    core.setOutput("site-path", site.prefix);
  }

  if (booleanInput("job-summary", true)) {
    await writeJobSummary(
      renderJobSummary(aggregate, {
        title,
        ...(runContext.runUrl ? { runUrl: runContext.runUrl } : {}),
      }),
    );
  }

  const decision = decide(report.counts, report.errored, failOn, report.hasChanges ? workspaceSentence(report) : undefined);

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
