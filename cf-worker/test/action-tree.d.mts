/** One call of the report action. */
export interface Leg {
  /** A file under fixtures/ in the repository root. */
  plan: string;
  label: string;
  slug?: string;
  sha: string;
  runId: string;
  attempt?: string;
  /** Calls of one job share its `site-dir`. A call without a job has one to itself, like a matrix leg. */
  job?: string;
  pull?: { number: number; ref: string };
  /** `GITHUB_REF`, `refs/heads/main` unless given. */
  ref?: string;
  actor?: string;
  showSensitive?: boolean;
}

/** The bucket after each job has synced its `site-dir`: the files by their key. */
export function actionTree(legs: readonly Leg[]): Map<string, string>;
