import { Session, type Profiler } from "node:inspector";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { setFlagsFromString } from "node:v8";

/**
 * How a piece of work grows with its size, for tests that guard against
 * quadratic behaviour. It counts what the code runs instead of timing it, so
 * the result is the same on a busy machine as on an idle one: V8's block
 * coverage says how often each function, loop body and branch under `src/`
 * ran, and the sum of those is the count.
 *
 * `prepare(n)` builds the input for size n, uncounted, and returns the work
 * to count, at size n and at `factor` times n. `ratio` is the large count
 * over `factor` times the small one: about 1 for work linear in n, up to
 * `factor` for quadratic work.
 *
 * Two limits. A built-in counts as the one block that calls it, however long
 * it runs: a callback given to `find` or `filter` is counted, the scan inside
 * `includes`, `join` or a spread is not. And V8 counts blocks only in
 * functions first called after counting began, which is when this module
 * loads: import it before anything from `src/`. `growth` throws otherwise.
 */
export interface Growth {
  small: number;
  large: number;
  ratio: number;
}

const SOURCE = pathToFileURL(join(__dirname, "..", "src") + sep).href;

const session = new Session();
session.connect();
session.post("Profiler.enable");
startCoverage();

export function growth(prepare: (n: number) => () => unknown, n: number, factor: number): Growth {
  const one = prepare(n);
  const many = prepare(n * factor);
  // Optimized code does not count function calls, and when V8 optimizes a
  // function depends on timing. So the optimizers are off while counting, and
  // starting coverage again drops the code optimized before. Maglev stays off:
  // whether it was on differs between Node versions and cannot be asked.
  setFlagsFromString("--no-maglev");
  setFlagsFromString("--no-opt");
  try {
    startCoverage();
    one(); // so that what is worked out once and kept is in neither count
    const small = count(one);
    const large = count(many);
    return { small, large, ratio: large / (small * factor) };
  } finally {
    setFlagsFromString("--opt");
  }
}

function startCoverage(): void {
  session.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true }, (error) => {
    if (error) throw error;
  });
}

/** How many blocks under `src/` the work runs. */
function count(work: () => unknown): number {
  takeCoverage(); // sets every count back to zero
  work();
  const called = takeCoverage()
    .filter((script) => script.url.startsWith(SOURCE))
    .flatMap((script) => script.functions)
    .filter((fn) => fn.ranges[0]!.count > 0);
  if (called.length === 0) throw new Error(`nothing under ${SOURCE} ran, so there is nothing to count`);
  const uncounted = called.filter((fn) => !fn.isBlockCoverage).map((fn) => fn.functionName || "(anonymous)");
  if (uncounted.length > 0) {
    throw new Error(`no block counts for ${uncounted.join(", ")}: import scaling.ts before anything from src/`);
  }
  return called.flatMap((fn) => fn.ranges).reduce((sum, range) => sum + range.count, 0);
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
