/**
 * How much work one request may do. Every page is built from a bounded number
 * of R2 calls (list, head and get each count as one subrequest), whatever the
 * bucket holds; what does not fit is paginated or reported on the page.
 * README.md ("Limits") explains the resulting per-page cost.
 *
 * Every page but `/` stays under 50 subrequests, the fetch of the Access keys
 * included. `/` needs Cloudflare's limit for calls to its own services, 1,000 on
 * Workers Free. test/worker.test.ts ("cost per request") holds both.
 */
export const LIMITS = {
  /**
   * `/`: index entries per page. Runs are never split, so a single run with
   * more workspaces than this has a page to itself.
   */
  homeEntries: 40,
  /** `/`: workspaces whose index is merged. */
  homeWorkspaces: 100,
  /**
   * `/`: list calls over those indexes: one each, and the rest for the ones
   * that hold the page back (R2 returned a short page, or junk), within so
   * many rounds of parallel calls.
   */
  homeListCalls: 200,
  homeListRounds: 10,
  /**
   * `/`: how many of those list calls may go to the names of the workspaces
   * instead, after the one that has its own. It leaves one for each index.
   */
  homeNameCalls: 100,
  /**
   * `/`: every other call but the list of workspaces: a get for each run the
   * cursor carries and for each record, a list for each run's directory. The
   * first run needs at most two for each merged workspace, so whatever the
   * cursor carries, a page gets past it: homeCarried + 2 * homeWorkspaces.
   */
  homeCalls: 300,
  /** `/`: runs its cursor may carry, and the length of that cursor. */
  homeCarried: 60,
  homeCursorChars: 4000,
  /** `/pr/<n>` and `/manual`: list calls over the scope (1000 keys each, two keys per workspace run). */
  scopeListPages: 5,
  /** `/pr/<n>` and `/manual`: run.json reads and runs per page. */
  scopePageReads: 40,
  scopePageRuns: 15,
  /** `/workspace/<slug>`: index entries per page, each one read and one head of its report. */
  workspacePage: 20,
  /**
   * `/workspace/<slug>/latest`: index entries tried, each one read and one
   * head of its report, and list calls for them (the second only past junk or
   * a short page). Reports expire oldest first, so when the newest few are
   * gone, the rest almost surely are.
   */
  latestEntries: 10,
  latestListPages: 2,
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
