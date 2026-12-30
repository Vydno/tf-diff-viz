/**
 * How much work one request may do. Every page is built from a bounded number
 * of R2 calls (list, head and get each count as one subrequest), whatever the
 * bucket holds; what does not fit is paginated or reported on the page.
 * README.md ("Limits") explains the resulting per-page cost.
 */
export const LIMITS = {
  /**
   * `/`: index entries (one read each) per page. Runs are never split, so a
   * single run with more workspaces than this has a page to itself. Each run
   * also costs one list call, for its workspaces.
   */
  homeEntries: 40,
  /** `/`: run.json reads for workspaces of those runs that the merged index did not give. */
  homeExtraReads: 50,
  /** `/`: workspaces whose index is merged; one list call each (two if R2 returns a short page). */
  homeWorkspaces: 100,
  /** `/pr/<n>` and `/manual`: list calls over the scope (1000 keys each, two keys per workspace run). */
  scopeListPages: 5,
  /** `/pr/<n>` and `/manual`: run.json reads and runs per page. */
  scopePageReads: 50,
  scopePageRuns: 15,
  /** `/workspace/<slug>`: index entries per page, each one read and one head of its report. */
  workspacePage: 25,
  /** `/pr` and `/workspace`: list calls (up to 1000 names each). */
  catalogueListPages: 3,
  /** `/view/...`: list calls spent looking for the previous and next run of the workspace. */
  neighbourListPages: 2,
  /** `/view/...`: keys of the run id looked at for other attempts, and list calls for them (the second only past junk or a short page). */
  attemptKeys: 1000,
  attemptListPages: 2,
  /** Parsed run.json files kept in memory per isolate, and for how long: a key can be written again. */
  metaCacheEntries: 2000,
  metaCacheMs: 60_000,
} as const;
