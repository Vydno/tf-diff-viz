/**
 * The home page followed from the newest run to the oldest, over buckets where
 * the jobs of different runs finish between each other. Whatever the bucket,
 * no run is lost and no page costs more than its bound; and unless a test says
 * otherwise, every run is shown once and no page is empty.
 */
import { describe, expect, it } from "vitest";
import { formatHomeCursor, parseHomeCursor, placeOfJunk, type CarriedRun } from "../src/home-cursor";
import { createHandler } from "../src/index";
import { LIMITS } from "../src/limits";
import { MetaCache } from "../src/store";
import { addRun, at, FakeBucket, inv, SHA_A, SHA_B } from "./fake-bucket";

const BOUND = 1 + LIMITS.homeListCalls + LIMITS.homeCalls;
const HOME = "https://plans.example.com/";

interface Page {
  /** `<scope>/<run>: <slugs>` of each card. */
  cards: string[];
  text: string;
  calls: number;
  /** What the link to the older page says. */
  after: string | undefined;
}

async function open(bucket: FakeBucket, after?: string): Promise<Page> {
  bucket.resetCalls();
  const handle = createHandler({ now: () => Date.parse(at(0)), cache: new MetaCache() });
  const res = await handle(new Request(after === undefined ? HOME : `${HOME}?after=${encodeURIComponent(after)}`), { BUCKET: bucket });
  expect(res.status).toBe(200);
  const text = await res.text();
  const cards = text
    .split('<section class="run"')
    .slice(1)
    .map((card) => {
      const views = [...card.matchAll(/href="\/view\/([^"]*)"/g)].map((m) => m[1]!.split("/"));
      return `${views[0]![0]}/${views[0]![2]}: ${views.map((v) => v[3]).sort().join(" ")}`;
    });
  const older = /href="\/\?after=([^"]*)"/.exec(text)?.[1];
  return { cards, text, calls: bucket.total, after: older === undefined ? undefined : decodeURIComponent(older) };
}

async function walk(bucket: FakeBucket, limit = 400): Promise<Page[]> {
  const pages: Page[] = [];
  let after: string | undefined;
  do {
    expect(pages.length, "pages without an end").toBeLessThan(limit);
    const page = await open(bucket, after);
    expect(page.calls).toBeLessThanOrEqual(BOUND);
    expect(page.after?.length ?? 0).toBeLessThanOrEqual(LIMITS.homeCursorChars);
    pages.push(page);
    after = page.after;
  } while (after !== undefined);
  return pages;
}

const ws = (n: number) => `ws-${String(n).padStart(3, "0")}`;
const card = (run: string, slugs: string[], scope = "pr-1") => `${scope}/${run}: ${[...slugs].sort().join(" ")}`;
const emptyBeforeLast = (pages: Page[]) => pages.slice(0, -1).filter((p) => p.cards.length === 0).length;

/** Groups of `overlap` runs that start a second apart, their workspaces three seconds apart, the groups an hour apart. */
function overlapping(overlap: number, workspaces: number, runs: number): { bucket: FakeBucket; cards: string[] } {
  const bucket = new FakeBucket();
  const slugs = Array.from({ length: workspaces }, (_, w) => ws(w));
  const cards: string[] = [];
  for (let r = 0; r < runs; r++) {
    const start = Math.floor(r / overlap) * 60 + (r % overlap) / 60;
    const run = `${1000 + r}-1`;
    slugs.forEach((slug, w) => addRun(bucket, { scope: "pr-1", sha: SHA_A, run, slug, createdAt: at(start + w / 20), html: "x" }));
    cards.push(card(run, slugs));
  }
  return { bucket, cards: cards.reverse() };
}

/** Pages when every one but the last is as full as whole runs make it. */
const fewest = (runs: number, workspaces: number) => Math.ceil(runs / Math.max(1, Math.floor(LIMITS.homeEntries / workspaces)));

describe("runs that overlap", () => {
  const cases = [2, 3, 5].flatMap((overlap) => [2, 15, 21, 25, 30, 41, 60, 100, 130].map((workspaces) => [overlap, workspaces] as const));

  it.each(cases)("are shown once each, newest first: %i at a time, %i workspaces", async (overlap, workspaces) => {
    const runs = overlap * 4;
    const { bucket, cards } = overlapping(overlap, workspaces, runs);
    const pages = await walk(bucket);
    // Past the merged workspaces and the reads, a card has links without details, and is still whole.
    expect(pages.flatMap((p) => p.cards)).toEqual(cards);
    expect(emptyBeforeLast(pages)).toBe(0);
    expect(pages.length).toBeLessThanOrEqual(fewest(runs, workspaces) + 1);
  }, 60_000);

  /** mulberry32: a small seeded generator, so that a failure can be run again. */
  function random(seed: number): () => number {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
  }

  /** Runs of random size, start, pace and choice of workspaces; some have a job that ended much later. */
  function generated(seed: number): { bucket: FakeBucket; cards: string[]; largest: number } {
    const next = random(seed);
    const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
    const bucket = new FakeBucket();
    const all = [2, 8, 40, 130][seed % 4]!;
    const gap = [0.01, 1, 20][int(0, 2)]!;
    const cards: string[] = [];
    let largest = 0;
    let start = 0;
    for (let r = 0; r < int(20, 45); r++) {
      const run = `${int(1, 9)}${100 + r}-${int(1, 2)}`;
      const scope = next() < 0.3 ? "manual" : `pr-${int(1, 3)}`;
      const slugs = Array.from({ length: all }, (_, w) => ws(w)).filter(() => next() < 0.8);
      if (slugs.length === 0) slugs.push(ws(0));
      const pace = next() * 0.2;
      slugs.forEach((slug, w) => {
        const late = next() < 0.02 ? int(100, 3000) : 0;
        addRun(bucket, { scope, sha: SHA_A, run, slug, createdAt: at(start + w * pace + late), html: "x" });
      });
      cards.push(card(run, slugs, scope));
      largest = Math.max(largest, slugs.length);
      start += next() * gap;
    }
    return { bucket, cards, largest };
  }

  it.each(Array.from({ length: 40 }, (_, i) => i + 1))("are shown once each: generated bucket %i", async (seed) => {
    const { bucket, cards, largest } = generated(seed);
    const pages = await walk(bucket);
    expect(pages.flatMap((p) => p.cards).sort()).toEqual([...cards].sort());
    expect(emptyBeforeLast(pages)).toBe(0);
    expect(pages.length).toBeLessThanOrEqual(fewest(cards.length, Math.min(largest, LIMITS.homeEntries)) + 1);
  }, 60_000);

  it.each([7, 100])("are never lost when R2 returns %i keys at a time", async (shortPages) => {
    for (const seed of [1, 2, 3, 4]) {
      const { bucket, cards } = generated(seed);
      bucket.shortPages = shortPages;
      const pages = await walk(bucket);
      const runs = (list: string[]) => new Set(list.map((c) => c.split(":")[0]));
      expect(runs(pages.flatMap((p) => p.cards))).toEqual(runs(cards));
      expect(emptyBeforeLast(pages)).toBe(0);
    }
  }, 60_000);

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

  it.each([
    ["before every time", (k: number) => `0000-junk${k}`, 60],
    // Past 10,000 of these, the one run of the same millisecond behind them goes with them.
    ["in the middle of a time", (k: number) => `${inv(at(30))}-0junk${k}`, 59],
    ["after a time", (k: number) => `${inv(at(30))}-zz${k}`, 60],
    ["between times", (k: number) => `${inv(at(30)).slice(0, 9)}x${k}`, 60],
    ["after every time", (k: number) => `z${k}`, 60],
  ])("do not end the paging when they are outside the grammar, %s", async (_name, name, shown) => {
    const bucket = new FakeBucket();
    honest(bucket, 60);
    for (let k = 0; k < 11_000; k++) bucket.putText(`index/workspaces/prod/${name(100_000 + k)}`, "x");
    const cards = (await walk(bucket)).flatMap((p) => p.cards);
    expect(cards).toHaveLength(shown);
    expect(cards.at(-1)).toBe("pr-1/100-1: prod");
  }, 60_000);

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
    const run = (n: number, until: string, times: string[] = []): CarriedRun => ({ slug: `s-${n}`, inv: NEWER, run: `${n}-1`, until, times: new Set(times) });
    const text = formatHomeCursor({ inv: T, run: "7-1" }, [run(1, NEWER), run(2, OLDER), run(3, NEWER, [OLDER]), run(4, T), run(8, T)]);
    expect(text).toBe(`${T}~7-1~s-8.${NEWER}.8-1.${T}~s-2.${NEWER}.2-1.${OLDER}~s-3.${NEWER}.3-1.${NEWER}.${OLDER}`);
    expect(parseHomeCursor(text)).toEqual({ inv: T, run: "7-1", carried: [run(8, T), run(2, OLDER), run(3, NEWER, [OLDER])] });
    expect(parseHomeCursor(`${T}~`)).toEqual({ inv: T, run: "", carried: [] });
  });

  it("stays within its length, whatever it is given", () => {
    const many = Array.from({ length: 200 }, (_, n): CarriedRun => ({ slug: "s".repeat(80), inv: NEWER, run: `${n + 1}-1`, until: NEWER, times: new Set(Array.from({ length: 100 }, (_, t) => inv(at(-1 - t)))) }));
    const text = formatHomeCursor({ inv: T, run: "7-1" }, many);
    expect(text.length).toBeLessThanOrEqual(LIMITS.homeCursorChars);
    expect(parseHomeCursor(text)!.carried.length).toBeGreaterThan(0);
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
    const res = await createHandler()(new Request(`${HOME}?after=${encodeURIComponent(after)}`), { BUCKET: new FakeBucket() });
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
