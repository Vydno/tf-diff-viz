import * as core from "../gh/core";
import { createClient } from "../gh/api";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { decide, parseFailOn } from "../core/policy";
import { renderHtml } from "../core/render/html";
import { parseSkin } from "../core/render/skins";
import {
  DEFAULT_MARKER,
  checkTitle,
  planSentence,
  renderCheckSummary,
  renderComment,
  renderJobSummary,
} from "../core/render/markdown";
import {
  SCHEMA_VERSION,
  addCounts,
  destructiveChanges,
  emptyCounts,
  totalChanges,
  type AggregateReport,
  type WorkspaceReport,
} from "../core/types";
import { uniqueSlug } from "../core/util";
import { assignReportUrls, assignWorkspaceUrls, sanitizeWorkspaceReport } from "../core/validate";
import { upsertCheckRun } from "../gh/checks";
import { resolveRunContext } from "../gh/context";
import { upsertComment, type CommentMode } from "../gh/comment";
import { booleanInput, describeError, numberInput, stringInput, tokenInput } from "./inputs";
import { writeJobSummary } from "./summary";

const COMMENT_MODES: readonly CommentMode[] = ["upsert", "recreate", "new", "none"];

function parseCommentMode(value: string): CommentMode {
  const normalised = value.trim().toLowerCase();
  if (normalised === "") return "upsert";
  if ((COMMENT_MODES as readonly string[]).includes(normalised)) return normalised as CommentMode;
  throw new Error(`Invalid comment value "${value}". Expected one of: ${COMMENT_MODES.join(", ")}.`);
}

/**
 * The names in `expected-workspaces`: a JSON array of strings, as the discover
 * action gives them, or a list separated by newlines or commas to write by
 * hand. Only the array can hold a name with a comma in it.
 */
function parseExpected(value: string): string[] {
  let entries: unknown = value.split(/[\n,]/);
  if (value.trimStart().startsWith("[")) {
    const problem = 'Input "expected-workspaces" starts with "[", so it must be a JSON array of strings, such as ["dev", "prod"]';
    try {
      entries = JSON.parse(value);
    } catch (error) {
      throw new Error(`${problem}. ${(error as Error).message}`);
    }
    const wrong = (entries as unknown[]).findIndex((entry) => typeof entry !== "string");
    if (wrong !== -1) throw new Error(`${problem}. Item ${wrong + 1} is not a string.`);
  }
  return (entries as string[])
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

const MODEL_NAME = "tf-diff-viz.json";
const MAX_WALK_DEPTH = 12;
/** A model is a diff, not a state file; anything this large is not one of ours. */
const MAX_MODEL_BYTES = 64 * 1024 * 1024;

/**
 * Find every plan model below a directory. Symbolic links are not followed, so
 * a downloaded artifact cannot point the walk outside the reports directory.
 */
async function findModels(dir: string, depth: number): Promise<string[]> {
  if (depth > MAX_WALK_DEPTH) return [];
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await findModels(path, depth + 1)));
    else if (entry.isFile() && entry.name === MODEL_NAME) found.push(path);
  }
  return found;
}

/** Two workspaces whose labels or `slug` inputs make the same slug: the second one's was suffixed. */
interface SharedSlug {
  slug: string;
  first: string;
  second: string;
}

async function collectReports(reportsDir: string): Promise<{ reports: WorkspaceReport[]; shared: SharedSlug[] }> {
  const files = (await findModels(reportsDir, 0)).sort();

  core.info(`Found ${files.length} plan model(s) under ${reportsDir}.`);

  const reports: WorkspaceReport[] = [];
  for (const file of files) {
    try {
      const { size } = await stat(file);
      if (size > MAX_MODEL_BYTES) {
        core.warning(`Skipping ${file}: larger than ${MAX_MODEL_BYTES} bytes.`);
        continue;
      }
      // Never trust the file's shape: see core/validate.ts.
      const parsed = sanitizeWorkspaceReport(JSON.parse(await readFile(file, "utf8")));
      if (parsed.schema > SCHEMA_VERSION) {
        core.warning(
          `Skipping ${file}: it was written by a newer tf-diff-viz (schema ${parsed.schema} > ${SCHEMA_VERSION}). ` +
            "Use the same action version for the report and aggregate steps.",
        );
        continue;
      }
      reports.push(parsed);
    } catch (error) {
      core.warning(`Skipping ${file}: ${describeError(error)}`);
    }
  }

  reports.sort((a, b) => a.label.localeCompare(b.label));

  // Two matrix legs can produce the same slug; anchors must stay unique.
  const taken = new Set<string>();
  const holders = new Map<string, string>();
  const shared: SharedSlug[] = [];
  for (const report of reports) {
    const slug = report.slug;
    report.slug = uniqueSlug(slug, taken);
    if (report.slug !== slug) shared.push({ slug, first: holders.get(slug) ?? "", second: report.label });
    holders.set(report.slug, report.label);
  }

  return { reports, shared };
}

async function run(): Promise<void> {
  const reportsDir = resolve(stringInput("reports-dir", "tf-diff-viz-reports"));
  const outDir = resolve(stringInput("out-dir", "tf-diff-viz-site"));
  const title = stringInput("title", "Terraform plan");
  const theme = parseSkin(stringInput("theme"));
  const marker = stringInput("marker", DEFAULT_MARKER);
  const failOn = parseFailOn(stringInput("fail-on"));
  const commentMode = parseCommentMode(stringInput("comment"));
  const rawBaseUrl = stringInput("base-url");
  const expected = parseExpected(stringInput("expected-workspaces"));

  const runContext = resolveRunContext({
    prNumber: numberInput("pr-number", 0) || undefined,
    headSha: stringInput("head-sha") || undefined,
  });
  const { reports: workspaces, shared } = await collectReports(reportsDir);

  // The aggregated page holds every workspace, so deep link into it. Links
  // stored in the models are discarded: they are not ours to trust.
  const baseUrl = assignReportUrls(workspaces, rawBaseUrl);
  if (rawBaseUrl && !baseUrl) {
    core.warning("Ignoring base-url: it must be an http(s) URL without credentials. Report links are omitted.");
  }
  // Or to a page of its own per workspace, from the workflow's template;
  // `base-url` still names the combined page.
  const workspaceUrl = stringInput("workspace-url");
  if (workspaceUrl && !assignWorkspaceUrls(workspaces, workspaceUrl)) {
    core.warning(
      "Ignoring workspace-url: it must be an http(s) URL without credentials that keeps {slug} in its path or query, and holds no other {...}. " +
        (baseUrl ? "Workspace links point into base-url instead." : "Report links are omitted."),
    );
  } else if (workspaceUrl) {
    // The report action knows nothing of the suffix: it wrote both pages to one path.
    for (const { slug, first, second } of shared) {
      core.warning(
        `The workspaces "${first}" and "${second}" have the same slug "${slug}", so their pages have the same address: one replaced the other, and the workspace-url link of "${second}" leads to no page. ` +
          "Give each its own label or slug.",
      );
    }
  }

  const present = new Set(workspaces.map((ws) => ws.label));
  const missing = expected.filter((label) => !present.has(label));
  if (missing.length > 0) {
    core.warning(`No plan model was found for: ${missing.join(", ")}.`);
  }

  const report: AggregateReport = {
    schema: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta: {
      repo: runContext.slug,
      sha: runContext.headSha,
      ...(runContext.ref ? { ref: runContext.ref } : {}),
      ...(runContext.prNumber ? { prNumber: runContext.prNumber } : {}),
      ...(runContext.runId ? { runId: runContext.runId } : {}),
      ...(runContext.runUrl ? { runUrl: runContext.runUrl } : {}),
    },
  };

  core.info(`Aggregated ${workspaces.length} workspace(s): ${planSentence(report)}.`);

  const markdownOptions = {
    title,
    marker,
    ...(runContext.runUrl ? { runUrl: runContext.runUrl } : {}),
    ...(missing.length > 0 ? { missingWorkspaces: missing } : {}),
  };

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "index.html"), renderHtml(report, { title, theme }), "utf8");
  await writeFile(join(outDir, "tf-diff-viz.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  core.info(`Wrote ${join(outDir, "index.html")}`);

  if (booleanInput("job-summary", true)) {
    await writeJobSummary(renderJobSummary(report, markdownOptions));
  }

  const hasChanges = workspaces.some((ws) => ws.hasChanges);
  const planErrored = workspaces.some((ws) => ws.errored);
  const errored = planErrored || missing.length > 0;

  let decision = decide(report.counts, planErrored, failOn, hasChanges ? planSentence(report) : undefined);
  if (decision.conclusion === "success" && missing.length > 0 && failOn !== "none") {
    // A matrix leg that never reported is a hole in the review, not a clean run.
    decision = {
      conclusion: "failure",
      reason: `No plan was reported for: ${missing.join(", ")}. Those jobs most likely failed.`,
    };
  }

  const token = tokenInput();

  if (commentMode !== "none") {
    if (!runContext.prNumber) {
      core.info("Not running against a pull request; skipping the comment.");
    } else if (!token) {
      core.warning("No `github-token` provided; skipping the pull request comment.");
    } else {
      const { body, level } = renderComment(report, markdownOptions);
      if (level !== "full") {
        core.info(
          `The full diff did not fit in a comment, posted at "${level}" detail instead. ` +
            "Publish the HTML report or read the job summary for everything.",
        );
      }
      try {
        const result = await upsertComment({
          octokit: createClient(token),
          owner: runContext.owner,
          repo: runContext.repo,
          issueNumber: runContext.prNumber,
          marker,
          body,
          mode: commentMode,
        });
        if (result.url) {
          core.info(`Comment ${result.action}: ${result.url}`);
          core.setOutput("comment-url", result.url);
        }
      } catch (error) {
        core.warning(
          `Could not post the pull request comment: ${describeError(error)}. ` +
            "The job needs `pull-requests: write`.",
        );
      }
    }
  }

  if (booleanInput("check", true) && token) {
    const sentence = planSentence(report);
    // Without an errored plan, `errored` is a workspace that did not report.
    const runTitle = errored && !planErrored ? `Plan errored — ${sentence}` : checkTitle(sentence);

    const result = await upsertCheckRun({
      octokit: createClient(token),
      owner: runContext.owner,
      repo: runContext.repo,
      headSha: runContext.headSha,
      name: stringInput("check-name", "terraform plan"),
      conclusion: decision.conclusion,
      title: runTitle,
      summary: renderCheckSummary(report, markdownOptions).body,
      detailsUrl: baseUrl ? `${baseUrl}/index.html` : runContext.runUrl || "",
    });
    if (result.url) core.setOutput("check-url", result.url);
  }

  core.setOutput("workspaces", workspaces.length);
  core.setOutput("create", report.counts.create);
  core.setOutput("update", report.counts.update);
  core.setOutput("delete", report.counts.delete);
  core.setOutput("replace", report.counts.replace);
  core.setOutput("total", totalChanges(report.counts));
  core.setOutput("destructive", destructiveChanges(report.counts));
  core.setOutput("has-changes", hasChanges);
  core.setOutput("missing", missing.join(","));
  core.setOutput("summary", planSentence(report));
  core.setOutput("out-dir", outDir);
  core.setOutput("report-file", join(outDir, "index.html"));

  if (decision.conclusion === "failure" && booleanInput("fail-step", true)) {
    core.setFailed(decision.reason);
  } else if (decision.conclusion === "failure") {
    core.warning(decision.reason);
  }
}

run().catch((error: unknown) => {
  core.setFailed(describeError(error));
});
