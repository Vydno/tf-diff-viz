/**
 * What the release scripts ask GitHub, through `gh` and its token. Reads only.
 * `gh` and not fetch, because it is what the maintainer's own shell has signed
 * in, and so the scripts run there as they do in the workflow.
 */
import { execFileSync } from "node:child_process";

const gh = (args, stderr) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", stderr] });

/** One object, or undefined when GitHub answers 404. Any other failure throws, with what GitHub said. */
export function get(path) {
  try {
    return JSON.parse(gh(["api", path], "pipe"));
  } catch (error) {
    if (/\(HTTP 404\)/.test(error.stderr ?? "")) return undefined;
    throw new Error(`GET ${path} failed: ${(error.stderr || error.message).trim()}`);
  }
}

/** One JSON value per line of what `jq` prints, over all pages. */
export function list(path, jq) {
  return gh(["api", "--paginate", path, "--jq", jq], "inherit").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

/** `owner/name`, which Actions sets. */
export function repository() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "")) throw new Error("Set GITHUB_REPOSITORY to <owner>/<name>.");
  return repo;
}

/** The releases and drafts of a tag. Drafts need a token that may write; without one they are left out. */
export function releasesOf(tag) {
  return list(`repos/${repository()}/releases?per_page=100`, ".[] | {id, tag_name, draft, prerelease, target_commitish, name, body} | tojson").filter((r) => r.tag_name === tag);
}

/** The assets of a release, those of a broken upload included: their state is not `uploaded`. */
export const assetsOf = (id) => list(`repos/${repository()}/releases/${id}/assets?per_page=100`, ".[] | {name, digest, state} | tojson");
