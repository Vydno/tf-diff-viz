import * as core from "../gh/core";
import { describeError } from "./inputs";

/**
 * Write the job summary, tolerating environments where it is unavailable.
 *
 * `appendSummary` throws when `GITHUB_STEP_SUMMARY` is unset, which happens
 * under `act` and when the action is invoked outside a workflow. Losing the
 * summary is never a reason to fail the run.
 */
export async function writeJobSummary(markdown: string): Promise<void> {
  if (!process.env["GITHUB_STEP_SUMMARY"]) {
    core.debug("GITHUB_STEP_SUMMARY is not set; skipping the job summary.");
    return;
  }
  try {
    core.appendSummary(markdown);
  } catch (error) {
    core.warning(`Could not write the job summary: ${describeError(error)}`);
  }
}
