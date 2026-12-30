/**
 * The home page followed to its end over small random buckets, with `LIMITS`
 * shrunk so that every budget runs out within a few keys, and checked against
 * an answer worked out from the whole bucket at once: no run is lost, runs
 * come newest first, every malformed entry is counted, and no page makes more
 * R2 calls than its bound.
 *
 * Each bucket comes from its seed alone, and a failure names the seed. To run
 * one again, put it in `ONLY`.
 */
import { afterEach, expect, it } from "vitest";
import { comparePlaces, parseHomeCursor, type HomeCursor, type Place } from "../src/home-cursor";
import { parseIndexKey, parseRunKey } from "../src/layout";
import { LIMITS } from "../src/limits";
import { MetaCache, Store, type HomePage } from "../src/store";
import { addRun, at, FakeBucket, inv, random, SHA_A, SHA_B, type RunSpec } from "./fake-bucket";

const ONLY: number | undefined = undefined;
const GROUPS = 20;
const SEEDS_PER_GROUP = 300;

const ORIGINAL = { ...LIMITS };
type Limits = { -readonly [K in keyof typeof LIMITS]: number };
const setLimits = (limits: Partial<Limits>) => Object.assign(LIMITS as Limits, limits);

afterEach(() => setLimits(ORIGINAL));

const WORKSPACES = ["a", "b", "c", "d", "e", "f", "g"];

/** Limits that keep the relations limits.ts states between them, and a bucket. */
function generate(seed: number): { limits: Partial<Limits>; bucket: FakeBucket } {
  const next = random(seed);
  const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
  const pick = <T>(from: readonly T[]): T => from[int(0, from.length - 1)]!;

  const homeWorkspaces = int(1, 5);
  const homeCarried = int(0, 4);
  // Enough to find all it can merge from one name a call.
  const homeNameCalls = homeWorkspaces + int(0, 2);
  const limits = {
    homeEntries: int(1, 5),
    homeWorkspaces,
    homeCarried,
    homeNameCalls,
    // Two lists for each index at least, so that a page gets past the one junk key a time has below.
    homeListCalls: homeNameCalls + 2 * homeWorkspaces + int(0, 3),
    homeListRounds: int(3, 5),
    homeCalls: homeCarried + 2 * homeWorkspaces,
  };

  const bucket = new FakeBucket();
  bucket.shortPages = pick([undefined, undefined, 1, 2, 3]);
  const slugs = WORKSPACES.slice(0, int(1, WORKSPACES.length));
  // Few times and few run ids, so that ties, and one run id under several pull requests, are common.
  const times = int(2, 25);
  const ids = int(1, 12);
  for (let n = int(1, 14); n > 0; n--) {
    const place = { scope: pick(["pr-1", "pr-2", "pr-3", "manual"]), sha: pick([SHA_A, SHA_B]), run: `${int(1, ids)}-1` };
    const start = int(0, times);
    const spread = pick([0, 0, 2, times]);
    const expired = next() < 0.1;
    for (const slug of slugs) {
      if (next() < 0.3) continue;
      // Now and then a workspace is reported again and again in one run.
      for (let reports = next() < 0.05 ? int(2, 12) : 1; reports > 0; reports--) {
        const gone = expired || next() < 0.1;
        const spec: RunSpec = { ...place, slug, createdAt: at(start + int(0, spread)), html: "x", noReport: gone, noMeta: expired || (gone && next() < 0.5) };
        addRun(bucket, spec);
      }
    }
  }
  for (const slug of slugs) {
    // Entries that say nothing, some under the run ids above.
    for (let k = int(-3, 3); k > 0; k--) {
      const key = `index/workspaces/${slug}/${inv(at(int(0, times)))}-${int(1, ids + 2)}-1.json`;
      if (!bucket.objects.has(key)) bucket.putText(key, "{}");
    }
    // At most one key outside the grammar at a time: enough of them may hide runs (README.md, "Limits").
    for (let k = int(-2, 2); k > 0; k--) {
      const time = inv(at(int(0, times)));
      if (![...bucket.objects.keys()].some((key) => key.startsWith(`index/workspaces/${slug}/${time}-`) && key.endsWith("junk"))) {
        bucket.putText(`index/workspaces/${slug}/${time}-${pick(["0", "5", "z"])}junk`, "x");
      }
    }
  }
  // Names outside the grammar that sort first, as many as the calls for names get past.
  const spare = (homeNameCalls + 1) * (bucket.shortPages ?? 5) - homeWorkspaces;
  for (let k = int(0, Math.max(0, spare)); k > 0; k--) bucket.putText(`index/workspaces/-junk${k}/x`, "x");
  return { limits, bucket };
}

interface Expected {
  /** Every run an index entry of a merged workspace names, at the newest of those entries. */
  named: Map<string, Place>;
  /** The workspaces each run has a page for. */
  pages: Map<string, string[]>;
  /** Entries of merged workspaces that say nothing. */
  invalid: number;
}

/** What the home page has to show, from all keys of the bucket. */
function reference(bucket: FakeBucket): Expected {
  const entries = [...bucket.objects].flatMap(([key, bytes]) => {
    const ref = parseIndexKey(key);
    return ref ? [{ ...ref, record: JSON.parse(new TextDecoder().decode(bytes)) as { scope?: string; sha?: string } }] : [];
  });
  // Every workspace name counts, also one that holds nothing but junk.
  const names = new Set([...bucket.objects.keys()].filter((key) => key.startsWith("index/workspaces/")).map((key) => key.split("/")[2]!));
  const merged = new Set([...names].filter((name) => WORKSPACES.includes(name)).sort().slice(0, LIMITS.homeWorkspaces));
  const named = new Map<string, Place>();
  let invalid = 0;
  for (const { slug, inv, run, record } of entries) {
    if (!merged.has(slug)) continue;
    if (!record.scope) {
      invalid++;
      continue;
    }
    const id = `${record.scope}/${record.sha}/${run}`;
    const known = named.get(id);
    if (!known || inv < known.inv) named.set(id, { inv, run });
  }
  const pages = new Map<string, string[]>();
  for (const key of bucket.objects.keys()) {
    const ref = parseRunKey(key);
    if (ref?.file !== "index.html") continue;
    const id = `${ref.scope}/${ref.sha}/${ref.run}`;
    pages.set(id, [...(pages.get(id) ?? []), ref.slug]);
  }
  return { named, pages, invalid };
}

async function check(seed: number): Promise<void> {
  const { limits, bucket } = generate(seed);
  setLimits(limits);
  const bound = 1 + LIMITS.homeListCalls + LIMITS.homeCalls;
  const { named, pages, invalid } = reference(bucket);
  const failed = (what: string) => `seed ${seed}: ${what}`;

  const shown = new Set<string>();
  let last: Place | undefined;
  let skipped = 0;
  let linkFull = false;
  let after: HomeCursor | undefined;
  for (let page = 1; ; page++) {
    expect(page, failed("pages without an end")).toBeLessThan(500);
    bucket.resetCalls();
    const home: HomePage = await new Store(bucket, new MetaCache(), Date.parse(at(0)), "https://github.com").home(after);
    expect(bucket.total, failed(`R2 calls of page ${page}`)).toBeLessThanOrEqual(bound);
    skipped += home.skipped;
    for (const { scope, sha, run, legs, complete } of home.runs) {
      const id = `${scope}/${sha}/${run}`;
      const place = named.get(id);
      expect(place, failed(`${id} is shown, but no index entry names it`)).toBeDefined();
      // A listing cut short can't tell which pages are gone.
      if (complete) expect(legs.map((l) => l.slug), failed(`workspaces of ${id}`)).toEqual(pages.get(id)?.sort());
      // A run may come up again (README.md, "Limits"); it stands where it came up first.
      if (shown.has(id)) continue;
      shown.add(id);
      expect(last ? comparePlaces(last, place!) : 0, failed(`${id} comes after an older run`)).toBeLessThanOrEqual(0);
      last = place;
    }
    if (home.next === undefined) break;
    after = parseHomeCursor(home.next);
    expect(after, failed(`the link ${home.next} is refused`)).toBeDefined();
    linkFull ||= after!.carried.length === LIMITS.homeCarried;
  }
  const lost = [...named.keys()].filter((id) => pages.has(id) && !shown.has(id));
  expect(lost, failed("runs lost")).toEqual([]);
  // What a link had no room for is read, and counted, again.
  if (linkFull) expect(skipped, failed("malformed entries")).toBeGreaterThanOrEqual(invalid);
  else expect(skipped, failed("malformed entries")).toBe(invalid);
}

it.each(Array.from({ length: GROUPS }, (_, g) => [g * SEEDS_PER_GROUP + 1, (g + 1) * SEEDS_PER_GROUP]))(
  "shows every run of a random bucket in order and within the call bound: seeds %i to %i",
  async (from, to) => {
    for (let seed = from!; seed <= to!; seed++) if (ONLY === undefined || seed === ONLY) await check(seed);
  },
  60_000,
);
