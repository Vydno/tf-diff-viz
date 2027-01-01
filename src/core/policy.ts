import { destructiveChanges, totalChanges, type Counts } from "./types";

/**
 * When the published check run should be marked as failed. A failed check
 * blocks merging if it is configured as a required status check, which is how
 * you gate destructive plans behind a human decision.
 */
export type FailOn = "none" | "error" | "destroy" | "changes";

export const FAIL_ON_VALUES: readonly FailOn[] = ["none", "error", "destroy", "changes"];

export function parseFailOn(value: string | undefined): FailOn {
  const normalised = (value ?? "").trim().toLowerCase();
  if (normalised === "") return "error";
  if ((FAIL_ON_VALUES as readonly string[]).includes(normalised)) return normalised as FailOn;
  throw new Error(
    `Invalid fail-on value "${value}". Expected one of: ${FAIL_ON_VALUES.join(", ")}.`,
  );
}

export interface Decision {
  conclusion: "success" | "failure";
  /** Sentence explaining the conclusion, surfaced in logs and the check title. */
  reason: string;
}

/**
 * `changes` says what the plan changes when its `has-changes` is true, and is
 * undefined when it is false. `destroy` looks at `counts` alone: forgetting a
 * resource destroys nothing, and neither does removing an output.
 */
export function decide(counts: Counts, errored: boolean, failOn: FailOn, changes: string | undefined): Decision {
  if (failOn === "none") {
    return { conclusion: "success", reason: "fail-on is set to none, so this check never fails." };
  }

  if (errored) {
    return { conclusion: "failure", reason: "Terraform reported an error while planning." };
  }

  const destructive = destructiveChanges(counts);
  const total = totalChanges(counts);

  if (failOn === "destroy" && destructive > 0) {
    return {
      conclusion: "failure",
      reason: `${destructive} resource(s) would be destroyed or replaced and fail-on is set to destroy.`,
    };
  }

  if (failOn === "changes" && changes !== undefined) {
    const what = total > 0 ? `${total} resource(s) would change` : `The plan has changes (${changes})`;
    return { conclusion: "failure", reason: `${what} and fail-on is set to changes.` };
  }

  return { conclusion: "success", reason: "No condition matched the configured fail-on policy." };
}
