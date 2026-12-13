import * as core from "./core";
import type { GitHubClient } from "./api";
import { describeError } from "./comment";

/** Conclusions GitHub accepts for a completed check run. */
export type CheckConclusion =
  | "success"
  | "failure"
  | "neutral"
  | "cancelled"
  | "skipped"
  | "timed_out"
  | "action_required";

export interface CheckRunInput {
  octokit: GitHubClient;
  owner: string;
  repo: string;
  /** Commit the check attaches to; must be the PR head, not the merge commit. */
  headSha: string;
  name: string;
  conclusion: CheckConclusion;
  title: string;
  summary: string;
  text?: string;
  detailsUrl?: string;
}

export interface CheckRunResult {
  id?: number;
  url?: string;
  action: "created" | "updated" | "failed";
}

interface ApiCheckRun {
  id: number;
  html_url?: string | null;
}

/** Re-runs should refresh the existing check rather than stack duplicates. */
async function findExisting(input: CheckRunInput): Promise<number | undefined> {
  const { octokit, owner, repo, headSha, name } = input;
  const data = await octokit.request<{ check_runs?: ApiCheckRun[] }>(
    "GET",
    ["repos", owner, repo, "commits", headSha, "check-runs"],
    { query: { check_name: name, per_page: 100 } },
  );
  // The API returns newest first; only ours can be updated by this token.
  return data.check_runs?.[0]?.id;
}

export async function upsertCheckRun(input: CheckRunInput): Promise<CheckRunResult> {
  const { octokit, owner, repo, headSha, name, conclusion, title, summary, text, detailsUrl } =
    input;

  const output = { title, summary, ...(text ? { text } : {}) };
  const common = {
    conclusion,
    status: "completed",
    completed_at: new Date().toISOString(),
    output,
    ...(detailsUrl ? { details_url: detailsUrl } : {}),
  };

  const create = async (): Promise<CheckRunResult> => {
    const data = await octokit.request<ApiCheckRun>("POST", ["repos", owner, repo, "check-runs"], {
      body: { ...common, name, head_sha: headSha },
    });
    return { id: data.id, url: data.html_url ?? undefined, action: "created" };
  };

  try {
    const existingId = await findExisting(input);
    if (existingId !== undefined) {
      try {
        const data = await octokit.request<ApiCheckRun>(
          "PATCH",
          ["repos", owner, repo, "check-runs", existingId],
          { body: common },
        );
        return { id: data.id, url: data.html_url ?? undefined, action: "updated" };
      } catch (error) {
        // The listing also returns check runs owned by other apps, and a token
        // may only update its own. Publishing a fresh one still gets the result
        // in front of the reviewer.
        core.debug(`Updating check run ${existingId} failed, creating a new one: ${describeError(error)}`);
        return await create();
      }
    }

    return await create();
  } catch (error) {
    const message = describeError(error);
    if (message.includes("Resource not accessible")) {
      core.warning(
        `Could not publish the check run "${name}". Grant \`checks: write\` to the job, ` +
          "or set `check: false`. Pull requests from forks cannot create checks with the " +
          "default token; see the workflow_run recipe in the docs.",
      );
    } else {
      core.warning(`Could not publish the check run "${name}": ${message}`);
    }
    return { action: "failed" };
  }
}
