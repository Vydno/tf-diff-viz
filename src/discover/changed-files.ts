import * as core from "../gh/core";
import type { GitHubClient } from "../gh/api";
import { run } from "../gh/exec";

/** GitHub stops listing individual files past this many in one comparison. */
const FILE_CAP = 3000;
const PAGE_SIZE = 100;

export interface ChangedFilesOptions {
  octokit?: GitHubClient;
  owner: string;
  repo: string;
  base: string;
  head: string;
  /** When known, the pull request files endpoint is used: it paginates cleanly. */
  prNumber?: number;
}

export interface ChangedFilesResult {
  files: string[];
  /** True when the change set could not be enumerated and "everything" is assumed. */
  degraded: boolean;
  source: "pull-request" | "compare" | "git" | "none";
}

interface ApiFile {
  filename: string;
  previous_filename?: string | undefined;
}

/** A rename touches both the old and the new location. */
function collect(files: readonly ApiFile[], into: string[]): void {
  for (const file of files) {
    into.push(file.filename);
    if (file.previous_filename) into.push(file.previous_filename);
  }
}

async function fromPullRequest(
  octokit: GitHubClient,
  owner: string,
  repo: string,
  prNumber: number,
): Promise<string[] | undefined> {
  const files: string[] = [];
  let listed = 0;

  const pages = octokit.paginate<ApiFile>(
    ["repos", owner, repo, "pulls", prNumber, "files"],
    {},
    PAGE_SIZE,
  );
  for await (const page of pages) {
    listed += page.length;
    collect(page, files);
  }

  // GitHub silently stops at 3000 files instead of reporting truncation, and a
  // truncated list would quietly skip a workspace that needed planning.
  if (listed >= FILE_CAP) return undefined;

  return files;
}

async function fromCompare(
  octokit: GitHubClient,
  owner: string,
  repo: string,
  base: string,
  head: string,
): Promise<string[] | undefined> {
  const files: string[] = [];
  for (let page = 1; page * PAGE_SIZE <= FILE_CAP; page++) {
    const data = await octokit.request<{ files?: ApiFile[] }>(
      "GET",
      ["repos", owner, repo, "compare", `${base}...${head}`],
      { query: { per_page: PAGE_SIZE, page } },
    );
    const batch = data.files ?? [];
    collect(batch, files);
    if (batch.length < PAGE_SIZE) return files;
  }
  // The comparison is larger than the API will enumerate.
  return undefined;
}

async function fromGit(base: string, head: string): Promise<string[] | undefined> {
  // A ref that starts with a dash would be read by git as an option.
  if (base.startsWith("-") || head.startsWith("-")) return undefined;

  const result = await run("git", ["diff", "--name-only", `${base}...${head}`, "--"]);
  if (result.code !== 0) return undefined;
  return result.stdout
    .toString("utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * List the files changed between two refs.
 *
 * Prefers the API because it works with `fetch-depth: 1`, and degrades to
 * "assume everything changed" rather than silently skipping a workspace that
 * should have been planned.
 */
export async function listChangedFiles(
  options: ChangedFilesOptions,
): Promise<ChangedFilesResult> {
  const { octokit, owner, repo, base, head, prNumber } = options;

  if (octokit) {
    try {
      const source = prNumber ? "pull-request" : "compare";
      const files = prNumber
        ? await fromPullRequest(octokit, owner, repo, prNumber)
        : await fromCompare(octokit, owner, repo, base, head);

      if (files) return { files: [...new Set(files)], degraded: false, source };

      core.warning(
        `The change set is at or beyond the ${FILE_CAP} file listing limit, so it cannot be ` +
          "enumerated reliably; planning every workspace.",
      );
      return { files: [], degraded: true, source };
    } catch (error) {
      core.warning(
        `Could not list changed files through the API (${(error as Error).message}); trying git.`,
      );
    }
  }

  const files = await fromGit(base, head);
  if (files) return { files, degraded: false, source: "git" };

  core.warning(
    `\`git diff ${base}...${head}\` failed. Check out with \`fetch-depth: 0\` or grant a token. ` +
      "Planning every workspace to stay safe.",
  );
  return { files: [], degraded: true, source: "none" };
}
