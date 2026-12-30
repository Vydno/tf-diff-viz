/**
 * Whether the `release` environment holds a release back.
 *
 *   node scripts/release-environment.mjs --tag v1.0.0
 *
 * GitHub creates a missing environment when a job names it, without reviewers,
 * and the job then does not wait. So this runs before anything is created: a
 * full release fails here, a pre-release, which never gets to the environment,
 * is only warned. The setup is in docs/releasing.md.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { get, repository } from "./release-github.mjs";
import { parseTag } from "./release-version.mjs";

/**
 * `environment` is GitHub's answer for the environment, undefined when there is
 * none, and `policies` its deployment branch policies. A problem means the run
 * would not wait, or not only for `main`; a warning, that the review is weaker
 * than the docs ask for.
 */
export function environmentProblems(environment, policies = []) {
  if (!environment) return { problems: ["There is no `release` environment."], warnings: [] };
  const problems = [];
  const warnings = [];

  const review = (environment.protection_rules ?? []).find((rule) => rule.type === "required_reviewers");
  if (!review?.reviewers?.length) problems.push("The `release` environment has no required reviewers.");
  else if (review.prevent_self_review !== true) warnings.push("Whoever starts a release can approve it: turn on \"Prevent self-review\".");
  // The API sends this field but its documentation does not list it, so its absence proves nothing.
  if (environment.can_admins_bypass === true) warnings.push("Administrators can skip the review of the `release` environment.");

  // "Protected branches only" is not enough: GitHub lets every branch deploy
  // while no branch has a protection rule, and a ruleset is not said to be one.
  const custom = environment.deployment_branch_policy?.custom_branch_policies === true;
  const onlyMain = policies.length === 1 && policies[0].name === "main" && (policies[0].type ?? "branch") === "branch";
  if (!custom || !onlyMain) {
    const now = !environment.deployment_branch_policy
      ? "any branch"
      : custom
        ? policies.map(({ type, name }) => `${type ?? "branch"} ${name}`).join(", ") || "none"
        : "protected branches";
    problems.push(`The \`release\` environment has to allow the branch main and nothing else under "Selected branches and tags". It allows: ${now}.`);
  }
  return { problems, warnings };
}

function read() {
  const path = `repos/${repository()}/environments/release`;
  try {
    const environment = get(path);
    const custom = environment?.deployment_branch_policy?.custom_branch_policies;
    return environmentProblems(environment, custom ? get(`${path}/deployment-branch-policies?per_page=100`)?.branch_policies : []);
  } catch (error) {
    return { problems: [`The \`release\` environment could not be read, which takes a token with \`actions: read\`. ${error.message}`], warnings: [] };
  }
}

function main() {
  const { values } = parseArgs({ options: { tag: { type: "string" } } });
  const version = parseTag(values.tag);
  if (!version) throw new Error("Usage: GITHUB_REPOSITORY=<owner/name> node scripts/release-environment.mjs --tag <vX.Y.Z>");

  const { problems, warnings } = read();
  const full = version.pre === undefined;
  // One line each: a workflow command ends at the end of its line.
  const warn = (text) => console.log(`${process.env.GITHUB_ACTIONS ? "::warning::" : "warning: "}${text.replace(/\s+/g, " ")}`);
  for (const text of full ? warnings : [...problems, ...warnings]) warn(text);
  if (full && problems.length > 0) {
    throw new Error(`${values.tag} would be published without the review it needs. See "Before the first release" in docs/releasing.md.\n${problems.map((p) => `- ${p}`).join("\n")}`);
  }
  if (problems.length === 0) console.log("The `release` environment has reviewers and is for main only.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
