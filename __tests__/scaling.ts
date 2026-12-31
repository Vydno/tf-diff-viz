import { Session, type Profiler } from "node:inspector";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { setFlagsFromString } from "node:v8";

/**
 * How a piece of work grows with its size, for tests that guard against
 * quadratic behaviour. It counts what the code runs instead of timing it, so
 * the result is the same on a busy machine as on an idle one: V8's block
 * coverage says how often each function, loop body and branch under `src/`
 * ran. A built-in is a single step there however much it scans, so each call
 * to one listed in `BUILTINS` adds the length of the collection or string it
 * is called on: `includes` in a loop, or a spread, counts as the scan it is.
 * The sum of both is the count.
 *
 * `prepare(n)` builds a new input of size n, uncounted, and returns the work
 * to count, at size n and at `factor` times n. `ratio` is the large count
 * over `factor` times the small one: about 1 for work linear in n, up to
 * `factor` for quadratic work. `growth` throws when it is under `LOWEST`.
 *
 * What to know when using it:
 * - Built-ins not in `BUILTINS` still count as one step, among them
 *   `Object.keys`, an object spread, `JSON.stringify`, `Buffer.byteLength`,
 *   everything with a regular expression, and `charCodeAt` on a string just
 *   added to. So does a loop in code outside `src/`.
 * - A listed built-in counts the whole length even if it stops early or
 *   starts late, so `indexOf(x, from)` along one long text looks quadratic.
 * - V8 counts blocks only in functions first called after counting began,
 *   which is when this module loads: import it before anything from `src/`.
 *   `growth` throws otherwise.
 * - The counts need a process per test file, as Vitest's default pool gives:
 *   V8's flags are shared by all threads of a process. Counting also discards
 *   what `vitest --coverage` had collected.
 */
export interface Growth {
  small: number;
  large: number;
  ratio: number;
}

const SOURCE = pathToFileURL(join(__dirname, "..", "src") + sep).href;

/**
 * The lowest ratio believed. Work that is at least linear gives 1, a little
 * less when part of it is done once whatever the size; the tests here give
 * 0.99 to 1.00. A count that misses part of the work gives far less.
 */
const LOWEST = 0.9;

/**
 * Built-ins that go through all of what they are called on, without a
 * callback to count. Not `replace` and `match`: the page is escaped with them,
 * and its every character counted would drown what the limits are to notice.
 */
const BUILTINS: [object, (string | symbol)[]][] = [
  [Array.prototype, ["includes", "indexOf", "lastIndexOf", "join", "concat", "slice", "reverse", "keys", "values", "entries", Symbol.iterator]],
  [String.prototype, ["includes", "indexOf", "lastIndexOf", "split", Symbol.iterator]],
  [Map.prototype, ["keys", "values", "entries", Symbol.iterator]],
  [Set.prototype, ["keys", "values", "entries", Symbol.iterator]],
];

const session = new Session();
session.connect();
session.post("Profiler.enable");
startCoverage();

export function growth(prepare: (n: number) => () => unknown, n: number, factor: number): Growth {
  const warmUp = prepare(n);
  const one = prepare(n);
  const many = prepare(n * factor);
  // Optimized code does not count function calls, and when V8 optimizes a
  // function depends on timing. So the optimizers are off while counting, and
  // starting coverage again drops the code optimized before. Maglev stays off:
  // whether it was on differs between Node versions and cannot be asked. That
  // only makes the rest of the test file's process slower.
  setFlagsFromString("--no-maglev");
  setFlagsFromString("--no-opt");
  try {
    startCoverage();
    // What is worked out once per process is then in neither count. On an input
    // of its own, so that what is kept per input is in both.
    warmUp();
    const small = count(one);
    const large = count(many);
    const ratio = large / (small * factor);
    if (ratio < LOWEST) {
      throw new Error(`ratio ${ratio} is under ${LOWEST}: the count misses work, or n is so small that fixed work outweighs it`);
    }
    return { small, large, ratio };
  } finally {
    setFlagsFromString("--opt");
  }
}

function startCoverage(): void {
  session.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true }, (error) => {
    if (error) throw error;
  });
}

/** How many blocks under `src/` the work runs, plus the lengths its built-in calls go through. */
function count(work: () => unknown): number {
  takeCoverage(); // sets every count back to zero
  const scanned = countingBuiltins(work);
  const called = takeCoverage()
    .filter((script) => script.url.startsWith(SOURCE))
    .flatMap((script) => script.functions)
    .filter((fn) => fn.ranges[0]!.count > 0);
  if (called.length === 0) throw new Error(`nothing under ${SOURCE} ran, so there is nothing to count`);
  const uncounted = called.filter((fn) => !fn.isBlockCoverage).map((fn) => fn.functionName || "(anonymous)");
  if (uncounted.length > 0) {
    throw new Error(`no block counts for ${uncounted.join(", ")}: import scaling.ts before anything from src/`);
  }
  return called.flatMap((fn) => fn.ranges).reduce((sum, range) => sum + range.count, scanned);
}

/** Runs the work with `BUILTINS` wrapped, and returns the lengths they were called on, added up. */
function countingBuiltins(work: () => unknown): number {
  let scanned = 0;
  const restore: (() => void)[] = [];
  try {
    for (const [prototype, names] of BUILTINS) {
      for (const name of names) {
        const descriptor = Object.getOwnPropertyDescriptor(prototype, name)!;
        const original = descriptor.value as (...args: unknown[]) => unknown;
        const wrapper = function (this: { length?: number; size?: number }, ...args: unknown[]): unknown {
          scanned += this.length ?? this.size ?? 0;
          return Reflect.apply(original, this, args);
        };
        restore.push(() => Object.defineProperty(prototype, name, descriptor));
        Object.defineProperty(prototype, name, { ...descriptor, value: wrapper });
      }
    }
    scanned = 0; // the loops above went through the array iterator they had just wrapped
    work();
  } finally {
    // By index: a `for...of` here would go through the wrapped iterator.
    for (let i = 0; i < restore.length; i++) restore[i]!();
  }
  return scanned;
}

/** The counts since the last call. The session is in-process, so its callback runs before `post` returns. */
function takeCoverage(): Profiler.ScriptCoverage[] {
  let result: Profiler.ScriptCoverage[] | undefined;
  session.post("Profiler.takePreciseCoverage", (error, taken) => {
    if (error) throw error;
    result = taken.result;
  });
  if (!result) throw new Error("the inspector gave no coverage");
  return result;
}
