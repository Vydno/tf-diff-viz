/**
 * A line diff for long attribute values: a policy, a chart's values, a script.
 *
 * The values come from the plan, or from a model a pull request can write, so
 * every input may be hostile and huge. The work is bounded whatever the input:
 *
 * - The common prefix and suffix are trimmed first, in linear time, so one
 *   changed line in 50,000 is cheap.
 * - What is left goes through Myers' O((N+M)·D) algorithm, which stops once
 *   more than `maxEdits` lines differ or after `maxCost` steps, whichever
 *   comes first. Memory is O(D²) for the trace, D ≤ `maxEdits`, never
 *   O(N·M).
 * - Past either bound the middle is reported as removed, then added, which is
 *   still a correct edit script, just not the shortest one, and `aligned` is
 *   false so the page can say so.
 *
 * Output depends on the input only: no clock, no randomness.
 */

/** Lines of a value, split on "\n". A carriage return stays part of its line. */
export interface SplitText {
  lines: string[];
  /** The text ends with "\n"; that last empty piece is not listed as a line. */
  finalNewline: boolean;
}

export function splitLines(text: string): SplitText {
  const lines = text.split("\n");
  const finalNewline = lines.length > 1 && lines[lines.length - 1] === "";
  if (finalNewline) lines.pop();
  return { lines, finalNewline };
}

export type DiffOpKind = "equal" | "delete" | "insert";

/** `n` lines from index `a` of the old side and/or index `b` of the new one. */
export interface DiffOp {
  op: DiffOpKind;
  a: number;
  b: number;
  n: number;
}

export interface LineDiff {
  /** Equal runs and change regions; in a region, deletes come before inserts. */
  ops: DiffOp[];
  /** False when a bound stopped the search and the middle is removed, then added. */
  aligned: boolean;
}

export interface DiffLimits {
  /** Most differing lines the search looks for. */
  maxEdits?: number;
  /** Most comparisons and steps the search may spend. */
  maxCost?: number;
}

export const DEFAULT_MAX_EDITS = 1000;
export const DEFAULT_MAX_COST = 10_000_000;

const EQUAL = 0;
const DELETE = 1;
const INSERT = 2;

/**
 * Myers' greedy forward search on interned lines. Returns the steps from the
 * start (EQUAL, DELETE or INSERT, one per line) or `undefined` past a bound.
 */
function myers(a: Int32Array, b: Int32Array, maxEdits: number, maxCost: number): Uint8Array | undefined {
  const n = a.length;
  const m = b.length;
  const max = Math.min(n + m, maxEdits);
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  // Per round d, the furthest x on diagonals -d..d: (D+1)² values in all.
  const trace: Int32Array[] = [];
  let cost = 0;

  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && v[off + k - 1]! < v[off + k + 1]!);
      let x = down ? v[off + k + 1]! : v[off + k - 1]! + 1;
      let y = x - k;
      const start = x;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      cost += x - start + 1;
      v[off + k] = x;
      if (x >= n && y >= m) {
        trace.push(v.slice(off - d, off + d + 1));
        return backtrack(trace, n, m);
      }
    }
    trace.push(v.slice(off - d, off + d + 1));
    if (cost > maxCost) return undefined;
  }
  return undefined;
}

function backtrack(trace: readonly Int32Array[], n: number, m: number): Uint8Array {
  const steps = new Uint8Array(n + m);
  let at = steps.length;
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const prev = trace[d - 1]!;
    // prev holds diagonals -(d-1)..(d-1) at indexes 0..2d-2.
    const at_ = (k: number) => prev[k + d - 1]!;
    const k = x - y;
    const down = k === -d || (k !== d && at_(k - 1) < at_(k + 1));
    const prevK = down ? k + 1 : k - 1;
    const prevX = at_(prevK);
    const prevY = prevX - prevK;
    const startX = down ? prevX : prevX + 1;
    while (x > startX) {
      steps[--at] = EQUAL;
      x--;
      y--;
    }
    steps[--at] = down ? INSERT : DELETE;
    x = prevX;
    y = prevY;
  }
  while (x > 0) {
    steps[--at] = EQUAL;
    x--;
    y--;
  }
  // Every step fills one slot: equal steps move both sides but use one slot,
  // so the script starts at `at`, not at 0.
  return steps.subarray(at);
}

function push(ops: DiffOp[], op: DiffOpKind, a: number, b: number, n: number): void {
  if (n <= 0) return;
  const last = ops[ops.length - 1];
  if (last && last.op === op && last.a + (op === "insert" ? 0 : last.n) === a && last.b + (op === "delete" ? 0 : last.n) === b) {
    last.n += n;
    return;
  }
  ops.push({ op, a, b, n });
}

/** Turn single steps into runs, with each change region's deletes first. */
function runs(steps: Uint8Array, a0: number, b0: number, ops: DiffOp[]): void {
  let x = a0;
  let y = b0;
  let i = 0;
  while (i < steps.length) {
    if (steps[i] === EQUAL) {
      let n = 0;
      while (i < steps.length && steps[i] === EQUAL) {
        n++;
        i++;
      }
      push(ops, "equal", x, y, n);
      x += n;
      y += n;
      continue;
    }
    let del = 0;
    let ins = 0;
    while (i < steps.length && steps[i] !== EQUAL) {
      if (steps[i] === DELETE) del++;
      else ins++;
      i++;
    }
    push(ops, "delete", x, y, del);
    push(ops, "insert", x + del, y, ins);
    x += del;
    y += ins;
  }
}

/** Diff two lists of lines. Lines compare as exact strings. */
export function diffLines(a: readonly string[], b: readonly string[], limits: DiffLimits = {}): LineDiff {
  const maxEdits = Math.max(0, Math.floor(limits.maxEdits ?? DEFAULT_MAX_EDITS));
  const maxCost = Math.max(0, limits.maxCost ?? DEFAULT_MAX_COST);
  const n = a.length;
  const m = b.length;

  let pre = 0;
  while (pre < n && pre < m && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < n - pre && suf < m - pre && a[n - 1 - suf] === b[m - 1 - suf]) suf++;

  const ops: DiffOp[] = [];
  push(ops, "equal", 0, 0, pre);
  const midA = n - pre - suf;
  const midB = m - pre - suf;
  let aligned = true;

  if (midA === 0 || midB === 0) {
    push(ops, "delete", pre, pre, midA);
    push(ops, "insert", pre + midA, pre, midB);
  } else {
    // Interned, so the search compares integers. A Map, not an object:
    // lines come from the plan, and "__proto__" is an ordinary line.
    const ids = new Map<string, number>();
    const intern = (line: string): number => {
      let id = ids.get(line);
      if (id === undefined) {
        id = ids.size;
        ids.set(line, id);
      }
      return id;
    };
    const ia = new Int32Array(midA);
    const ib = new Int32Array(midB);
    for (let i = 0; i < midA; i++) ia[i] = intern(a[pre + i]!);
    for (let i = 0; i < midB; i++) ib[i] = intern(b[pre + i]!);
    const steps = myers(ia, ib, maxEdits, maxCost);
    if (steps) {
      runs(steps, pre, pre, ops);
    } else {
      aligned = false;
      push(ops, "delete", pre, pre, midA);
      push(ops, "insert", pre + midA, pre, midB);
    }
  }
  push(ops, "equal", n - suf, m - suf, suf);
  return { ops, aligned };
}

/**
 * What a reader sees of a diff: change regions, the unchanged lines kept
 * around them as context, and folds for the unchanged lines in between.
 * Indexes are 0-based; a fold or context run covers `n` lines from `a` on
 * the old side and from `b` on the new one.
 */
export type Segment =
  | { kind: "change"; a: number; b: number; del: number; ins: number }
  | { kind: "context"; a: number; b: number; n: number }
  | { kind: "fold"; a: number; b: number; n: number };

/**
 * Unchanged runs keep `context` lines next to each change and fold the rest,
 * but only when that hides at least `minFold` lines: a fold of one line is no
 * shorter than the line. A run with no change on either side folds whole.
 */
export function foldDiff(ops: readonly DiffOp[], context = 3, minFold = 2): Segment[] {
  const out: Segment[] = [];
  const changeAt: boolean[] = ops.map((op) => op.op !== "equal");
  const firstChange = changeAt.indexOf(true);
  const lastChange = changeAt.lastIndexOf(true);
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    if (op.op !== "equal") {
      const prev = out[out.length - 1];
      if (prev && prev.kind === "change" && prev.a + prev.del === op.a && prev.b + prev.ins === op.b) {
        if (op.op === "delete") prev.del += op.n;
        else prev.ins += op.n;
      } else {
        out.push({ kind: "change", a: op.a, b: op.b, del: op.op === "delete" ? op.n : 0, ins: op.op === "insert" ? op.n : 0 });
      }
      continue;
    }
    const head = firstChange !== -1 && i > firstChange ? context : 0;
    const tail = lastChange !== -1 && i < lastChange ? context : 0;
    const hidden = op.n - head - tail;
    if (hidden < Math.max(1, minFold)) {
      out.push({ kind: "context", a: op.a, b: op.b, n: op.n });
      continue;
    }
    if (head > 0) out.push({ kind: "context", a: op.a, b: op.b, n: head });
    out.push({ kind: "fold", a: op.a + head, b: op.b + head, n: hidden });
    if (tail > 0) out.push({ kind: "context", a: op.a + head + hidden, b: op.b + head + hidden, n: tail });
  }
  return out;
}
