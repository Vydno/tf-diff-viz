import { readFileSync } from "node:fs";

export interface RunContext {
  owner: string;
  repo: string;
  /** Full `owner/repo`. */
  slug: string;
  /**
   * Commit the check runs attach to. On `pull_request` events `GITHUB_SHA`
   * points at the ephemeral merge commit, which never appears in the PR
   * timeline, so the head sha is used instead.
   */
  headSha: string;
  prNumber?: number;
  ref?: string;
  /**
   * Set when the run is about a pull request whose payload is not in the event
   * (`issue_comment`, `workflow_run`, a `pr-number` input): `ref` is then the
   * workflow's own, usually the default branch, and not the pull request's.
   */
  refIsWorkflows?: true;
  /** The same for `headSha`, when no `head-sha` override names the commit either. */
  headShaIsWorkflows?: true;
  runId?: string;
  /** Which attempt at the run this is, from 1; a re-run keeps the run id. */
  runAttempt?: string;
  runUrl?: string;
  actor?: string;
  serverUrl: string;
}

export interface PullRequestPayload {
  number?: number;
  head?: { sha?: string; ref?: string };
  base?: { sha?: string; ref?: string };
}

interface IssuePayload {
  number?: number;
  /** Present only when the issue is really a pull request. */
  pull_request?: unknown;
}

let cachedPayload: Record<string, unknown> | undefined;

/** The webhook event that triggered the run, as written to disk by the runner. */
export function eventPayload(): Record<string, unknown> {
  if (cachedPayload) return cachedPayload;
  cachedPayload = {};
  const path = process.env["GITHUB_EVENT_PATH"];
  if (path) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        cachedPayload = parsed as Record<string, unknown>;
      }
    } catch {
      // Outside a workflow (act, local runs) there may be no event file.
    }
  }
  return cachedPayload;
}

export function pullRequestPayload(): PullRequestPayload | undefined {
  const pull = eventPayload()["pull_request"];
  return typeof pull === "object" && pull !== null ? (pull as PullRequestPayload) : undefined;
}

/** Pull request number for `pull_request`, `pull_request_target` and `issue_comment`. */
function resolvePrNumber(): number | undefined {
  const pull = pullRequestPayload();
  if (pull?.number) return pull.number;

  const issue = eventPayload()["issue"] as IssuePayload | undefined;
  if (issue?.pull_request !== undefined && issue.number) return issue.number;

  return undefined;
}

function resolveRepo(): { owner: string; repo: string } {
  const full = process.env["GITHUB_REPOSITORY"] ?? "";
  const [owner, repo, ...rest] = full.split("/");
  if (!owner || !repo || rest.length > 0) {
    throw new Error(
      "GITHUB_REPOSITORY is missing or malformed; this action must run inside a GitHub workflow.",
    );
  }
  return { owner, repo };
}

export interface RunContextOverrides {
  /**
   * Explicit pull request number. Required on `workflow_run`, where the
   * triggering pull request is not part of the payload.
   */
  prNumber?: number | undefined;
  /** Explicit head commit, so checks land on the pull request and not on main. */
  headSha?: string | undefined;
}

export function resolveRunContext(overrides: RunContextOverrides = {}): RunContext {
  const serverUrl = process.env["GITHUB_SERVER_URL"] || "https://github.com";
  const { owner, repo } = resolveRepo();
  const slug = `${owner}/${repo}`;
  const pull = pullRequestPayload();
  const runId = process.env["GITHUB_RUN_ID"];

  const result: RunContext = {
    owner,
    repo,
    slug,
    headSha: overrides.headSha || pull?.head?.sha || process.env["GITHUB_SHA"] || "",
    serverUrl,
  };

  const prNumber = overrides.prNumber ?? resolvePrNumber();
  if (prNumber) result.prNumber = prNumber;

  const ref = pull?.head?.ref || process.env["GITHUB_REF"];
  if (ref) result.ref = ref;

  // The payload of another pull request than the one asked for says nothing about it.
  const own = pull !== undefined && (pull.number === undefined || pull.number === prNumber) ? pull : undefined;
  if (prNumber && !own?.head?.ref) result.refIsWorkflows = true;
  if (prNumber && !own?.head?.sha && !overrides.headSha) result.headShaIsWorkflows = true;

  if (runId) {
    result.runId = runId;
    result.runUrl = `${serverUrl}/${slug}/actions/runs/${runId}`;
  }
  const runAttempt = process.env["GITHUB_RUN_ATTEMPT"];
  if (runAttempt) result.runAttempt = runAttempt;
  const actor = process.env["GITHUB_ACTOR"];
  if (actor) result.actor = actor;

  return result;
}
