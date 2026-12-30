/**
 * Everything the views ask of the bucket, each with a fixed upper bound on the
 * number of R2 calls (see limits.ts). Keys that do not match the layout
 * grammar are skipped, never followed.
 */
import type { ListOptions, ReadOnlyBucket } from "./env";
import {
  compareRunsNewestFirst,
  isInv,
  isRun,
  isScope,
  isSlug,
  lastSegment,
  parseIndexKey,
  parseRunKey,
  RUNS_PREFIX,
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

export interface HomePage {
  entries: { ref: IndexEntryRef; result: MetaResult }[];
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
  entries: { ref: IndexEntryRef; result: MetaResult }[];
  next: string | undefined;
}

export interface Neighbours {
  newer?: { ref: IndexEntryRef; result: MetaResult };
  older?: { ref: IndexEntryRef; result: MetaResult };
  /** False when the search stopped at its limit, so a missing link proves nothing. */
  complete: boolean;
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
   * The newest index entries across workspaces. Each workspace's index lists
   * newest first, so the newest `homeEntries` overall are among the newest
   * `homeEntries` of each: one bounded list per workspace, then a merge.
   * Entries are ordered by (inverted time, slug, key), a total order the
   * listing can resume from exactly, so a page boundary between workspaces of
   * the same run (which share a timestamp) drops nothing.
   */
  async home(after: HomeCursor | undefined): Promise<HomePage> {
    const want = LIMITS.homeEntries;
    const slugs = await this.workspaceSlugs(1);
    const merged = slugs.names.slice(0, LIMITS.homeWorkspaces);
    let more = false;
    const perWorkspace = await Promise.all(
      merged.map(async (slug) => {
        const prefix = `${WORKSPACE_INDEX_PREFIX}${slug}/`;
        const startAfter = homeStartAfter(prefix, slug, after);
        const options: ListOptions = startAfter === undefined ? { prefix } : { prefix, startAfter };
        const listed = await this.listKeys(options, want, 2);
        if (listed.more) more = true;
        return listed.keys.map(parseIndexKey).filter((e): e is IndexEntryRef => e !== undefined && e.slug === slug);
      }),
    );
    const all = perWorkspace.flat().sort(compareEntries);
    const page = all.slice(0, want);
    if (all.length > want) more = true;
    const entries = await Promise.all(page.map(async (ref) => ({ ref, result: await this.readIndexEntry(ref) })));
    const last = page[page.length - 1];
    return {
      entries,
      workspaces: slugs.names.length,
      merged: merged.length,
      next: more && last ? formatHomeCursor(last) : undefined,
    };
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

  /** One page of a workspace's history, newest first, with an R2 cursor for the next. */
  async workspace(slug: string, cursor: string | undefined): Promise<WorkspacePage> {
    const prefix = `${WORKSPACE_INDEX_PREFIX}${slug}/`;
    const limit = LIMITS.workspacePage;
    const listing = await this.bucket.list(cursor ? { prefix, limit, cursor } : { prefix, limit });
    const refs = listing.objects
      .map((o) => parseIndexKey(o.key))
      .filter((e): e is IndexEntryRef => e !== undefined && e.slug === slug);
    const entries = await Promise.all(refs.map(async (ref) => ({ ref, result: await this.readIndexEntry(ref) })));
    return { entries, next: listing.truncated ? listing.cursor : undefined };
  }

  /** The workspaces of the same run. */
  async siblings(ref: RunRef): Promise<ListedNames> {
    const listed = await this.listNames(`${RUNS_PREFIX}${ref.scope}/${ref.sha}/${ref.run}/`, 1);
    return { names: listed.names.filter(isSlug).sort(), complete: listed.complete };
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
        if (found) {
          olderKey = o.key;
          break;
        }
        if (o.key.endsWith(suffix)) {
          found = true;
          newerKey = previous;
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
      return ref ? { ref, result: await this.readIndexEntry(ref) } : undefined;
    };
    const [newer, older] = await Promise.all([read(newerKey), read(olderKey)]);
    return { newer, older, complete: ended || olderKey !== undefined };
  }
}

function scopeOrder(scope: string): number {
  return scope === "manual" ? Number.MAX_SAFE_INTEGER : Number(scope.slice(3));
}

/** Newest first: smaller inverted timestamp, then slug, then key (the listing order within a workspace). */
function compareEntries(a: IndexEntryRef, b: IndexEntryRef): number {
  if (a.inv !== b.inv) return a.inv < b.inv ? -1 : 1;
  if (a.slug !== b.slug) return a.slug < b.slug ? -1 : 1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

/** Where the home page continues: the last entry shown, written `<inv>~<run>~<slug>`. */
export interface HomeCursor {
  inv: string;
  run: string;
  slug: string;
}

export function formatHomeCursor(entry: IndexEntryRef): string {
  return `${entry.inv}~${entry.run}~${entry.slug}`;
}

export function parseHomeCursor(value: string): HomeCursor | undefined {
  const parts = value.split("~");
  if (parts.length !== 3) return undefined;
  const [inv, run, slug] = parts as [string, string, string];
  return isInv(inv) && isRun(run) && isSlug(slug) ? { inv, run, slug } : undefined;
}

/**
 * Where a workspace's listing resumes after `after` in the merge order.
 * Index keys are `<inv>-<run>.json` and "." sorts after "-", so `<inv>.` is
 * past every entry with that timestamp, while `<inv>` comes before all of them.
 */
function homeStartAfter(prefix: string, slug: string, after: HomeCursor | undefined): string | undefined {
  if (!after) return undefined;
  if (slug < after.slug) return `${prefix}${after.inv}.`;
  if (slug > after.slug) return `${prefix}${after.inv}`;
  return `${prefix}${after.inv}-${after.run}.json`;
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
