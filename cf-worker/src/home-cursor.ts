/**
 * Where the home page continues. Written
 *
 *   <inv>~<run>[~<slug>.<inv>.<run>.<until>[.<end>]]...
 *
 * The first two parts are the place of the last entry considered; `<run>` is
 * empty when there was none, and the page then starts before every entry of
 * that time. The rest are the runs already shown that have older entries still
 * to come: the index entry that put the run on a newer page, the time up to
 * which all entries of its run id are accounted for, and the time of the last
 * one known when that is later.
 *
 * It comes from a URL, so it can say anything. Every part has to match the
 * layout's grammar, its length is bounded, and the store reads the entry each
 * carried run names. That entry, not the link, says which pull request and
 * commit was shown.
 */
import { isInv, isRun, isSlug, INV_BASE } from "./layout";
import { LIMITS } from "./limits";

/** A position in the merged index: an inverted time, then a run. */
export interface Place {
  inv: string;
  run: string;
}

/** A run that was shown, under one pull request and commit, and has older entries. */
export interface CarriedRun extends Place {
  /** With `inv` and `run`, an index entry at or before the cursor that names what was shown. */
  slug: string;
  /** Every entry of the run id up to this time was read, and what it names was shown. */
  until: string;
  /** The last time an entry of it is known for. Later ones than `until` have to be read. */
  end: string;
}

export interface HomeCursor extends Place {
  carried: readonly CarriedRun[];
}

/** Newest first. The run settles ties, as it does in a listing, so the order is total. */
export function comparePlaces(a: Place, b: Place): number {
  if (a.inv !== b.inv) return a.inv < b.inv ? -1 : 1;
  return a.run < b.run ? -1 : a.run > b.run ? 1 : 0;
}

/**
 * Runs with nothing after `at` are left out. When the others do not fit, the
 * ones that end soonest are kept, of those the ones shown last, and the rest
 * may be shown a second time.
 */
export function formatHomeCursor(at: Place, carried: Iterable<CarriedRun>): string {
  const open = [...carried]
    .filter((c) => comparePlaces({ inv: c.end, run: c.run }, at) > 0)
    .sort((a, b) => (a.end !== b.end ? (a.end < b.end ? -1 : 1) : -comparePlaces(a, b)));
  let text = `${at.inv}~${at.run}`;
  for (const c of open.slice(0, LIMITS.homeCarried)) {
    const item = `~${c.slug}.${c.inv}.${c.run}.${c.until < c.end ? `${c.until}.${c.end}` : c.end}`;
    if (text.length + item.length > LIMITS.homeCursorChars) break;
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
    // Links used to list every later time; the last of them says as much.
    carried.push({ slug, inv: from, run: of, until, end: times.reduce((max, inv) => (inv > max ? inv : max), until) });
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
