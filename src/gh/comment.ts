import * as core from "./core";
import type { GitHubClient } from "./api";
import { commentMarker } from "../core/render/markdown";

export type CommentMode = "upsert" | "recreate" | "new" | "none";

export interface UpsertCommentOptions {
  octokit: GitHubClient;
  owner: string;
  repo: string;
  issueNumber: number;
  /** Hidden HTML marker identifying our comment. */
  marker: string;
  body: string;
  mode: CommentMode;
}

export interface UpsertCommentResult {
  id?: number;
  url?: string;
  action: "created" | "updated" | "skipped";
}

interface ApiComment {
  id: number;
  html_url: string;
  body?: string | null;
  user?: { login?: string; type?: string } | null;
}

type AuthorCheck = (comment: ApiComment) => boolean;

/**
 * Decide which comments count as ours.
 *
 * The marker is plain text in a comment body, so anyone who can comment on the
 * pull request can paste it. Matching on the marker alone would let them make
 * the action overwrite or delete a comment it never wrote, so the author has
 * to match too. A personal token can name itself through `GET /user`; the
 * workflow token and app tokens cannot, and for those the author must be a bot
 * account, which a person cannot impersonate.
 */
async function resolveAuthorCheck(octokit: GitHubClient): Promise<AuthorCheck> {
  try {
    const me = await octokit.request<{ login?: string }>("GET", ["user"]);
    if (typeof me?.login === "string" && me.login !== "") {
      const login = me.login.toLowerCase();
      return (comment) => comment.user?.login?.toLowerCase() === login;
    }
  } catch {
    // Installation tokens are not allowed to call this endpoint.
  }
  return (comment) => comment.user?.type === "Bot";
}

/** Find the comment we previously posted, identified by its hidden marker. */
async function findExisting(
  options: UpsertCommentOptions,
): Promise<{ id: number; url: string } | undefined> {
  const { octokit, owner, repo, issueNumber, marker } = options;
  const needle = commentMarker(marker);
  const isOurs = await resolveAuthorCheck(octokit);

  const pages = octokit.paginate<ApiComment>([
    "repos",
    owner,
    repo,
    "issues",
    issueNumber,
    "comments",
  ]);

  for await (const page of pages) {
    for (const comment of page) {
      if (typeof comment.body !== "string" || !comment.body.includes(needle)) continue;
      if (!isOurs(comment)) {
        core.debug(`Ignoring comment ${comment.id}: it carries the marker but was written by someone else.`);
        continue;
      }
      return { id: comment.id, url: comment.html_url };
    }
  }
  return undefined;
}

/**
 * Keep exactly one comment on the pull request and edit it in place, so a
 * long-running PR does not accumulate one comment per push.
 */
export async function upsertComment(
  options: UpsertCommentOptions,
): Promise<UpsertCommentResult> {
  const { octokit, owner, repo, issueNumber, body, mode } = options;

  if (mode === "none") return { action: "skipped" };

  const existing = mode === "new" ? undefined : await findExisting(options);

  if (existing && mode === "upsert") {
    const data = await octokit.request<ApiComment>(
      "PATCH",
      ["repos", owner, repo, "issues", "comments", existing.id],
      { body: { body } },
    );
    return { id: data.id, url: data.html_url, action: "updated" };
  }

  if (existing && mode === "recreate") {
    // Re-posting moves the summary back to the bottom of a long conversation.
    try {
      await octokit.request<void>("DELETE", [
        "repos",
        owner,
        repo,
        "issues",
        "comments",
        existing.id,
      ]);
    } catch (error) {
      core.warning(`Could not remove the previous comment: ${describeError(error)}`);
    }
  }

  const data = await octokit.request<ApiComment>(
    "POST",
    ["repos", owner, repo, "issues", issueNumber, "comments"],
    { body: { body } },
  );
  return { id: data.id, url: data.html_url, action: "created" };
}

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}
