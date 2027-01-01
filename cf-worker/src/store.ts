/**
 * Everything the views ask of the bucket, each with a fixed upper bound on the
 * number of R2 calls (see limits.ts). Keys that do not match the layout
 * grammar are skipped, never followed.
 */
import type { ListOptions, ReadOnlyBucket } from "./env";
import { comparePlaces, formatHomeCursor, nextInstant, placeOfJunk, type CarriedRun, type HomeCursor, type Place } from "./home-cursor";
import {
  compareRunsNewestFirst,
  epochMsToInv,
  INV_BASE,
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
  /** False when the run has more keys than were looked at, so workspaces may be missing. */
  complete: boolean;
}

export interface HomePage {
  runs: HomeRun[];
  /** Index entries that failed validation. */
  skipped: number;
  workspaces: number;
  /** False when there are more workspaces than that. */
  complete: boolean;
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

  /**
   * The workspaces `/` merges: one list call, and more only while a short page
   * or names outside the grammar leave it with fewer than it can merge.
   */
  private async homeWorkspaces(): Promise<ListedNames & { calls: number }> {
    const names: string[] = [];
    let cursor: string | undefined;
    let calls = 0;
    do {
      const listing = await this.bucket.list({ prefix: WORKSPACE_INDEX_PREFIX, delimiter: "/", ...(cursor && { cursor }) });
      calls++;
      names.push(...listing.delimitedPrefixes.map(lastSegment).filter(isSlug));
      cursor = listing.truncated ? listing.cursor : undefined;
    } while (cursor && names.length < LIMITS.homeWorkspaces && calls <= LIMITS.homeNameCalls);
    return { names: names.sort(), complete: !cursor, calls };
  }

  /** Every `pr-<n>` and `manual` scope with runs, newest pull request first. */
  async scopes(): Promise<ListedNames> {
    const listed = await this.listNames(RUNS_PREFIX, LIMITS.catalogueListPages);
    const scopes = listed.names.filter(isScope);
    scopes.sort((a, b) => scopeOrder(b) - scopeOrder(a));
    return { names: scopes, complete: listed.complete };
  }

  async workspaceSlugs(): Promise<ListedNames> {
    const listed = await this.listNames(WORKSPACE_INDEX_PREFIX, LIMITS.catalogueListPages);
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
   * The cursor carries the runs that reach past it (home-cursor.ts), but an
   * entry's key has only a run id and a time, and one run id can report for
   * several pull requests. So an entry is left out only when it was read, now
   * or for a newer page, and names a pull request, commit and run that was
   * shown. Each read comes out of the same budget as every other call.
   */
  async home(after: HomeCursor | undefined): Promise<HomePage> {
    const slugs = await this.homeWorkspaces();
    const merged = slugs.names.slice(0, LIMITS.homeWorkspaces);
    const mergedSlugs = new Set(merged);

    const seen = new SeenRuns();
    const carried = after?.carried ?? [];
    let calls = LIMITS.homeCalls - carried.length;
    // A cursor can say anything, so what was shown is what the entry on the newer page names.
    const confirming = Promise.all(
      carried.map(async (c) => {
        if (!mergedSlugs.has(c.slug)) return;
        const result = await this.readIndexEntry({ ...c, key: `${WORKSPACE_INDEX_PREFIX}${c.slug}/${c.inv}-${c.run}.json` });
        if (result.status === "ok") seen.show(result.meta, c);
      }),
    );
    const index = new MergedIndex(this.bucket, merged, after, 1 + LIMITS.homeListCalls - slugs.calls);
    // Entries of carried runs do not count towards the page, so as many more are listed.
    const listing = index.advance(LIMITS.homeEntries + carried.length);
    await Promise.all([confirming, listing]);

    const runs: HomeRun[] = [];
    let at: Place | undefined = after;
    // Once, unless all it found was junk, expired or shown before.
    while (runs.length === 0) {
      let next = nextRuns(index, at, seen);
      while (!next.full && (await index.advance(1000, next.reach))) next = nextRuns(index, at, seen);
      if (next.runs.length === 0) {
        // Nothing here but entries of runs already shown: go on from where the listings are complete.
        if (index.complete) {
          if (!at || comparePlaces(index.complete, at) > 0) at = index.complete;
          // With more junk in one millisecond than a page lists, go on from the next one. Only when this
          // page got nowhere, though: after some progress, the next page's lists may get past the junk.
          else if (after && comparePlaces(at, after) === 0) at = nextInstant(at);
        }
        break;
      }

      // A get for each entry, with calls kept to list every place named at the time the run stands at.
      // At most two for each merged workspace, so the first always fits.
      const batch: IndexEntryRef[] = [];
      let kept = 0;
      for (const { inv, reading } of next.runs) {
        const unread = reading.filter((e) => !seen.result(e));
        const ties = reading.filter((e) => e.inv === inv).length;
        if (batch.length + unread.length + kept + ties > calls) break;
        batch.push(...unread);
        kept += ties;
      }
      calls -= batch.length;
      await Promise.all(batch.map(async (e) => seen.read(e, await this.readIndexEntry(e))));

      // Up to the first entry not read, or not certain to come next, everything is known.
      const known: IndexEntryRef[] = [];
      let stop: Place | undefined;
      for (const e of next.pending) {
        if (!seen.result(e) || (index.complete && comparePlaces(e, index.complete) > 0)) {
          stop = e;
          break;
        }
        known.push(e);
      }

      // What those entries name, each at its newest entry, and a list for each while calls last.
      const places = newPlaces(known, stop, next.pending, seen);
      let count = 0;
      while (count < places.length) {
        let ties = count + 1;
        while (ties < places.length && comparePlaces(places[ties]!, places[count]!) === 0) ties++;
        if (ties > calls) break;
        count = ties;
      }
      if (count < places.length) stop = places[count];
      calls -= count;
      const listed = await Promise.all(places.slice(0, count).map((place) => this.listPlace(place)));

      for (const [i, place] of listed.entries()) {
        // The run whose other workspaces do not fit any more starts the next page, unless it is alone on this one.
        if (runs.length > 0 && place.missing.length > calls && comparePlaces(place, listed[i - 1]!) > 0) {
          stop = place;
          break;
        }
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
        // A workspace not listed, or without a readable time, may have an entry anywhere further down.
        let end = place.complete ? place.end : LAST_INV;
        for (const { slug, result } of legs) {
          if (!mergedSlugs.has(slug)) continue;
          const inv = (result.status === "ok" && result.meta.createdMs !== undefined && epochMsToInv(result.meta.createdMs)) || LAST_INV;
          if (inv > end) end = inv;
        }
        if (legs.length > 0) runs.push({ scope: place.scope, sha: place.sha, run: place.run, legs, complete: place.complete });
        seen.show(place, { slug: place.slug, inv: place.inv, run: place.run, until: place.inv, end });
      }

      const passed = known.filter((e) => !stop || comparePlaces(e, stop) < 0).pop();
      // No calls left to get past the next run: it starts the next page.
      if (!passed) break;
      at = { inv: passed.inv, run: passed.run };
    }

    const older = at ? seen.carried(index, at) : [];
    const more = index.complete !== undefined || index.sorted().some((e) => comparePlaces(e, at!) > 0 && !seen.covers(e));
    const next = at && more ? formatHomeCursor(at, older) : undefined;
    return {
      runs,
      // Without an older page, nothing else counts the entries read ahead.
      skipped: seen.invalid(next === undefined ? undefined : at, older),
      workspaces: slugs.names.length,
      complete: slugs.complete,
      merged: merged.length,
      next,
    };
  }

  /** What is in the directory of a run on the home page. */
  private async listPlace(place: NamedPlace): Promise<HomePlace> {
    const listing = await this.bucket.list({ prefix: `${RUNS_PREFIX}${place.scope}/${place.sha}/${place.run}/` });
    const pages = new Set<string>();
    for (const o of listing.objects) {
      const ref = parseRunKey(o.key);
      if (ref?.file === "index.html") pages.add(ref.slug);
    }
    // A listing cut short says nothing about the workspaces it left out.
    if (listing.truncated) for (const slug of place.metas.keys()) pages.add(slug);
    const names = [...pages].sort();
    return { ...place, names, missing: names.filter((slug) => !place.metas.has(slug)), complete: !listing.truncated };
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
    // Unlike on `/`, the cursor comes from the URL, and may be one R2 made for another workspace.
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

  /**
   * The run at the top of a workspace's history: the same keys in the same
   * order, with the same entries left out. Tried one at a time, because the
   * first nearly always has its report. Undefined when none of the first
   * `latestEntries` has.
   */
  async latest(slug: string): Promise<RunMeta | undefined> {
    const listed = await this.listKeys({ prefix: `${WORKSPACE_INDEX_PREFIX}${slug}/` }, LIMITS.latestEntries, LIMITS.latestListPages);
    for (const key of listed.keys.slice(0, LIMITS.latestEntries)) {
      const ref = parseIndexKey(key);
      const live = ref ? await this.liveIndexEntry(ref) : undefined;
      if (live && live !== "invalid") return live;
    }
    return undefined;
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

/** A run under one pull request and commit, at its newest index entry not shown yet. */
interface NamedPlace extends IndexEntryRef {
  scope: string;
  sha: string;
  /** Records the merge gave, by workspace. */
  metas: Map<string, RunMeta>;
  /** The time of the last entry known for it. */
  end: string;
}

/** The same with what its directory holds. */
interface HomePlace extends NamedPlace {
  /** Workspaces that have a page, and those of them the merge gave no record for. */
  names: string[];
  missing: string[];
  complete: boolean;
}

/** Entries the next page has to read, at the place of the newest: those of a run id, or one of a run id already shown. */
interface Candidate extends Place {
  reading: IndexEntryRef[];
}

const LAST_INV = String(INV_BASE);

const placeId = ({ scope, sha }: { scope: string; sha: string }) => `${scope}/${sha}`;

/** What one request knows of the index: the entries it read, and the runs shown on this page or, by its link, on newer ones. */
class SeenRuns {
  /** By the object the merged index holds: thousands are looked up, and their keys are slow to hash. */
  private readonly results = new Map<IndexEntryRef, MetaResult>();
  /** By run id, then by pull request and commit. */
  private readonly shown = new Map<string, { until: string; places: Map<string, CarriedRun> }>();

  read(entry: IndexEntryRef, result: MetaResult): void {
    this.results.set(entry, result);
  }

  result(entry: IndexEntryRef): MetaResult | undefined {
    return this.results.get(entry);
  }

  show(place: { scope: string; sha: string }, carried: CarriedRun): void {
    const run = this.shown.get(carried.run) ?? { until: carried.until, places: new Map<string, CarriedRun>() };
    if (carried.until > run.until) run.until = carried.until;
    run.places.set(placeId(place), carried);
    this.shown.set(carried.run, run);
  }

  hasRun(run: string): boolean {
    return this.shown.has(run);
  }

  /** Whether nothing is left to show for an entry: it leads nowhere, or what it names was shown. */
  covers(entry: IndexEntryRef): boolean {
    const run = this.shown.get(entry.run);
    if (run && entry.inv <= run.until) return true;
    const result = this.result(entry);
    if (!result) return false;
    return result.status !== "ok" || run?.places.has(placeId(result.meta)) === true;
  }

  /** The runs shown, each with the time up to which every entry of its run id is covered. */
  carried(index: MergedIndex, at: Place): CarriedRun[] {
    const { complete } = index;
    const covered = new Map<string, string>();
    const open = new Set(this.shown.keys());
    for (const e of index.sorted()) {
      if (!open.has(e.run) || comparePlaces(e, at) <= 0) continue;
      if ((complete && comparePlaces(e, complete) > 0) || !this.covers(e)) {
        open.delete(e.run);
        // Another workspace's entry of the same time does not vouch for this one.
        if (covered.get(e.run) === e.inv) covered.delete(e.run);
      } else covered.set(e.run, e.inv);
    }
    return [...this.shown].flatMap(([run, { until, places }]) => {
      const last = covered.get(run);
      const to = last !== undefined && last > until ? last : until;
      return [...places.values()].map((c) => ({ ...c, until: to < c.end ? to : c.end }));
    });
  }

  /** Entries that failed validation and that no older page reads again: all of them without `at`, where the older page starts. */
  invalid(at: Place | undefined, older: readonly CarriedRun[]): number {
    // The next page goes by the latest of the times its link gives for a run id.
    const until = new Map<string, string>();
    for (const c of older) if (c.until > (until.get(c.run) ?? "")) until.set(c.run, c.until);
    let count = 0;
    for (const [entry, result] of this.results) {
      if (result.status === "invalid" && (!at || comparePlaces(entry, at) <= 0 || entry.inv <= (until.get(entry.run) ?? ""))) count++;
    }
    return count;
  }
}

/** What the `known` entries name and was not shown yet, newest first, with every record read for it. */
function newPlaces(known: readonly IndexEntryRef[], stop: Place | undefined, pending: readonly IndexEntryRef[], seen: SeenRuns): NamedPlace[] {
  const places = new Map<string, NamedPlace>();
  const last = known[known.length - 1];
  for (const e of pending) {
    const result = seen.result(e);
    if (result?.status !== "ok" || seen.covers(e)) continue;
    const { scope, sha, slug } = result.meta;
    const id = `${placeId(result.meta)}/${e.run}`;
    let place = places.get(id);
    if (!place) {
      if (!last || comparePlaces(e, last) > 0 || (stop && comparePlaces(e, stop) >= 0)) continue;
      places.set(id, (place = { ...e, scope, sha, metas: new Map(), end: e.inv }));
    }
    // Newest first: a workspace reported twice shows its last report.
    if (!place.metas.has(slug)) place.metas.set(slug, result.meta);
    place.end = e.inv;
  }
  return [...places.values()];
}

/** The indexes of the merged workspaces, as far as they have been listed. */
class MergedIndex {
  private readonly parts: { prefix: string; cursor?: string; at: Place; more: boolean }[];
  private rounds: number = LIMITS.homeListRounds;
  /** With the time as a number: sorting thousands of these is most of the page's work. */
  private readonly entries: (IndexEntryRef & { time: number })[] = [];
  private inOrder = true;

  constructor(
    private readonly bucket: ReadOnlyBucket,
    slugs: readonly string[],
    private readonly after: Place | undefined,
    private calls: number,
  ) {
    this.parts = slugs.map((slug) => ({ prefix: `${WORKSPACE_INDEX_PREFIX}${slug}/`, at: after ?? { inv: "0".repeat(13), run: "" }, more: true }));
  }

  /** Every entry up to here has been listed; undefined when that is all of them. */
  get complete(): Place | undefined {
    return this.parts.reduce<Place | undefined>((min, p) => (p.more && (!min || comparePlaces(p.at, min) < 0) ? p.at : min), undefined);
  }

  /** Every entry listed so far, newest first; the workspace settles what the place does not. */
  sorted(): readonly IndexEntryRef[] {
    if (!this.inOrder) this.entries.sort((a, b) => a.time - b.time || comparePlaces(a, b) || (a.slug < b.slug ? -1 : 1));
    this.inOrder = true;
    return this.entries;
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
    this.inOrder = false;
    await Promise.all(
      behind.map(async (part) => {
        const { prefix, cursor } = part;
        const start = this.after && `${prefix}${this.after.inv}${this.after.run && `-${this.after.run}.json`}`;
        // A cursor carries the position on its own; it replaces startAfter.
        const listing = await this.bucket.list(cursor ? { prefix, cursor, limit } : start ? { prefix, startAfter: start, limit } : { prefix, limit });
        for (const o of listing.objects) {
          const ref = parseIndexKey(o.key);
          if (ref) this.entries.push({ ...ref, time: Number(ref.inv) });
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
 * What to read next after `at`, in order, as much as a page holds, out of
 * what no listing can still put a newer entry before; and all entries listed
 * after `at` that are not covered. `reach` is how far the listings have to go
 * to fill the page, as far as is known.
 */
function nextRuns(index: MergedIndex, at: Place | undefined, seen: SeenRuns): { runs: Candidate[]; pending: IndexEntryRef[]; full: boolean; reach: Place | undefined } {
  const pending = index.sorted().filter((e) => (!at || comparePlaces(e, at) > 0) && !seen.covers(e));
  const candidates: Candidate[] = [];
  const byRun = new Map<string, Candidate>();
  for (const e of pending) {
    const known = byRun.get(e.run);
    if (known) {
      if (known.reading.length < LIMITS.homeWorkspaces) known.reading.push(e);
      continue;
    }
    const candidate = { inv: e.inv, run: e.run, reading: [e] };
    candidates.push(candidate);
    // The entries of a run id that was shown most likely name what was shown, so each is read only when it is reached.
    if (!seen.hasRun(e.run)) byRun.set(e.run, candidate);
  }
  const { complete } = index;
  const runs: Candidate[] = [];
  let count = 0;
  let full = false;
  let reach: Place | undefined;
  for (const c of candidates) {
    const size = seen.hasRun(c.run) ? 0 : c.reading.length;
    if (count > 0 && count + size > LIMITS.homeEntries) {
      full = true;
      break;
    }
    count += size;
    reach = c;
    if (complete && comparePlaces(c, complete) > 0) continue;
    runs.push(c);
    if (count >= LIMITS.homeEntries) {
      full = true;
      break;
    }
  }
  // Full only if the page's last run is certain too.
  full &&= !complete || !reach || comparePlaces(reach, complete) <= 0;
  return { runs, pending, full, reach: count >= LIMITS.homeEntries || full ? reach : undefined };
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
