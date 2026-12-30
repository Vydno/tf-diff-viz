/**
 * Everything the views ask of the bucket, each with a fixed upper bound on the
 * number of R2 calls (see limits.ts). Keys that do not match the layout
 * grammar are skipped, never followed.
 */
import type { ListOptions, ReadOnlyBucket } from "./env";
import {
  compareRunsNewestFirst,
  epochMsToInv,
  isInv,
  isRun,
  isScope,
  isSlug,
  lastSegment,
  parseIndexKey,
  parseRunKey,
  runKey,
  RUNS_PREFIX,
  splitRun,
  WORKSPACE_INDEX_PREFIX,
  type IndexEntryRef,
  type RunRef,
} from "./layout";
import { LIMITS } from "./limits";
import { MAX_RUN_JSON_BYTES, parseRunMeta, type RunMeta } from "./meta";

/**
 * Parsed run.json files by key; a file that failed validation is remembered
 * as `null`. A key is normally written once, but two matrix legs with the same
 * slug replace each other's files, so an entry is only good for
 * `metaCacheMs`. A missing file is not remembered: it may still be uploaded.
 */
export class MetaCache {
  private readonly entries = new Map<string, { value: RunMeta | null; readAt: number }>();

  constructor(private readonly max: number = LIMITS.metaCacheEntries) {}

  get(key: string, now: number): RunMeta | null | undefined {
    const entry = this.entries.get(key);
    return entry && now - entry.readAt < LIMITS.metaCacheMs ? entry.value : undefined;
  }

  set(key: string, value: RunMeta | null, now: number): void {
    // Deleted first, so that the map stays in the order of reading.
    this.entries.delete(key);
    if (this.entries.size >= this.max) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    this.entries.set(key, { value, readAt: now });
  }
}

export type MetaResult = { status: "ok"; meta: RunMeta } | { status: "missing" } | { status: "invalid" };

export interface ListedNames {
  names: string[];
  complete: boolean;
}

/** One run on the home page, with every workspace it has a page for. */
export interface HomeRun {
  scope: string;
  sha: string;
  run: string;
  /** `unread` is a workspace beyond the page's read limit. */
  legs: { slug: string; result: MetaResult | { status: "unread" } }[];
}

export interface HomePage {
  runs: HomeRun[];
  /** Index entries that failed validation. */
  skipped: number;
  workspaces: number;
  merged: number;
  /** The `after` value for the next page, when there is one. */
  next: string | undefined;
}

export interface ScopeRun {
  sha: string;
  run: string;
  /** Slugs with a run.json, and slugs with only a report. */
  withMeta: string[];
  reportOnly: string[];
}

export interface ScopePage {
  runs: { run: ScopeRun; results: { slug: string; result: MetaResult }[] }[];
  commits: { sha: string; runs: number; workspaces: number }[];
  pages: number;
  complete: boolean;
}

export interface WorkspacePage {
  /** The runs whose report is still in the bucket. */
  metas: RunMeta[];
  /** Index entries that failed validation. */
  skipped: number;
  next: string | undefined;
}

export interface Neighbours {
  newer?: RunMeta;
  older?: RunMeta;
  /** False when the search stopped at its limit, so a missing link proves nothing. */
  complete: boolean;
}

export interface Attempts {
  legs: AttemptLeg[];
  /** False when the run id has more keys than were looked at. */
  complete: boolean;
}

/** A page of the same run id under another attempt. */
export interface AttemptLeg {
  slug: string;
  run: string;
  attempt: number;
}

export class Store {
  constructor(
    private readonly bucket: ReadOnlyBucket,
    private readonly cache: MetaCache,
    private readonly now: number,
    /** The origin run.json may link to. */
    private readonly forge: string,
  ) {}

  /** Read and validate one run.json (or index entry), at most one `get`. */
  async readMeta(key: string, expect: Partial<RunRef>): Promise<MetaResult> {
    const cached = this.cache.get(key, this.now);
    if (cached === null) return { status: "invalid" };
    if (cached !== undefined) return { status: "ok", meta: cached };
    const object = await this.bucket.get(key);
    if (!object) return { status: "missing" };
    let meta: RunMeta | undefined;
    if (object.size > MAX_RUN_JSON_BYTES) {
      await object.body.cancel();
    } else {
      meta = parseRunMeta(await object.text(), expect, this.forge);
    }
    this.cache.set(key, meta ?? null, this.now);
    return meta ? { status: "ok", meta } : { status: "invalid" };
  }

  async readIndexEntry(ref: IndexEntryRef): Promise<MetaResult> {
    return this.readMeta(ref.key, { slug: ref.slug, run: ref.run });
  }

  async exists(key: string): Promise<boolean> {
    return (await this.bucket.head(key)) !== null;
  }

  /** The names one level below `prefix`, following at most `pages` list calls. */
  async listNames(prefix: string, pages: number): Promise<ListedNames> {
    const names: string[] = [];
    let cursor: string | undefined;
    for (let call = 0; call < pages; call++) {
      const listing = await this.bucket.list(cursor ? { prefix, delimiter: "/", cursor } : { prefix, delimiter: "/" });
      for (const p of listing.delimitedPrefixes) names.push(lastSegment(p));
      if (!listing.truncated || !listing.cursor) return { names, complete: true };
      cursor = listing.cursor;
    }
    return { names, complete: false };
  }

  /** Every `pr-<n>` and `manual` scope with runs, newest pull request first. */
  async scopes(): Promise<ListedNames> {
    const listed = await this.listNames(RUNS_PREFIX, LIMITS.catalogueListPages);
    const scopes = listed.names.filter(isScope);
    scopes.sort((a, b) => scopeOrder(b) - scopeOrder(a));
    return { names: scopes, complete: listed.complete };
  }

  async workspaceSlugs(pages: number = LIMITS.catalogueListPages): Promise<ListedNames> {
    const listed = await this.listNames(WORKSPACE_INDEX_PREFIX, pages);
    return { names: listed.names.filter(isSlug).sort(), complete: listed.complete };
  }

  /**
   * Up to `want` keys under `prefix` (or a few more), following a cursor when
   * R2 returns a short page (it may, to save memory), within `calls` list
   * calls. Keys outside the grammar do not count. A page after the first asks
   * for as much as R2 gives, so that junk names sorting first do not use up
   * the calls.
   */
  private async listKeys(options: ListOptions, want: number, calls: number): Promise<{ keys: string[]; more: boolean }> {
    const keys: string[] = [];
    let cursor: string | undefined;
    for (let call = 0; call < calls; call++) {
      const limit = call === 0 ? Math.min(1000, want) : 1000;
      // A cursor carries the position on its own; it replaces startAfter.
      const listing = await this.bucket.list(cursor ? { prefix: options.prefix, cursor, limit } : { ...options, limit });
      for (const o of listing.objects) if (parseRunKey(o.key) || parseIndexKey(o.key)) keys.push(o.key);
      if (!listing.truncated || !listing.cursor) return { keys, more: false };
      if (keys.length >= want) return { keys, more: true };
      cursor = listing.cursor;
    }
    return { keys, more: true };
  }

  /**
   * The newest runs across workspaces, each whole. Every job of a run stamps
   * its own `createdAt`, so the workspaces of one run sit at different places
   * in the merged index, with other runs between them. A run therefore takes
   * the place of its newest entry, and pages are cut between runs, in the
   * order (inverted time of that entry, run).
   *
   * Each workspace's index lists newest first, so one bounded list per
   * workspace and a merge give the next runs. What a run consists of comes
   * from its directory under `runs/`, not from the merge: that finds the
   * workspaces the merge did not reach, drops the ones whose pages have
   * expired, and on a later page tells a run's older entries from a run that
   * was not shown yet.
   */
  async home(after: HomeCursor | undefined): Promise<HomePage> {
    const want = LIMITS.homeEntries;
    const slugs = await this.workspaceSlugs(1);
    const merged = slugs.names.slice(0, LIMITS.homeWorkspaces);
    /** The oldest time every cut-off listing reached; what is older may be missing entries. */
    let horizon: string | undefined;
    let cut = false;
    const perWorkspace = await Promise.all(
      merged.map(async (slug) => {
        const prefix = `${WORKSPACE_INDEX_PREFIX}${slug}/`;
        // `<inv>` alone sorts before every entry with that time.
        const listed = await this.listKeys(after ? { prefix, startAfter: `${prefix}${after.inv}` } : { prefix }, want, 2);
        const refs = listed.keys.map(parseIndexKey).filter((e): e is IndexEntryRef => e !== undefined && e.slug === slug);
        const last = refs[refs.length - 1];
        if (listed.more) cut = true;
        if (listed.more && last && (horizon === undefined || last.inv < horizon)) horizon = last.inv;
        return refs;
      }),
    );

    // The newest entry of each workspace of each run, and where the run sorts.
    const candidates = new Map<string, HomeCandidate>();
    for (const entry of perWorkspace.flat()) {
      let c = candidates.get(entry.run);
      if (!c) candidates.set(entry.run, (c = { run: entry.run, inv: entry.inv, entries: new Map() }));
      if (entry.inv < c.inv) c.inv = entry.inv;
      const known = c.entries.get(entry.slug);
      if (!known || entry.inv < known.inv) c.entries.set(entry.slug, entry);
    }
    const ordered = [...candidates.values()].filter((c) => !after || comparePlaces(c, after) > 0).sort(comparePlaces);
    // Past the horizon a listing not read to its end could still hold a newer run.
    const sure = horizon === undefined ? ordered : ordered.filter((c) => c.inv < horizon!);
    const usable = sure.length > 0 ? sure : ordered;

    const page: HomeCandidate[] = [];
    let reads = 0;
    for (const c of usable) {
      if (page.length > 0 && reads + c.entries.size > want) break;
      page.push(c);
      reads += c.entries.size;
    }

    let skipped = 0;
    const found = await Promise.all(
      page.map(async (c) => {
        const metas: RunMeta[] = [];
        for (const result of await Promise.all([...c.entries.values()].map((ref) => this.readIndexEntry(ref)))) {
          if (result.status === "ok") metas.push(result.meta);
          else if (result.status === "invalid") skipped++;
        }
        // One place, unless a workflow planned several commits or pull requests.
        const places = new Map(metas.map((m) => [`${m.scope}/${m.sha}`, m]));
        return Promise.all(
          [...places.values()].map(async ({ scope, sha, run }) => ({
            scope,
            sha,
            run,
            metas: new Map(metas.filter((m) => m.scope === scope && m.sha === sha).map((m) => [m.slug, m])),
            present: await this.listNames(`${RUNS_PREFIX}${scope}/${sha}/${run}/`, 1),
          })),
        );
      }),
    );

    const mergedSlugs = new Set(merged);
    let budget = LIMITS.homeExtraReads;
    const runs = await Promise.all(
      found.map(async (places, i) => {
        const resolved = await Promise.all(
          places.map(async ({ scope, sha, run, metas, present }): Promise<HomeRun> => {
            const names = new Set(present.names.filter(isSlug));
            // A listing cut short says nothing about the workspaces it left out.
            if (!present.complete) for (const slug of metas.keys()) names.add(slug);
            // Merged workspaces first: they decide whether the run was shown already.
            const extra = [...names].filter((s) => !metas.has(s)).sort((a, b) => Number(mergedSlugs.has(b)) - Number(mergedSlugs.has(a)));
            const reading = new Set(extra.slice(0, Math.max(0, budget)));
            budget -= reading.size;
            const legs = await Promise.all(
              [...names].sort().map(async (slug): Promise<HomeRun["legs"][number]> => {
                const meta = metas.get(slug);
                if (meta) return { slug, result: { status: "ok", meta } };
                if (!reading.has(slug)) return { slug, result: { status: "unread" } };
                const ref = { scope, sha, run, slug };
                return { slug, result: await this.readMeta(runKey(ref, "run.json"), ref) };
              }),
            );
            return { scope, sha, run, legs };
          }),
        );
        // The entries the merge gave for the run all lie after the cursor.
        const others = new Set(merged.filter((slug) => !page[i]!.entries.has(slug)));
        if (after && (await this.shownBefore(resolved, after, others))) return [];
        return resolved.filter((r) => r.legs.length > 0);
      }),
    );

    const last = page[page.length - 1];
    const more = cut || page.length < ordered.length;
    return {
      runs: runs.flat(),
      skipped,
      workspaces: slugs.names.length,
      merged: merged.length,
      next: more && last ? formatHomeCursor(last) : undefined,
    };
  }

  /**
   * Whether an earlier home page showed this run: another merged workspace of
   * it has an index entry above the cursor. The entry itself is looked up,
   * since without it (expired, never uploaded) no page had put the run there.
   */
  private async shownBefore(places: readonly HomeRun[], after: HomeCursor, merged: ReadonlySet<string>): Promise<boolean> {
    for (const { run, legs } of places) {
      for (const { slug, result } of legs) {
        if (result.status !== "ok" || result.meta.createdMs === undefined || !merged.has(slug)) continue;
        const inv = epochMsToInv(result.meta.createdMs);
        if (inv === undefined || comparePlaces({ inv, run }, after) > 0) continue;
        if (await this.exists(`${WORKSPACE_INDEX_PREFIX}${slug}/${inv}-${run}.json`)) return true;
      }
    }
    return false;
  }

  /**
   * The runs of one scope (optionally one commit), newest run first, from a
   * bounded listing of its keys; only the requested page reads run.json.
   */
  async scope(scope: string, sha: string | undefined, pageNumber: number): Promise<ScopePage> {
    const prefix = `${RUNS_PREFIX}${scope}/${sha ? `${sha}/` : ""}`;
    const listed = await this.listKeys({ prefix }, 1000 * LIMITS.scopeListPages, LIMITS.scopeListPages);
    const runs = new Map<string, { sha: string; run: string; meta: Set<string>; report: Set<string> }>();
    for (const key of listed.keys) {
      const ref = parseRunKey(key);
      if (!ref || ref.scope !== scope || (sha && ref.sha !== sha)) continue;
      const id = `${ref.sha}/${ref.run}`;
      let run = runs.get(id);
      if (!run) runs.set(id, (run = { sha: ref.sha, run: ref.run, meta: new Set(), report: new Set() }));
      (ref.file === "run.json" ? run.meta : run.report).add(ref.slug);
    }
    const ordered: ScopeRun[] = [...runs.values()]
      .map((r) => ({
        sha: r.sha,
        run: r.run,
        withMeta: [...r.meta].sort(),
        reportOnly: [...r.report].filter((s) => !r.meta.has(s)).sort(),
      }))
      .sort((a, b) => compareRunsNewestFirst(a.run, b.run) || (a.sha < b.sha ? -1 : a.sha > b.sha ? 1 : 0));

    const commits = new Map<string, { sha: string; runs: number; workspaces: number }>();
    for (const r of ordered) {
      const c = commits.get(r.sha) ?? { sha: r.sha, runs: 0, workspaces: 0 };
      c.runs += 1;
      c.workspaces += r.withMeta.length + r.reportOnly.length;
      commits.set(r.sha, c);
    }

    const pages = paginate(ordered);
    const current = pages[pageNumber - 1] ?? [];
    let budget = LIMITS.scopePageReads;
    const withResults = await Promise.all(
      current.map(async (run) => {
        const slugs = run.withMeta.slice(0, Math.max(0, budget));
        budget -= slugs.length;
        const results = await Promise.all(
          slugs.map(async (slug) => {
            const ref = { scope, sha: run.sha, run: run.run, slug };
            return { slug, result: await this.readMeta(`${RUNS_PREFIX}${scope}/${run.sha}/${run.run}/${slug}/run.json`, ref) };
          }),
        );
        return { run, results };
      }),
    );
    return { runs: withResults, commits: [...commits.values()], pages: Math.max(1, pages.length), complete: !listed.more };
  }

  /**
   * The run an index entry points to, or undefined when its report is gone:
   * `index/` can outlive `runs/`, and a link to nothing helps nobody.
   */
  private async liveIndexEntry(ref: IndexEntryRef): Promise<RunMeta | "invalid" | undefined> {
    const result = await this.readIndexEntry(ref);
    if (result.status !== "ok") return result.status === "invalid" ? "invalid" : undefined;
    return (await this.exists(runKey(result.meta, "index.html"))) ? result.meta : undefined;
  }

  /** One page of a workspace's history, newest first, with an R2 cursor for the next. */
  async workspace(slug: string, cursor: string | undefined): Promise<WorkspacePage> {
    const prefix = `${WORKSPACE_INDEX_PREFIX}${slug}/`;
    const limit = LIMITS.workspacePage;
    const listing = await this.bucket.list(cursor ? { prefix, limit, cursor } : { prefix, limit });
    const refs = listing.objects
      .map((o) => parseIndexKey(o.key))
      .filter((e): e is IndexEntryRef => e !== undefined && e.slug === slug);
    const entries = await Promise.all(refs.map((ref) => this.liveIndexEntry(ref)));
    return {
      metas: entries.filter((e): e is RunMeta => e !== undefined && e !== "invalid"),
      skipped: entries.filter((e) => e === "invalid").length,
      next: listing.truncated ? listing.cursor : undefined,
    };
  }

  /** The workspaces of the same run. */
  async siblings(ref: RunRef): Promise<ListedNames> {
    const listed = await this.listNames(`${RUNS_PREFIX}${ref.scope}/${ref.sha}/${ref.run}/`, 1);
    return { names: listed.names.filter(isSlug).sort(), complete: listed.complete };
  }

  /**
   * Pages of the same run id under other attempts, newest attempt first.
   * "Re-run failed jobs" raises the attempt of the whole run but runs only
   * the failed jobs, so the pages of the others stay under an earlier one.
   */
  async otherAttempts(ref: RunRef): Promise<Attempts> {
    const { id } = splitRun(ref.run);
    const listed = await this.listKeys({ prefix: `${RUNS_PREFIX}${ref.scope}/${ref.sha}/${id}-` }, LIMITS.attemptKeys, LIMITS.attemptListPages);
    const legs: AttemptLeg[] = [];
    for (const key of listed.keys) {
      const other = parseRunKey(key);
      if (!other || other.file !== "index.html" || other.run === ref.run) continue;
      legs.push({ slug: other.slug, run: other.run, attempt: splitRun(other.run).attempt });
    }
    legs.sort((a, b) => b.attempt - a.attempt || (a.slug < b.slug ? -1 : 1));
    return { legs, complete: !listed.more };
  }

  /**
   * The newer and older run of the same workspace, found in its index by run
   * id (unique per workspace), within `neighbourListPages` list calls.
   */
  async neighbours(slug: string, run: string): Promise<Neighbours> {
    const prefix = `${WORKSPACE_INDEX_PREFIX}${slug}/`;
    const suffix = `-${run}.json`;
    let previous: string | undefined;
    let cursor: string | undefined;
    let found = false;
    let newerKey: string | undefined;
    let olderKey: string | undefined;
    let ended = false;
    for (let call = 0; call < LIMITS.neighbourListPages && olderKey === undefined; call++) {
      const listing = await this.bucket.list(cursor ? { prefix, cursor } : { prefix });
      for (const o of listing.objects) {
        if (!parseIndexKey(o.key)) continue;
        if (o.key.endsWith(suffix)) {
          // A workspace reported twice in one run may have left two entries.
          if (!found) newerKey = previous;
          found = true;
        } else if (found) {
          olderKey = o.key;
          break;
        } else {
          previous = o.key;
        }
      }
      if (!listing.truncated || !listing.cursor) {
        ended = true;
        break;
      }
      cursor = listing.cursor;
    }
    const read = async (key: string | undefined) => {
      const ref = key === undefined ? undefined : parseIndexKey(key);
      const live = ref ? await this.liveIndexEntry(ref) : undefined;
      return live === "invalid" ? undefined : live;
    };
    const [newer, older] = await Promise.all([read(newerKey), read(olderKey)]);
    return { newer, older, complete: ended || olderKey !== undefined };
  }
}

function scopeOrder(scope: string): number {
  return scope === "manual" ? Number.MAX_SAFE_INTEGER : Number(scope.slice(3));
}

/** Where a run stands on the home page: the inverted time of its newest entry, then its name. */
export interface HomeCursor {
  inv: string;
  run: string;
}

interface HomeCandidate extends HomeCursor {
  /** The run's newest entry per workspace. */
  entries: Map<string, IndexEntryRef>;
}

/** Newest first. The run settles ties, so the order is total. */
function comparePlaces(a: HomeCursor, b: HomeCursor): number {
  if (a.inv !== b.inv) return a.inv < b.inv ? -1 : 1;
  return a.run < b.run ? -1 : a.run > b.run ? 1 : 0;
}

/** Where the home page continues: the last run considered, written `<inv>~<run>`. */
export function formatHomeCursor(place: HomeCursor): string {
  return `${place.inv}~${place.run}`;
}

export function parseHomeCursor(value: string): HomeCursor | undefined {
  const parts = value.split("~");
  if (parts.length !== 2) return undefined;
  const [inv, run] = parts as [string, string];
  return isInv(inv) && isRun(run) ? { inv, run } : undefined;
}

/** Split runs into pages of at most `scopePageRuns` runs and `scopePageReads` reads (one run at least). */
function paginate(runs: readonly ScopeRun[]): ScopeRun[][] {
  const pages: ScopeRun[][] = [];
  let page: ScopeRun[] = [];
  let reads = 0;
  for (const run of runs) {
    const cost = run.withMeta.length;
    if (page.length > 0 && (page.length >= LIMITS.scopePageRuns || reads + cost > LIMITS.scopePageReads)) {
      pages.push(page);
      page = [];
      reads = 0;
    }
    page.push(run);
    reads += cost;
  }
  if (page.length > 0) pages.push(page);
  return pages;
}
