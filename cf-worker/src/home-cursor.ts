/**
 * Where the home page continues. Written
 *
 *   <inv>~<run>[~<slug>.<inv>.<run>.<until>[.<inv>...]]...
 *
 * The first two parts are the place of the last run considered; `<run>` is
 * empty when no run was, and the page then starts before every entry of that
 * time. The rest are the runs already shown that have older entries still to
 * come: one of the entries that put the run on a newer page, the time up to
 * which all its entries are accounted for, and single later ones.
 *
 * It comes from a URL, so it can say anything. Every part has to match the
 * layout's grammar, its length is bounded, and the store looks up the entry
 * each carried run names before it leaves that run out.
 */
import { isInv, isRun, isSlug, INV_BASE } from "./layout";
import { LIMITS } from "./limits";

/** A position in the merged index: an inverted time, then a run. */
export interface Place {
  inv: string;
  run: string;
}

/** A run that was shown and has older entries. */
export interface CarriedRun extends Place {
  /** With `inv` and `run`, an index entry at or before the cursor. */
  slug: string;
  /** No entry of the run up to this time is news. */
  until: string;
  /** Nor are those at these later times. */
  times: ReadonlySet<string>;
}

export interface HomeCursor extends Place {
  carried: readonly CarriedRun[];
}

/** Newest first. The run settles ties, as it does in a listing, so the order is total. */
export function comparePlaces(a: Place, b: Place): number {
  if (a.inv !== b.inv) return a.inv < b.inv ? -1 : 1;
  return a.run < b.run ? -1 : a.run > b.run ? 1 : 0;
}

/** Whether an entry of this run at `inv` belongs to what was shown. */
export function isCarried(run: CarriedRun | undefined, inv: string): boolean {
  return run !== undefined && (inv <= run.until || run.times.has(inv));
}

/**
 * A run that has just been shown: `times` are those of its entries that were
 * read, and of the records in its directory. Up to `complete` every entry of
 * the run was seen, so there one time says it all. Beyond that an entry may
 * turn up that nobody knew of, such as one for another pull request, so only
 * the known times count. `unread` is an entry that was seen and not read.
 */
export function accountFor(
  before: CarriedRun | undefined,
  at: Place & { slug: string },
  times: ReadonlySet<string>,
  complete: Place | undefined,
  unread: Place | undefined,
): CarriedRun {
  let until = before && before.until > at.inv ? before.until : at.inv;
  const later = new Set(before?.times);
  for (const inv of times) {
    const place = { inv, run: at.run };
    const seen = (!complete || comparePlaces(place, complete) <= 0) && (!unread || inv < unread.inv);
    if (!seen) later.add(inv);
    else if (inv > until) until = inv;
  }
  const { slug, inv, run } = before ?? at;
  return { slug, inv, run, until, times: later };
}

/**
 * Runs with nothing after `at` are left out. When the others do not fit, the
 * ones that end soonest are kept, and the rest are shown a second time.
 */
export function formatHomeCursor(at: Place, carried: Iterable<CarriedRun>): string {
  const open = [...carried]
    .map((c) => {
      const times = [...c.times].filter((inv) => inv > c.until && inv >= at.inv).sort();
      return { c, times, end: times[times.length - 1] ?? c.until };
    })
    .filter(({ c, end }) => comparePlaces({ inv: end, run: c.run }, at) > 0)
    .sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));
  let text = `${at.inv}~${at.run}`;
  for (const { c, times } of open.slice(0, LIMITS.homeCarried)) {
    let item = `~${c.slug}.${c.inv}.${c.run}.${c.until}`;
    if (text.length + item.length > LIMITS.homeCursorChars) break;
    for (const inv of times) if (text.length + item.length + inv.length < LIMITS.homeCursorChars) item += `.${inv}`;
    text += item;
  }
  return text;
}

export function parseHomeCursor(value: string): HomeCursor | undefined {
  if (value.length > LIMITS.homeCursorChars) return undefined;
  const [inv, run, ...items] = value.split("~");
  if (inv === undefined || !isInv(inv) || run === undefined || !(run === "" || isRun(run)) || items.length > LIMITS.homeCarried) return undefined;
  const at = { inv, run };
  const carried: CarriedRun[] = [];
  for (const item of items) {
    const [slug, from, of, until, ...times] = item.split(".");
    if (slug === undefined || from === undefined || of === undefined || until === undefined) return undefined;
    if (!isSlug(slug) || !isRun(of) || ![from, until, ...times].every(isInv)) return undefined;
    // A run that stands after the cursor was not shown before it.
    if (comparePlaces({ inv: from, run: of }, at) > 0) return undefined;
    carried.push({ slug, inv: from, run: of, until, times: new Set(times) });
  }
  return { ...at, carried };
}

/** The place before every entry of the next older millisecond. */
export function nextInstant({ inv }: Place): Place | undefined {
  const next = Number(inv) + 1;
  return next > INV_BASE ? undefined : { inv: String(next).padStart(13, "0"), run: "" };
}

/**
 * How far a workspace's listing got when it ended at a name outside the
 * grammar: the last place that no index entry not listed yet can be before.
 * Undefined when no index entry sorts after the name.
 */
export function placeOfJunk(name: string): Place | undefined {
  const digits = /^[0-9]{0,13}/.exec(name)![0];
  const next = name.charAt(digits.length);
  // After the time comes "-" and a digit; a name past those is past every run of that time.
  if (digits.length === 13 && name.slice(13) >= "-:") return nextInstant({ inv: digits, run: "" });
  // The name ends early or goes on below "0", so longer times with these digits are still ahead.
  if (digits.length === 13 || next < "0") return { inv: digits.padEnd(13, "0"), run: "" };
  if (/^9*$/.test(digits)) return undefined;
  return { inv: String(Number(digits) + 1).padStart(digits.length, "0").padEnd(13, "0"), run: "" };
}
