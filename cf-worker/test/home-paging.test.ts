/**
 * The home page followed from the newest run to the oldest, over buckets where
 * the jobs of different runs finish between each other. Whatever the bucket,
 * no run is lost and no page costs more than its bound; and unless a test says
 * otherwise, every run is shown once and no page is empty.
 */
import { describe, expect, it } from "vitest";
import { comparePlaces, formatHomeCursor, parseHomeCursor, placeOfJunk, type CarriedRun } from "../src/home-cursor";
import { createHandler } from "../src/index";
import { parseIndexKey } from "../src/layout";
import { LIMITS } from "../src/limits";
import { MAX_RUN_JSON_BYTES } from "../src/meta";
import { MetaCache, Store } from "../src/store";
import { addRun, at, FakeBucket, inv, random, runJson, SHA_A, SHA_B, SHA_C, type RunSpec } from "./fake-bucket";

const BOUND = 1 + LIMITS.homeListCalls + LIMITS.homeCalls;
const HOME = "https://plans.example.com/";
/** These tests are about paging; access.test.ts and handler-access.test.ts cover the Access check. */
const env = (bucket: FakeBucket) => ({ BUCKET: bucket, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" });

interface Page {
  /** `<scope>/<run>: <slugs>` of each card. */
  cards: string[];
  text: string;
  calls: number;
  /** What the link to the older page says. */
  after: string | undefined;
}

async function open(bucket: FakeBucket, after?: string, cache = new MetaCache()): Promise<Page> {
  bucket.resetCalls();
  const handle = createHandler({ now: () => Date.parse(at(0)), cache });
  const res = await handle(new Request(after === undefined ? HOME : `${HOME}?after=${encodeURIComponent(after)}`), env(bucket));
  expect(res.status).toBe(200);
  const text = await res.text();
  const cards = text
    .split('<section class="run"')
    .slice(1)
    .map((card) => {
      const views = [...card.matchAll(/href="\/view\/([^"]*)"/g)].map((m) => m[1]!.split("/"));
      // The note on a card cut short links to one of its workspaces again.
      return `${views[0]![0]}/${views[0]![2]}: ${[...new Set(views.map((v) => v[3]))].sort().join(" ")}`;
    });
  const older = /href="\/\?after=([^"]*)"/.exec(text)?.[1];
  return { cards, text, calls: bucket.total, after: older === undefined ? undefined : decodeURIComponent(older) };
}

async function walk(bucket: FakeBucket, limit = 400): Promise<Page[]> {
  const pages: Page[] = [];
  const links = new Set<string>();
  let after: string | undefined;
  do {
    expect(pages.length, "pages without an end").toBeLessThan(limit);
    const page = await open(bucket, after);
    expect(page.calls).toBeLessThanOrEqual(BOUND);
    expect(page.after?.length ?? 0).toBeLessThanOrEqual(LIMITS.homeCursorChars);
    pages.push(page);
    after = page.after;
    if (after !== undefined) {
      expect(links.has(after), `the link ${after} a second time`).toBe(false);
      links.add(after);
    }
  } while (after !== undefined);
  return pages;
}

const ws = (n: number) => `ws-${String(n).padStart(3, "0")}`;
const card = (run: string, slugs: string[], scope = "pr-1") => `${scope}/${run}: ${[...slugs].sort().join(" ")}`;
const emptyBeforeLast = (pages: Page[]) => pages.slice(0, -1).filter((p) => p.cards.length === 0).length;

/** The most entries of other runs that stand between the first and the last entry of one run, in the indexes `/` merges. */
function widest(bucket: FakeBucket): number {
  const slugs = [...new Set([...bucket.objects.keys()].filter((k) => k.startsWith("index/")).map((k) => k.split("/")[2]!))].sort();
  const merged = new Set(slugs.slice(0, LIMITS.homeWorkspaces));
  const runs = [...bucket.objects.keys()]
    .map(parseIndexKey)
    .filter((e) => e !== undefined && merged.has(e.slug))
    .sort((a, b) => comparePlaces(a!, b!))
    .map((e) => e!.run);
  const first = new Map<string, number>();
  const count = new Map<string, number>();
  let most = 0;
  runs.forEach((run, i) => {
    if (!first.has(run)) first.set(run, i);
    count.set(run, (count.get(run) ?? 0) + 1);
    most = Math.max(most, i + 1 - first.get(run)! - count.get(run)!);
  });
  return most;
}

/** Groups of `overlap` runs that start a second apart and go on until long after the last of them started, the groups ten hours apart. */
function overlapping(overlap: number, workspaces: number, runs: number): { bucket: FakeBucket; cards: string[] } {
  const bucket = new FakeBucket();
  const slugs = Array.from({ length: workspaces }, (_, w) => ws(w));
  const pace = Math.max(1 / 20, overlap / 20 / (workspaces - 1));
  const cards: string[] = [];
  for (let r = 0; r < runs; r++) {
    const start = Math.floor(r / overlap) * 600 + (r % overlap) / 60;
    const run = `${1000 + r}-1`;
    slugs.forEach((slug, w) => addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug, createdAt: at(start + w * pace), html: "x" }));
    cards.push(card(run, slugs));
  }
  return { bucket, cards: cards.reverse() };
}

/** Pages when every one but the last is as full as whole runs make it. */
const fewest = (runs: number, workspaces: number) => Math.ceil(runs / Math.max(1, Math.floor(LIMITS.homeEntries / workspaces)));

/** Whether a link names as many runs as it may, or has no room for one more of a `ws-000` workspace. */
function atLimit(after: string): boolean {
  const longest = `~${ws(0)}.${inv(at(0))}.9999-1.${inv(at(0))}.${inv(at(0))}`.length;
  return parseHomeCursor(after)!.carried.length === LIMITS.homeCarried || after.length + longest > LIMITS.homeCursorChars;
}

/** The runs of these cards. Where R2 returns short pages, a card may not list all its workspaces. */
const runsOf = (cards: string[]) => cards.map((c) => c.split(":")[0]!);

/** Every run is shown, and shown again only after a page whose link had no room left. */
function expectWhole(pages: Page[], cards: string[]): void {
  const shownOn = new Map<string, number>();
  pages.forEach((page, p) => {
    for (const c of runsOf(page.cards)) {
      const before = shownOn.get(c);
      if (before !== undefined) expect(pages.slice(before, p).some((q) => atLimit(q.after!)), `${c} on pages ${before} and ${p}`).toBe(true);
      shownOn.set(c, p);
    }
  });
  expect([...shownOn.keys()].sort()).toEqual(runsOf(cards).sort());
}

describe("runs that overlap", () => {
  const cases = [
    ...[45, 50, 55].map((overlap) => [overlap, 2] as const),
    ...[4, 5, 8].map((overlap) => [overlap, 15] as const),
    ...[4, 5].flatMap((overlap) => [21, 25, 30].map((workspaces) => [overlap, workspaces] as const)),
    ...[2, 3, 5].flatMap((overlap) => [60, 100, 130].map((workspaces) => [overlap, workspaces] as const)),
  ];

  it.each(cases)("are shown once each, newest first: %i at a time, %i workspaces", async (overlap, workspaces) => {
    const runs = overlap * 4;
    const { bucket, cards } = overlapping(overlap, workspaces, runs);
    expect(widest(bucket)).toBeGreaterThan(LIMITS.homeEntries);
    const pages = await walk(bucket);
    // Past the merged workspaces and the reads, a card has links without details, and is still whole.
    expect(pages.flatMap((p) => p.cards)).toEqual(cards);
    expect(emptyBeforeLast(pages)).toBe(0);
    expect(pages.length).toBeLessThanOrEqual(fewest(runs, workspaces) + 1);
  }, 60_000);

  /**
   * Runs of random size, start, length and choice of workspaces. Each goes on
   * while so many others start that more than a page of their entries lies
   * between its own, and some have a job that ended much later still.
   */
  function generated(seed: number): { bucket: FakeBucket; cards: string[]; largest: number } {
    const next = random(seed);
    const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
    const bucket = new FakeBucket();
    const all = [5, 8, 40, 130][seed % 4]!;
    const gap = [0.01, 1, 20][int(0, 2)]!;
    const others = Math.ceil((2 * LIMITS.homeEntries) / Math.min(all, LIMITS.homeWorkspaces)) + 1;
    const cards: string[] = [];
    let largest = 0;
    let start = 0;
    for (let r = others + int(15, 30); r > 0; r--) {
      const run = `${int(1, 9)}${100 + r}-${int(1, 2)}`;
      const scope = next() < 0.3 ? "manual" : `pr-${int(1, 3)}`;
      const slugs = Array.from({ length: all }, (_, w) => ws(w)).filter(() => next() < 0.8);
      if (slugs.length === 0) slugs.push(ws(0));
      const pace = (gap * others * (0.8 + next() * 0.4)) / slugs.length;
      slugs.forEach((slug, w) => {
        const late = next() < 0.02 ? int(100, 3000) : 0;
        addRun(bucket, { scope, sha: SHA_A, run, slug, createdAt: at(start + w * pace + late), html: "x" });
      });
      cards.push(card(run, slugs, scope));
      largest = Math.max(largest, slugs.length);
      start += next() * gap;
    }
    expect(widest(bucket), "entries of other runs inside one run").toBeGreaterThan(LIMITS.homeEntries);
    return { bucket, cards, largest };
  }

  it.each(Array.from({ length: 40 }, (_, i) => i + 1))("are shown once each: generated bucket %i", async (seed) => {
    const { bucket, cards, largest } = generated(seed);
    const pages = await walk(bucket);
    expect(pages.flatMap((p) => p.cards).sort()).toEqual([...cards].sort());
    expect(emptyBeforeLast(pages)).toBe(0);
    expect(pages.length).toBeLessThanOrEqual(fewest(cards.length, Math.min(largest, LIMITS.homeEntries)) + 1);
  }, 60_000);

  it.each([1, 2, 7, 100])("are never lost when R2 returns %i keys at a time, and repeated only past the link's limits", async (shortPages) => {
    // The large ones take thousands of pages of one key.
    for (const seed of shortPages < 7 ? [1, 4, 5, 8] : [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { bucket, cards } = generated(seed);
      bucket.shortPages = shortPages;
      expectWhole(await walk(bucket, 2000), cards);
    }
  }, 120_000);

  it("are shown once when the jobs of one span all the others", async () => {
    const bucket = new FakeBucket();
    const slugs = Array.from({ length: 130 }, (_, w) => ws(w));
    // A job every 100 minutes, and a run of one of the workspaces every 20.
    slugs.forEach((slug, w) => addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug, createdAt: at(w * 100) }));
    for (let r = 0; r < 650; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${1000 + r}-1`, slug: ws(r % 3), createdAt: at(r * 20 + 1) });
    const pages = await walk(bucket);
    const cards = pages.flatMap((p) => p.cards);
    expect(cards).toHaveLength(651);
    expect(new Set(cards).size).toBe(651);
    expect(cards).toContain(card("5-1", slugs));
    expect(emptyBeforeLast(pages)).toBe(0);
    expect(pages.length).toBeLessThanOrEqual(20);
  }, 60_000);

  it("are shown again, and not lost, when more are open at once than the link carries", async () => {
    const bucket = new FakeBucket();
    const open = LIMITS.homeCarried + 60;
    for (let r = 0; r < open; r++) {
      for (const [w, slug] of ["a", "b"].entries()) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${1000 + r}-1`, slug, createdAt: at(r + w * 10_000) });
    }
    const pages = await walk(bucket);
    const cards = pages.flatMap((p) => p.cards);
    expect(new Set(cards).size).toBe(open);
    expect(cards.length).toBeGreaterThan(open);
    expect(emptyBeforeLast(pages)).toBe(0);
  }, 60_000);
});

describe("one workflow run for several pull requests", () => {
  it("shows the one whose entries come up long after the other's", async () => {
    const bucket = new FakeBucket();
    // pr-1 reports "a" last and "z" first; between them, far from both, the same run reports pr-2.
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: "a", createdAt: at(10_000) });
    addRun(bucket, { scope: "pr-2", sha: SHA_B, run: "5-1", slug: "a", createdAt: at(5000) });
    addRun(bucket, { scope: "pr-2", sha: SHA_B, run: "5-1", slug: "z", createdAt: at(5000) });
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: "z", createdAt: at(-1) });
    for (let r = 0; r < 400; r++) addRun(bucket, { scope: "pr-3", sha: SHA_A, run: `${1000 + r}-1`, slug: r % 2 ? "a" : "z", createdAt: at(r * 24) });
    const cards = (await walk(bucket)).flatMap((p) => p.cards);
    expect(cards.filter((c) => c.includes("/5-1:"))).toEqual(["pr-1/5-1: a z", "pr-2/5-1: a z"]);
    expect(cards).toHaveLength(402);
  });

  it.each([undefined, 7, 1])("shows a hundred of them in one millisecond within the bound, %s keys at a time", async (shortPages) => {
    const bucket = new FakeBucket();
    const expected: string[] = [];
    // The most calls an entry can cost: each has to be read, and names a directory of its own.
    for (const run of ["7-1", "6-1", "5-1"]) {
      for (let w = 0; w < LIMITS.homeWorkspaces; w++) {
        addRun(bucket, { scope: `pr-${w + 1}`, sha: SHA_A, run, slug: ws(w), createdAt: at(0) });
        expected.push(`pr-${w + 1}/${run}`);
      }
    }
    bucket.shortPages = shortPages;
    const pages = await walk(bucket);
    expect(runsOf(pages.flatMap((p) => p.cards)).sort()).toEqual(expected.sort());
    // Even next to the longest link, which here names sixty entries that are there.
    const newest = inv(at(0));
    const crafted = Array.from({ length: LIMITS.homeCarried }, (_, w) => `~${ws(w)}.${newest}.5-1.${newest}`).join("");
    const page = await open(bucket, `${newest}~5-1${crafted}`);
    expect(page.calls).toBeLessThanOrEqual(BOUND);
    expect(page.cards.length).toBeGreaterThan(0);
  }, 60_000);

  it.each([undefined, 7, 1])("shows each of them once when their entries alternate, %s keys at a time", async (shortPages) => {
    const bucket = new FakeBucket();
    bucket.shortPages = shortPages;
    const expected: string[] = [];
    for (let r = 0; r < 60; r++) {
      const run = `${1000 + r}-1`;
      // The same minutes under both, in other workspaces.
      for (const [w, slug] of ["a", "b", "c"].entries()) {
        addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug, createdAt: at(r * 2 + w * 20) });
        addRun(bucket, { scope: "pr-2", sha: SHA_B, run, slug: `${slug}2`, createdAt: at(r * 2 + w * 20) });
      }
      expected.push(card(run, ["a", "b", "c"]), card(run, ["a2", "b2", "c2"], "pr-2"));
    }
    const pages = await walk(bucket);
    expectWhole(pages, expected);
    if (shortPages === undefined) expect(pages.flatMap((p) => p.cards).sort()).toEqual(expected.sort());
  }, 60_000);
});

describe("entries planted under the run id of an honest run", () => {
  const RUNS = 200;
  const honest = (r: number, slug: string): RunSpec => ({ scope: "pr-1", sha: SHA_A, run: `${1000 + r}-1`, slug, createdAt: at(r * 10 + (slug === "prod" ? 3 : 0)) });

  function victims(): { bucket: FakeBucket; cards: string[] } {
    const bucket = new FakeBucket();
    for (let r = 0; r < RUNS; r++) for (const slug of ["app", "prod"]) addRun(bucket, honest(r, slug));
    return { bucket, cards: Array.from({ length: RUNS }, (_, r) => card(`${1000 + r}-1`, ["app", "prod"])) };
  }

  it.each([
    [1, undefined],
    [60, undefined],
    [60, 7],
  ])("do not hide it when they name another pull request at its times: %i runs, %s keys at a time", async (planted, shortPages) => {
    const { bucket, cards } = victims();
    bucket.shortPages = shortPages;
    for (let k = 0; k < planted; k++) {
      const r = 50 + k;
      const evil = { scope: "pr-666", sha: SHA_C, run: `${1000 + r}-1` };
      addRun(bucket, { ...evil, slug: "evil", createdAt: at(100_000 + k) });
      for (const slug of ["app", "prod"]) addRun(bucket, { ...evil, slug, createdAt: honest(r, slug).createdAt, noIndex: true });
      cards.push(card(evil.run, ["app", "evil", "prod"], "pr-666"));
    }
    expect(runsOf((await walk(bucket)).flatMap((p) => p.cards)).sort()).toEqual(runsOf(cards).sort());
  }, 60_000);

  it("do not hide it when the entry is junk and its directory holds a record more", async () => {
    const { bucket, cards } = victims();
    for (let r = 50; r < 110; r++) {
      const run = `${1000 + r}-1`;
      bucket.putText(`index/workspaces/evil/${inv(at(100_000 + r))}-${run}.json`, "{}");
      bucket.putText(`runs/pr-1/${SHA_A}/${run}/evil/run.json`, JSON.stringify(runJson({ ...honest(r, "app"), slug: "evil" })));
    }
    expect((await walk(bucket)).flatMap((p) => p.cards).sort()).toEqual(cards.sort());
  });

  it("do not hide it when there are more of them than one run reads", async () => {
    const { bucket, cards } = victims();
    for (let k = 0; k < 350; k++) bucket.putText(`index/workspaces/evil/${inv(at(1003 + k / 100))}-1100-1.json`, "{}");
    expect((await walk(bucket)).flatMap((p) => p.cards).sort()).toEqual(cards.sort());
  });

  it("cannot vouch for it in a link when they name something else", async () => {
    const { bucket } = victims();
    addRun(bucket, { scope: "pr-666", sha: SHA_C, run: "1050-1", slug: "evil", createdAt: at(100_000) });
    const newest = inv(at(100_000));
    // Everything the honest run has is said to come later than what is accounted for.
    const { cards } = await open(bucket, `${inv(at(505))}~1-1~evil.${newest}.1050-1.${newest}.${inv(at(0))}`);
    expect(cards[0]).toBe("pr-1/1050-1: app prod");
  });
});

describe("a workspace reported twice in one run", () => {
  it("is on the home page once, with its last report", async () => {
    const bucket = new FakeBucket();
    const spec = { scope: "pr-1", sha: SHA_A, run: "5-1", slug: "a" };
    addRun(bucket, { ...spec, createdAt: at(0), sensitive: true });
    addRun(bucket, { ...spec, createdAt: at(50) });
    addRun(bucket, { ...spec, slug: "b", createdAt: at(100) });
    for (let r = 0; r < 60; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${1000 + r}-1`, slug: "a", createdAt: at(r - 40) });
    const pages = await walk(bucket);
    expect(pages.flatMap((p) => p.cards)).toHaveLength(61);
    expect(pages[0]!.cards[0]).toBe("pr-1/5-1: a b");
    expect(pages.map((p) => p.text).join("")).not.toContain("unmasked");
  });

  it("is there a second time when the first report is further down than the page looks", async () => {
    const bucket = new FakeBucket();
    const spec = { scope: "pr-1", sha: SHA_A, run: "5-1", slug: "a" };
    addRun(bucket, { ...spec, createdAt: at(0) });
    addRun(bucket, { ...spec, createdAt: at(100) });
    for (let r = 0; r < 60; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${1000 + r}-1`, slug: "a", createdAt: at(r + 20) });
    const cards = (await walk(bucket)).flatMap((p) => p.cards);
    expect(cards.filter((c) => c === "pr-1/5-1: a")).toHaveLength(2);
    expect(cards).toHaveLength(62);
  });
});

describe("entries that lead nowhere", () => {
  const honest = (bucket: FakeBucket, runs: number) => {
    for (let r = 0; r < runs; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug: "prod", createdAt: at(r) });
  };

  it("do not hide the runs older than them when they share one time", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 60);
    for (let k = 0; k < 40; k++) bucket.putText(`index/workspaces/prod/${inv(at(100))}-${9000 + k}-1.json`, "{}");
    const pages = await walk(bucket);
    expect(pages.flatMap((p) => p.cards)).toHaveLength(60);
    expect(emptyBeforeLast(pages)).toBe(0);
  });

  it("do not end the paging when there are more of them than a page reads", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 60);
    for (let k = 0; k < 1000; k++) bucket.putText(`index/workspaces/prod/${inv(at(100))}-${9000 + k}-1.json`, "{}");
    const pages = await walk(bucket);
    expect(pages.flatMap((p) => p.cards)).toHaveLength(60);
    // Every page reads over 200 of them before it gives up, and says so.
    expect(emptyBeforeLast(pages)).toBeLessThanOrEqual(5);
    expect(pages[0]!.text).toMatch(/2\d\d entries were skipped/);
  });

  const skipped = (pages: Page[]) => pages.map((p) => Number(/(\d+) entr(?:y was|ies were) skipped/.exec(p.text)?.[1] ?? 0));

  it("are counted on the last page when they were read ahead of the runs on it", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 1);
    // As many as a page takes under one run id, so they are read first and together, also the one older than the honest run.
    for (let k = 1; k < LIMITS.homeEntries; k++) bucket.putText(`index/workspaces/prod/${inv(at(k))}-9000-1.json`, "{}");
    bucket.putText(`index/workspaces/evil/${inv(at(-1))}-9000-1.json`, "{}");
    expect(skipped(await walk(bucket))).toEqual([LIMITS.homeEntries]);
  });

  it("are counted once when their run id has two pull requests in the link", async () => {
    const bucket = new FakeBucket();
    // The page ends among the runs of "x" and "y", with both of these going on after it: pr-1 longer than pr-2.
    const both = { sha: SHA_A, run: "5-1" };
    addRun(bucket, { ...both, scope: "pr-1", slug: "a", createdAt: at(1000) });
    addRun(bucket, { ...both, scope: "pr-2", slug: "b", createdAt: at(990) });
    for (let r = 0; r < 60; r++) addRun(bucket, { scope: "pr-3", sha: SHA_A, run: `${100 + r}-1`, slug: r % 2 ? "x" : "y", createdAt: at(900 + r) });
    addRun(bucket, { ...both, scope: "pr-2", slug: "c", createdAt: at(500) });
    bucket.putText(`index/workspaces/d/${inv(at(450))}-5-1.json`, "{}");
    addRun(bucket, { ...both, scope: "pr-1", slug: "e", createdAt: at(400) });
    const pages = await walk(bucket);
    expect(parseHomeCursor(pages[0]!.after!)!.carried).toHaveLength(2);
    expect(skipped(pages)).toEqual([1, 0]);
  });

  it("are counted again on a second visit, when the cache answers for them", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 3);
    bucket.putText(`index/workspaces/prod/${inv(at(1))}-9000-1.json`, "{}");
    bucket.putText(`index/workspaces/prod/${inv(at(-1))}-9001-1.json`, " ".repeat(MAX_RUN_JSON_BYTES + 1));
    const cache = new MetaCache();
    const first = await open(bucket, undefined, cache);
    const second = await open(bucket, undefined, cache);
    expect(bucket.calls.get).toBe(0);
    expect(skipped([first, second])).toEqual([2, 2]);
    expect(second.cards).toEqual(first.cards);
  });

  it("are not counted when they are deleted between the list and the read, and hide no older run", async () => {
    const bucket = new FakeBucket();
    honest(bucket, LIMITS.homeEntries + 3);
    bucket.putText(`index/workspaces/prod/${inv(at(1))}-9000-1.json`, "{}");
    // As many as a page reads at once, so that it has to go on past them.
    const gone = new Set([...bucket.objects.keys()].filter((k) => k.startsWith("index/")).sort().slice(0, LIMITS.homeEntries));
    const get = bucket.get.bind(bucket);
    bucket.get = async (key) => {
      if (gone.has(key)) bucket.objects.delete(key);
      return get(key);
    };
    const page = await open(bucket);
    expect([...gone].filter((k) => bucket.objects.has(k)), "listed, and gone when read").toEqual([]);
    expect(page.cards).toEqual(["102-1", "101-1", "100-1"].map((run) => card(run, ["prod"])));
    // Only the malformed one.
    expect(skipped([page])).toEqual([1]);
    expect(page.after).toBeUndefined();
  });

  it.each([1, 2, 3, 7])("do not take live runs of their millisecond with them when they have expired, %i keys at a time", async (shortPages) => {
    const bucket = new FakeBucket();
    bucket.shortPages = shortPages;
    // As many expired as a page lists, so that it ends where its lists do, and as many live.
    const each = LIMITS.homeListRounds * shortPages;
    for (let r = 0; r < 2 * each; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug: "prod", createdAt: at(0), noReport: r < each, noMeta: r < each });
    expect((await walk(bucket)).flatMap((p) => p.cards)).toEqual(Array.from({ length: each }, (_, r) => card(`${100 + each + r}-1`, ["prod"])));
  });

  it.each([
    ["before every time", (k: number) => `0000-junk${k}`],
    ["after a time", (k: number) => `${inv(at(30))}-zz${k}`],
    ["between times", (k: number) => `${inv(at(30)).slice(0, 9)}x${k}`],
    ["after every time", (k: number) => `z${k}`],
  ])("do not end the paging when they are outside the grammar, %s", async (_name, name) => {
    const bucket = new FakeBucket();
    honest(bucket, 60);
    for (let k = 0; k < 11_000; k++) bucket.putText(`index/workspaces/prod/${name(100_000 + k)}`, "x");
    const cards = (await walk(bucket)).flatMap((p) => p.cards);
    expect(cards).toHaveLength(60);
    expect(cards.at(-1)).toBe("pr-1/100-1: prod");
  }, 60_000);

  /** Keys a page lists of one workspace when `workspaces` of them hold it back alike: README.md ("Limits") states these. */
  const reach = (workspaces: number) => LIMITS.homeEntries + 1000 * (Math.min(LIMITS.homeListRounds, Math.floor(LIMITS.homeListCalls / workspaces)) - 1);

  it("hide the runs of their own millisecond from as many as the README states", () => {
    expect([reach(1), reach(100)]).toEqual([9040, 1040]);
  });

  it.each([
    [1, "one fewer than", -1],
    [1, "as many as", 0],
    [100, "one fewer than", -1],
    [100, "as many as", 0],
  ])("in %i workspaces, %s a page lists", async (workspaces, _name, more) => {
    const bucket = new FakeBucket();
    const slugs = Array.from({ length: workspaces }, (_, w) => ws(w));
    for (const slug of slugs) {
      for (const [run, minutes] of [["102-1", 60], ["101-1", 30], ["100-1", 0]] as const) addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug, createdAt: at(minutes) });
      for (let k = 0; k < reach(workspaces) + more; k++) bucket.putText(`index/workspaces/${slug}/${inv(at(30))}-0junk${100_000 + k}`, "x");
    }
    const shown = (await walk(bucket)).flatMap((p) => p.cards);
    expect(shown).toEqual(["102-1", "101-1", "100-1"].filter((run) => more < 0 || run !== "101-1").map((run) => card(run, slugs)));
  }, 120_000);

  it("do not hide the workspaces whose names sort after theirs", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 3);
    for (let k = 0; k < 2500; k++) bucket.putText(`index/workspaces/-junk${k}/x`, "x");
    const { cards, text, calls } = await open(bucket);
    expect(cards).toHaveLength(3);
    expect(text).not.toContain("This bucket has");
    expect(calls).toBeLessThanOrEqual(BOUND);
  });

  it("cannot raise the cost of a page with workspace names, one name at a time", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 3);
    // More names than the whole page has calls.
    for (let k = 0; k < BOUND + 100; k++) bucket.putText(`index/workspaces/-junk${k}/x`, "x");
    bucket.shortPages = 1;
    const { text, calls } = await open(bucket);
    expect(calls).toBeLessThanOrEqual(BOUND);
    expect(bucket.listed.filter((o) => o.delimiter)).toHaveLength(1 + LIMITS.homeNameCalls);
    expect(text).toContain("This bucket has 0+ workspaces");
  });

  it("gives a link that works when a listing comes back empty and cut", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 1);
    const list = bucket.list.bind(bucket);
    bucket.list = async (options) => (options.delimiter ? list(options) : { objects: [], delimitedPrefixes: [], truncated: true, cursor: "more" });
    const { after } = await open(bucket);
    expect(parseHomeCursor(after ?? "")).toBeDefined();
  });

  it("shows all runs of one millisecond, and those before it", async () => {
    const bucket = new FakeBucket();
    for (let r = 0; r < 60; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug: "prod", createdAt: at(100) });
    for (let r = 0; r < 20; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${500 + r}-1`, slug: "prod", createdAt: at(r) });
    const pages = await walk(bucket);
    expect(new Set(pages.flatMap((p) => p.cards)).size).toBe(80);
    expect(pages.map((p) => p.cards.length)).toEqual([40, 40]);
  });

  it("leaves out a workspace whose page is gone or never was, though its directory has something in it", async () => {
    const bucket = new FakeBucket();
    honest(bucket, 1);
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "100-1", slug: "gone", createdAt: at(0), noReport: true });
    bucket.putText(`runs/pr-1/${SHA_A}/100-1/junkslug/x`, "x");
    expect((await walk(bucket)).flatMap((p) => p.cards)).toEqual(["pr-1/100-1: prod"]);
  });
});

describe("the cursor", () => {
  const T = inv(at(0));
  const NEWER = inv(at(50));
  const OLDER = inv(at(-50));

  it("carries only the runs that go on after it, and reads back as written", () => {
    const run = (n: number, until: string, end = until): CarriedRun => ({ slug: `s-${n}`, inv: NEWER, run: `${n}-1`, until, end });
    const text = formatHomeCursor({ inv: T, run: "7-1" }, [run(1, NEWER), run(2, OLDER), run(3, NEWER, OLDER), run(4, T), run(8, T)]);
    expect(text).toBe(`${T}~7-1~s-8.${NEWER}.8-1.${T}~s-3.${NEWER}.3-1.${NEWER}.${OLDER}~s-2.${NEWER}.2-1.${OLDER}`);
    expect(parseHomeCursor(text)).toEqual({ inv: T, run: "7-1", carried: [run(8, T), run(3, NEWER, OLDER), run(2, OLDER)] });
    expect(parseHomeCursor(`${T}~`)).toEqual({ inv: T, run: "", carried: [] });
  });

  it("stays within its length, whatever it is given", () => {
    const many = Array.from({ length: 200 }, (_, n): CarriedRun => ({ slug: "s".repeat(80), inv: NEWER, run: `${n + 1}-1`, until: NEWER, end: OLDER }));
    const text = formatHomeCursor({ inv: T, run: "7-1" }, many);
    expect(text.length).toBeLessThanOrEqual(LIMITS.homeCursorChars);
    expect(parseHomeCursor(text)!.carried.length).toBeGreaterThan(0);
  });

  it("reads links that list every later time, as older versions wrote them", async () => {
    const times = [inv(at(-10)), OLDER, inv(at(-20))];
    expect(parseHomeCursor(`${T}~7-1~a.${NEWER}.1-1.${T}.${times.join(".")}`)?.carried).toEqual([{ slug: "a", inv: NEWER, run: "1-1", until: T, end: OLDER }]);
    const bucket = new FakeBucket();
    for (const [slug, minutes] of [["a", 50], ["b", -10], ["c", -50]] as const) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "1-1", slug, createdAt: at(minutes) });
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "2-1", slug: "a", createdAt: at(-30) });
    expect((await open(bucket, `${T}~7-1~a.${NEWER}.1-1.${NEWER}.${times[0]}.${OLDER}`)).cards).toEqual(["pr-1/2-1: a"]);
    expect((await open(bucket, `${T}~7-1`)).cards).toEqual(["pr-1/1-1: a b c", "pr-1/2-1: a"]);
  });

  it.each([
    ["a slug outside the grammar", `${T}~7-1~../x.${NEWER}.1-1.${T}`],
    ["a run outside the grammar", `${T}~7-1~a.${NEWER}.1.${T}`],
    ["a time outside the grammar", `${T}~7-1~a.${NEWER}.1-1.5`],
    ["another time outside the grammar", `${T}~7-1~a.${NEWER}.1-1.${T}.x`],
    ["a part missing", `${T}~7-1~a.${NEWER}.1-1`],
    ["a run that stands after the cursor", `${T}~7-1~a.${OLDER}.1-1.${OLDER}`],
    ["an empty run", `${T}~7-1~`],
    ["too many runs", `${T}~7-1${`~a.${NEWER}.1-1.${T}`.repeat(LIMITS.homeCarried + 1)}`],
    ["too much of it", `${T}~7-1~a.${NEWER}.1-1.${T}${`.${T}`.repeat(LIMITS.homeCursorChars / 14)}`],
  ])("is refused with %s", async (_name, after) => {
    const res = await createHandler()(new Request(`${HOME}?after=${encodeURIComponent(after)}`), env(new FakeBucket()));
    expect(res.status).toBe(400);
  });

  it("cannot hide a run that no newer page shows", async () => {
    const bucket = new FakeBucket();
    for (let r = 0; r < 10; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug: "prod", createdAt: at(-r) });
    const all = (await open(bucket, `${NEWER}~1-1`)).cards;
    expect(all).toHaveLength(10);
    // The entry it names is not there, or not in a workspace the page merges.
    const forged = `${NEWER}~1-1~prod.${NEWER}.1-1.9999999999999~none.${inv(at(60))}.103-1.9999999999999~prod.${inv(at(60))}.104-1.9999999999999`;
    expect((await open(bucket, forged)).cards).toEqual(all);
  });

  it("cannot name an entry of a workspace the page does not merge", async () => {
    const bucket = new FakeBucket();
    for (let w = 0; w < LIMITS.homeWorkspaces; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: ws(w), createdAt: at(0) });
    // The entry is there and names the run, but no page of the worker's would have shown the run for it.
    addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: "zz", createdAt: at(60) });
    const { cards } = await open(bucket, `${NEWER}~1-1~zz.${inv(at(60))}.5-1.${inv(at(60))}`);
    expect(runsOf(cards)).toEqual(["pr-1/5-1"]);
  });

  it("does not make a page read the entries of a shown run past its end", async () => {
    const bucket = new FakeBucket();
    const shown = { scope: "pr-1", sha: SHA_A, run: "5-1" };
    addRun(bucket, { ...shown, slug: "a", createdAt: at(1000) });
    // The run goes on with one entry before a full page of others, and with many after it.
    addRun(bucket, { ...shown, slug: "b", createdAt: at(900) });
    for (let r = 0; r < LIMITS.homeEntries; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${100 + r}-1`, slug: "c", createdAt: at(500 + r) });
    for (let k = 0; k < 30; k++) addRun(bucket, { ...shown, slug: "b", createdAt: at(k) });
    const newest = inv(at(1000));
    const { cards } = await open(bucket, `${newest}~5-1~a.${newest}.5-1.${newest}.${inv(at(0))}`);
    expect(cards).toHaveLength(LIMITS.homeEntries);
    // The entry the link names, the one before the others, and theirs.
    expect(bucket.calls.get).toBe(2 + LIMITS.homeEntries);
  });

  it("makes a page list as many more entries as it carries runs", async () => {
    const bucket = new FakeBucket();
    // Every run has its later entry in "a" and its earlier one in "b", where single runs follow.
    const carried = LIMITS.homeCarried / 2;
    for (let r = 0; r < carried; r++) for (const [slug, minutes] of [["a", 1000], ["b", 500]] as const) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug, createdAt: at(minutes + r) });
    for (let r = 0; r < 200; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${1000 + r}-1`, slug: "b", createdAt: at(r) });
    const link = Array.from({ length: carried }, (_, r) => `~a.${inv(at(1000 + r))}.${100 + r}-1.${inv(at(500 + r))}`).join("");
    const { cards } = await open(bucket, `${inv(at(1000))}~100-1${link}`);
    expect(cards).toHaveLength(LIMITS.homeEntries);
    // One list for each workspace is enough to fill the page.
    expect(bucket.listed.filter((o) => !o.delimiter && o.prefix.startsWith("index/"))).toHaveLength(2);
  });

  it("keeps the runs that end soonest when it has no room for all, and of those the ones shown last", () => {
    const run = (n: number, from: string, end: string): CarriedRun => ({ slug: "a", inv: from, run: `${n}-1`, until: end, end });
    const kept = (runs: CarriedRun[]) => parseHomeCursor(formatHomeCursor({ inv: T, run: "7-1" }, runs))!.carried.map((c) => c.run);
    const soon = Array.from({ length: LIMITS.homeCarried }, (_, n) => run(100 + n, inv(at(60)), inv(at(-1))));
    // Shown last, but it goes on for longest.
    expect(kept([run(1, T, OLDER), ...soon]).sort()).toEqual(soon.map((c) => c.run).sort());
    expect(kept([run(1, inv(at(61)), inv(at(-1))), ...soon])).not.toContain("1-1");
    expect(kept([run(1, T, inv(at(-1))), ...soon])).toContain("1-1");
  });

  it("cannot raise the cost of a page", async () => {
    const { bucket } = overlapping(LIMITS.homeCarried, 130, LIMITS.homeCarried);
    const [first] = [await open(bucket)];
    const start = parseHomeCursor(first.after!)!;
    const crafted = Array.from({ length: LIMITS.homeCarried }, (_, r) => `~${ws(0)}.${start.inv}.${1000 + r}-1.${start.inv}`).join("");
    for (const shortPages of [undefined, 7, 1]) {
      bucket.shortPages = shortPages;
      expect((await open(bucket, `${start.inv}~9999-1${crafted}`)).calls).toBeLessThanOrEqual(BOUND);
    }
  }, 60_000);

  it.each([
    ["0000-junk", "0000000000000"],
    ["", "0000000000000"],
    ["x", undefined],
    ["82x", "8300000000000"],
    ["82-", "8200000000000"],
    ["99x", undefined],
    ["8202500199999", "8202500199999"],
    ["8202500199999-0", "8202500199999"],
    ["8202500199999-x", "8202500200000"],
  ])("knows the first time that can come after the junk name %j", (name, expected) => {
    expect(placeOfJunk(name)).toEqual(expected === undefined ? undefined : { inv: expected, run: "" });
  });
});

it("reads the merged workspaces of a large run before the others, within the bound", async () => {
  const bucket = new FakeBucket();
  for (let w = 0; w < 450; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: ws(w), createdAt: at(w), html: "x" });
  const [page, ...more] = await walk(bucket);
  expect(more).toEqual([]);
  expect(page!.cards[0]!.split(" ")).toHaveLength(451);
  expect(page!.text.match(/details not loaded/g)).toHaveLength(450 - (LIMITS.homeCalls - 1));
});

describe("a run whose workspaces the merge does not reach", () => {
  /** Run 5-1 in "b", and long before it in "z", with more of the runs of "z" between than a page lists. */
  function reaching(z: Partial<RunSpec>): FakeBucket {
    const bucket = new FakeBucket();
    const spec = { scope: "pr-1", sha: SHA_A, run: "5-1" };
    addRun(bucket, { ...spec, slug: "b", createdAt: at(1000) });
    addRun(bucket, { ...spec, slug: "z", createdAt: at(0), ...z });
    for (let r = 0; r < 100; r++) addRun(bucket, { scope: "pr-2", sha: SHA_B, run: `${100 + r}-1`, slug: "z", createdAt: at(100 + r) });
    return bucket;
  }

  it("reads the merged ones first when there are too many", async () => {
    const bucket = reaching({});
    // These are in no index, and sort first.
    for (let w = 0; w < LIMITS.homeCalls; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: `a-${w}`, createdAt: at(0), noIndex: true, html: "x" });
    const home = await new Store(bucket, new MetaCache(), 0, "https://github.com").home(undefined);
    const { legs } = home.runs[0]!;
    expect(legs.filter((l) => l.result.status === "unread").length).toBeGreaterThan(0);
    expect(legs.find((l) => l.slug === "z")!.result.status).toBe("ok");
  });

  it.each([
    ["is missing", { noMeta: true }],
    ["has no readable time", { patch: { createdAt: "yesterday" } }],
  ])("is shown once when the record of one of them %s", async (_name, z) => {
    const cards = runsOf((await walk(reaching(z))).flatMap((p) => p.cards));
    expect(cards).toHaveLength(101);
    expect(new Set(cards).size).toBe(101);
  });

  it("starts the next page when they do not fit on this one", async () => {
    const bucket = new FakeBucket();
    const each = Math.ceil(LIMITS.homeCalls * 0.6);
    for (const [run, minutes] of [["6-1", 10], ["5-1", 0]] as const) {
      for (let w = 0; w < each; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug: ws(w), createdAt: at(minutes), noIndex: w > 0, html: "x" });
    }
    const pages = await walk(bucket);
    expect(pages.map((p) => runsOf(p.cards))).toEqual([["pr-1/6-1"], ["pr-1/5-1"]]);
    expect(pages.map((p) => p.text).join("")).not.toContain("details not loaded");
  });

  it.each([
    ["stays on the page when they take exactly the calls left", 0, [["pr-1/6-1", "pr-1/5-1"]]],
    ["starts the next page when they take one call more than are left", 1, [["pr-1/6-1"], ["pr-1/5-1"]]],
  ])("%s", async (_name, more, expected) => {
    const bucket = new FakeBucket();
    // Each run costs a get for its one index entry and a list of its directory, then a get for each other workspace.
    const others = LIMITS.homeCalls - 2 * 2;
    const first = Math.floor(others / 2);
    for (const [run, minutes, count] of [["6-1", 10, first], ["5-1", 0, others - first + more]] as const) {
      for (let w = 0; w <= count; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug: ws(w), createdAt: at(minutes), noIndex: w > 0, html: "x" });
    }
    const pages = await walk(bucket);
    expect(pages.map((p) => runsOf(p.cards))).toEqual(expected);
    // The names, the one merged workspace, and every other call the page has.
    if (more === 0) expect(pages[0]!.calls).toBe(2 + LIMITS.homeCalls);
    expect(pages.map((p) => p.text).join("")).not.toContain("details not loaded");
  });
});

describe("the lists of a page", () => {
  it("go on until it is full when R2 returns short ones", async () => {
    const bucket = new FakeBucket();
    for (let r = 0; r < 100; r++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${100 + r}-1`, slug: "a", createdAt: at(r) });
    bucket.shortPages = 7;
    expect((await walk(bucket)).map((p) => p.cards.length)).toEqual([40, 40, 20]);
  });

  it("go to the workspaces furthest behind when there are not enough for all", async () => {
    const bucket = new FakeBucket();
    // The last workspace by name has the newest run.
    for (let w = 0; w < LIMITS.homeWorkspaces; w++) {
      for (const [k, minutes] of [w, w - 1000].entries()) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: `${1 + k}${100 + w}-1`, slug: ws(w), createdAt: at(minutes) });
    }
    // The names take all the calls they may, and the first entries all but one of the others.
    bucket.shortPages = 1;
    // That one gets past the newest entry of the last workspace, so the run after it is certain too.
    expect(runsOf((await open(bucket)).cards)).toEqual(["pr-1/1199-1", "pr-1/1198-1"]);
  });

  it("give the same page in whatever order they arrive", async () => {
    const bucket = new FakeBucket();
    // One run id at one time for two pull requests, both with an older entry, so that the link names them.
    for (const [scope, slug] of [["pr-1", "a"], ["pr-2", "b"]] as const) {
      for (const minutes of [1000, 0]) addRun(bucket, { scope, sha: SHA_A, run: "5-1", slug, createdAt: at(minutes) });
      for (let r = 0; r < 60; r++) addRun(bucket, { scope, sha: SHA_A, run: `${slug === "a" ? 1 : 2}${100 + r}-1`, slug, createdAt: at(100 + r) });
    }
    const inOrder = await open(bucket);
    expect(inOrder.cards.slice(0, 2)).toEqual(["pr-1/5-1: a", "pr-2/5-1: b"]);
    const list = bucket.list.bind(bucket);
    bucket.list = async (options) => {
      const listing = await list(options);
      if (options.prefix === "index/workspaces/a/") await new Promise((resolve) => setTimeout(resolve, 5));
      return listing;
    };
    const late = await open(bucket);
    expect(late.cards).toEqual(inOrder.cards);
    expect(late.after).toBe(inOrder.after);
  });
});

describe("a run with more keys than one list gives", () => {
  const NOTE = "more workspaces are not listed";

  it("says so on its card, and links to the page that lists the others", async () => {
    const bucket = new FakeBucket();
    for (let w = 0; w < 501; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: ws(w), createdAt: at(0), html: "x" });
    const { text, calls } = await open(bucket);
    expect(calls).toBeLessThanOrEqual(BOUND);
    expect(text).toContain(NOTE);
    const link = /<p class="note">[^<]*<a href="([^"]*)"/.exec(text)![1]!;
    expect(link).toBe(`/view/pr-1/${SHA_A}/5-1/${ws(0)}`);
    const run = await (await createHandler()(new Request(new URL(link, HOME)), env(bucket))).text();
    expect(run).toContain(`>${ws(500)}</a>`);
  });

  it("does not say so at the last size that fits", async () => {
    const bucket = new FakeBucket();
    for (let w = 0; w < 500; w++) addRun(bucket, { scope: "pr-1", sha: SHA_A, run: "5-1", slug: ws(w), createdAt: at(0), html: "x" });
    const { cards, text } = await open(bucket);
    expect(cards[0]!.split(" ")).toHaveLength(501);
    expect(text).not.toContain(NOTE);
  });

  it("says so when the keys are junk under one workspace", async () => {
    const { bucket } = overlapping(1, 130, 1);
    for (let k = 0; k < 5000; k++) bucket.putText(`runs/pr-1/${SHA_A}/1000-1/${ws(3)}/a"<b>${k}`, "x");
    const { text } = await open(bucket);
    expect(text).toContain(NOTE);
    expect(text).not.toContain("<b>");
    const run = await (await createHandler()(new Request(`${HOME}view/pr-1/${SHA_A}/1000-1/${ws(0)}`), env(bucket))).text();
    expect(run).toContain(`>${ws(129)}</a>`);
  });
});
