/**
 * Everything the views ask of the bucket, each with a fixed upper bound on the
 * number of R2 calls (see limits.ts). Keys that do not match the layout
 * grammar are skipped, never followed.
 */
import type { ListOptions, ReadOnlyBucket } from "./env";
import { accountFor, comparePlaces, formatHomeCursor, isCarried, nextInstant, placeOfJunk, type CarriedRun, type HomeCursor, type Place } from "./home-cursor";
import {
  compareRunsNewestFirst,
  epochMsToInv,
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
   * workspaces the merge did not reach and drops the ones whose pages have
   * expired.
   *
   * The older entries of a run come up again after the page that showed it.
   * They are told from a run that was not shown yet by the cursor, which
   * carries the runs that reach past it (home-cursor.ts), so they are out of
   * the way before the page is filled.
   */
  async home(after: HomeCursor | undefined): Promise<HomePage> {
    const slugs = await this.workspaceSlugs(1);
    const merged = slugs.names.slice(0, LIMITS.homeWorkspaces);
    const mergedSlugs = new Set(merged);

    let calls = LIMITS.homeCalls - (after?.carried.length ?? 0);
    const carried = new Map<string, CarriedRun>();
    // A cursor can say anything, so a run is only taken for shown when its entry on a newer page is there.
    const confirming = Promise.all(
      (after?.carried ?? []).map(async (c) => {
        const key = `${WORKSPACE_INDEX_PREFIX}${c.slug}/${c.inv}-${c.run}.json`;
        if (mergedSlugs.has(c.slug) && (await this.exists(key))) carried.set(c.run, c);
      }),
    );
    const index = new MergedIndex(this.bucket, merged, after);
    // Entries of carried runs do not count towards the page, so as many more are listed.
    const listing = index.advance(LIMITS.homeEntries + (after?.carried.length ?? 0));
    await Promise.all([confirming, listing]);

    const runs: HomeRun[] = [];
    let skipped = 0;
    let at: Place | undefined = after;
    let waiting = 0;
    // Once, unless all it found was junk or expired.
    while (runs.length === 0) {
      let next = nextRuns(index, at, carried);
      while (!next.full && (await index.advance(1000, next.reach))) next = nextRuns(index, at, carried);
      waiting = next.waiting;

      // A get for each entry, and at most a list for each place those name.
      const batch: Candidate[] = [];
      let entries = 0;
      for (const c of next.runs) {
        if (2 * (entries + c.reading.length) > calls) break;
        batch.push(c);
        entries += c.reading.length;
      }
      if (batch.length === 0) {
        // Nothing here but entries of runs already shown: go on from where the listings are complete.
        if (next.runs.length === 0 && index.complete) {
          // Or, with more junk in one millisecond than a page lists, from the next one.
          at = !at || comparePlaces(index.complete, at) > 0 ? index.complete : nextInstant(at);
        }
        break;
      }
      calls -= entries;
      const read = await Promise.all(batch.map((c) => this.readCandidate(c)));
      calls -= read.reduce((sum, r) => sum + r.places.length, 0);

      for (const [i, { places, invalid }] of read.entries()) {
        const c = batch[i]!;
        // The run whose other workspaces do not fit any more starts the next page, unless it is alone on this one.
        const missing = places.reduce((sum, p) => sum + p.missing.length, 0);
        if (i > 0 && missing > calls) {
          waiting += batch.length - i;
          break;
        }
        skipped += invalid;
        if (c.unread) waiting++;
        const times = new Set(c.reading.map((ref) => ref.inv));
        for (const place of places) {
          // Merged workspaces first: their times say which entries are still to come.
          place.missing.sort((a, b) => Number(mergedSlugs.has(b)) - Number(mergedSlugs.has(a)));
          const reading = new Set(place.missing.slice(0, calls));
          calls -= reading.size;
          const legs = await Promise.all(
            place.names.map(async (slug): Promise<HomeRun["legs"][number]> => {
              const meta = place.metas.get(slug);
              if (meta) return { slug, result: { status: "ok", meta } };
              if (!reading.has(slug)) return { slug, result: { status: "unread" } };
              const ref = { scope: place.scope, sha: place.sha, run: place.run, slug };
              return { slug, result: await this.readMeta(runKey(ref, "run.json"), ref) };
            }),
          );
          for (const { slug, result } of legs) {
            const inv = result.status === "ok" && mergedSlugs.has(slug) && result.meta.createdMs !== undefined ? epochMsToInv(result.meta.createdMs) : undefined;
            if (inv !== undefined) times.add(inv);
          }
          if (legs.length > 0) runs.push({ scope: place.scope, sha: place.sha, run: place.run, legs });
        }
        at = { inv: c.inv, run: c.run };
        carried.set(c.run, accountFor(carried.get(c.run), c, times, index.complete, c.unread));
      }
      waiting -= batch.length;
    }

    return {
      runs,
      skipped,
      workspaces: slugs.names.length,
      merged: merged.length,
      next: at && (waiting > 0 || index.complete) ? formatHomeCursor(at, carried.values()) : undefined,
    };
  }

  /** The records of a run's entries, and what is in the directory of each place they name. */
  private async readCandidate(c: Candidate): Promise<{ places: HomePlace[]; invalid: number }> {
    const results = await Promise.all(c.reading.map((ref) => this.readIndexEntry(ref)));
    // One place, unless a workflow planned several commits or pull requests.
    const places = new Map<string, Omit<HomePlace, "names" | "missing">>();
    for (const result of results) {
      if (result.status !== "ok") continue;
      const { scope, sha, run, slug } = result.meta;
      const id = `${scope}/${sha}`;
      let place = places.get(id);
      if (!place) places.set(id, (place = { scope, sha, run, metas: new Map() }));
      // Newest first: a workspace reported twice shows its last report.
      if (!place.metas.has(slug)) place.metas.set(slug, result.meta);
    }
    const listed = await Promise.all(
      [...places.values()].map(async (place): Promise<HomePlace> => {
        const prefix = `${RUNS_PREFIX}${place.scope}/${place.sha}/${place.run}/`;
        const listing = await this.bucket.list({ prefix });
        const pages = new Set<string>();
        for (const o of listing.objects) {
          const ref = parseRunKey(o.key);
          if (ref?.file === "index.html") pages.add(ref.slug);
        }
        // A listing cut short says nothing about the workspaces it left out.
        if (listing.truncated) for (const slug of place.metas.keys()) pages.add(slug);
        const names = [...pages].sort();
        return { ...place, names, missing: names.filter((slug) => !place.metas.has(slug)) };
      }),
    );
    return { places: listed, invalid: results.filter((r) => r.status === "invalid").length };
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

/** One commit's directory of a run on the home page. */
interface HomePlace {
  scope: string;
  sha: string;
  run: string;
  /** Records the merge gave, by workspace. */
  metas: Map<string, RunMeta>;
  /** Workspaces that have a page, and those of them the merge gave no record for. */
  names: string[];
  missing: string[];
}

/** A run the next page may show, at the place of its newest entry not accounted for. */
interface Candidate extends Place {
  slug: string;
  /** Its entries to read, newest first, and the newest one left out. */
  reading: IndexEntryRef[];
  unread: Place | undefined;
}

/** The indexes of the merged workspaces, as far as they have been listed. */
class MergedIndex {
  private readonly parts: { prefix: string; slug: string; cursor?: string; at: Place; more: boolean }[];
  private calls: number = LIMITS.homeListCalls;
  private rounds: number = LIMITS.homeListRounds;
  readonly entries: IndexEntryRef[] = [];

  constructor(
    private readonly bucket: ReadOnlyBucket,
    slugs: readonly string[],
    private readonly after: Place | undefined,
  ) {
    this.parts = slugs.map((slug) => ({ prefix: `${WORKSPACE_INDEX_PREFIX}${slug}/`, slug, at: after ?? { inv: "0".repeat(13), run: "" }, more: true }));
  }

  /** Every entry up to here has been listed; undefined when that is all of them. */
  get complete(): Place | undefined {
    return this.parts.reduce<Place | undefined>((min, p) => (p.more && (!min || comparePlaces(p.at, min) < 0) ? p.at : min), undefined);
  }

  /** List `limit` more keys of each workspace not listed as far as `reach` yet. False when there is nothing to list, or no call left for it. */
  async advance(limit: number, reach?: Place): Promise<boolean> {
    const behind = this.parts
      .filter((p) => p.more && (!reach || comparePlaces(p.at, reach) < 0))
      .sort((a, b) => comparePlaces(a.at, b.at))
      .slice(0, this.calls);
    if (behind.length === 0 || this.rounds === 0) return false;
    this.calls -= behind.length;
    this.rounds--;
    await Promise.all(
      behind.map(async (part) => {
        const { prefix, cursor } = part;
        const start = this.after && `${prefix}${this.after.inv}${this.after.run && `-${this.after.run}.json`}`;
        // A cursor carries the position on its own; it replaces startAfter.
        const listing = await this.bucket.list(cursor ? { prefix, cursor, limit } : start ? { prefix, startAfter: start, limit } : { prefix, limit });
        for (const o of listing.objects) {
          const ref = parseIndexKey(o.key);
          if (ref && ref.slug === part.slug) this.entries.push(ref);
        }
        const last = listing.objects[listing.objects.length - 1];
        const at = last ? (parseIndexKey(last.key) ?? placeOfJunk(last.key.slice(prefix.length))) : part.at;
        part.cursor = listing.cursor;
        // Without a place to go on from, only junk can follow.
        part.more = listing.truncated && listing.cursor !== undefined && at !== undefined;
        if (at && comparePlaces(at, part.at) > 0) part.at = at;
      }),
    );
    return true;
  }
}

/**
 * The next runs after `at`, in order, as many as a page holds, out of those
 * no listing can still put a newer entry before. `reach` is how far the
 * listings have to go to fill the page, as far as is known.
 */
function nextRuns(index: MergedIndex, at: Place | undefined, carried: ReadonlyMap<string, CarriedRun>): { runs: Candidate[]; full: boolean; waiting: number; reach: Place | undefined } {
  const entries = index.entries.filter((e) => (!at || comparePlaces(e, at) > 0) && !isCarried(carried.get(e.run), e.inv)).sort(comparePlaces);
  const byRun = new Map<string, IndexEntryRef[]>();
  for (const e of entries) {
    const known = byRun.get(e.run);
    if (known) known.push(e);
    else byRun.set(e.run, [e]);
  }
  const { complete } = index;
  const runs: Candidate[] = [];
  let count = 0;
  let full = false;
  let reach: Place | undefined;
  for (const [run, all] of byRun) {
    const reading = all.slice(0, LIMITS.homeWorkspaces);
    const { inv, slug } = reading[0]!;
    if (count > 0 && count + reading.length > LIMITS.homeEntries) {
      full = true;
      break;
    }
    count += reading.length;
    reach = { inv, run };
    if (complete && comparePlaces(reach, complete) > 0) continue;
    runs.push({ inv, run, slug, reading, unread: all[reading.length] });
    if (count >= LIMITS.homeEntries) {
      full = true;
      break;
    }
  }
  // Full only if the page's last run is certain too.
  full &&= !complete || !reach || comparePlaces(reach, complete) <= 0;
  return { runs, full, waiting: byRun.size, reach: count >= LIMITS.homeEntries || full ? reach : undefined };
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
