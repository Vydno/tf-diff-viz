/** One job of a workflow run: one call of the report action. */
export interface Leg {
  /** A file under fixtures/ in the repository root. */
  plan: string;
  label: string;
  slug?: string;
  sha: string;
  runId: string;
  attempt?: string;
  pull?: { number: number; ref: string };
  /** `GITHUB_REF`, `refs/heads/main` unless given. */
  ref?: string;
  actor?: string;
  showSensitive?: boolean;
}

/** The files the action wrote for these jobs, by their key in the bucket. */
export function actionTree(legs: readonly Leg[]): Map<string, string>;
