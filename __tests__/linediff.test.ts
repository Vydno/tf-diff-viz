import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_EDITS, diffLines, foldDiff, splitLines, type DiffOp } from "../src/core/linediff";

/** Rebuild both sides from the ops: every line accounted for, in order. */
function replay(a: readonly string[], b: readonly string[], ops: readonly DiffOp[]): { a: string[]; b: string[] } {
  const outA: string[] = [];
  const outB: string[] = [];
  let i = 0;
  let j = 0;
  for (const op of ops) {
    expect(op.n).toBeGreaterThan(0);
    if (op.op !== "insert") expect(op.a).toBe(i);
    if (op.op !== "delete") expect(op.b).toBe(j);
    for (let k = 0; k < op.n; k++) {
      if (op.op === "equal") {
        expect(a[i]).toBe(b[j]);
        outA.push(a[i++]!);
        outB.push(b[j++]!);
      } else if (op.op === "delete") {
        outA.push(a[i++]!);
      } else {
        outB.push(b[j++]!);
      }
    }
  }
  return { a: outA, b: outB };
}

/** Length of a longest common subsequence, the slow and obvious way. */
function lcs(a: readonly string[], b: readonly string[]): number {
  const row = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j]!;
      row[j] = a[i - 1] === b[j - 1] ? diag + 1 : Math.max(row[j]!, row[j - 1]!);
      diag = up;
    }
  }
  return row[b.length]!;
}

const equalLines = (ops: readonly DiffOp[]) => ops.filter((op) => op.op === "equal").reduce((n, op) => n + op.n, 0);

/** mulberry32: a seeded generator, so the random cases are the same every run. */
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("splitLines", () => {
  it("splits on \\n and notes a final line break", () => {
    expect(splitLines("a\nb")).toEqual({ lines: ["a", "b"], finalNewline: false });
    expect(splitLines("a\nb\n")).toEqual({ lines: ["a", "b"], finalNewline: true });
    expect(splitLines("")).toEqual({ lines: [""], finalNewline: false });
    expect(splitLines("\n")).toEqual({ lines: [""], finalNewline: true });
  });

  it("keeps a carriage return as part of its line", () => {
    expect(splitLines("a\r\nb\r\n")).toEqual({ lines: ["a\r", "b\r"], finalNewline: true });
  });
});

describe("diffLines", () => {
  it("handles empty sides", () => {
    expect(diffLines([], [])).toEqual({ ops: [], aligned: true });
    expect(diffLines([], ["x", "y"]).ops).toEqual([{ op: "insert", a: 0, b: 0, n: 2 }]);
    expect(diffLines(["x", "y"], []).ops).toEqual([{ op: "delete", a: 0, b: 0, n: 2 }]);
  });

  it("finds nothing to do between identical sides", () => {
    const lines = ["a", "b", "c"];
    expect(diffLines(lines, [...lines])).toEqual({ ops: [{ op: "equal", a: 0, b: 0, n: 3 }], aligned: true });
  });

  it("reports a pure insert and a pure delete in place", () => {
    expect(diffLines(["a", "c"], ["a", "b", "c"]).ops).toEqual([
      { op: "equal", a: 0, b: 0, n: 1 },
      { op: "insert", a: 1, b: 1, n: 1 },
      { op: "equal", a: 1, b: 2, n: 1 },
    ]);
    expect(diffLines(["a", "b", "c"], ["a", "c"]).ops).toEqual([
      { op: "equal", a: 0, b: 0, n: 1 },
      { op: "delete", a: 1, b: 1, n: 1 },
      { op: "equal", a: 2, b: 1, n: 1 },
    ]);
  });

  it("puts the deletes of a change before its inserts", () => {
    expect(diffLines(["a", "x", "c"], ["a", "y", "c"]).ops).toEqual([
      { op: "equal", a: 0, b: 0, n: 1 },
      { op: "delete", a: 1, b: 1, n: 1 },
      { op: "insert", a: 2, b: 1, n: 1 },
      { op: "equal", a: 2, b: 2, n: 1 },
    ]);
  });

  it("tells CRLF lines from LF ones", () => {
    const a = splitLines("one\r\ntwo\r\n").lines;
    const b = splitLines("one\ntwo\n").lines;
    const { ops } = diffLines(a, b);
    expect(equalLines(ops)).toBe(0);
    expect(replay(a, b, ops)).toEqual({ a, b });
  });

  it("compares unicode and astral lines exactly, and treats __proto__ as a line", () => {
    const a = ["é", "é", "😀", "__proto__", "constructor"];
    const b = ["é", "😀", "😁", "__proto__", "toString"];
    const { ops } = diffLines(a, b);
    expect(replay(a, b, ops)).toEqual({ a, b });
    expect(equalLines(ops)).toBe(lcs(a, b));
  });

  it("finds a shortest edit script on random inputs, and the same one every run", () => {
    const rnd = prng(7);
    for (let round = 0; round < 300; round++) {
      const alphabet = 1 + Math.floor(rnd() * 5);
      const make = () => Array.from({ length: Math.floor(rnd() * 25) }, () => String.fromCharCode(97 + Math.floor(rnd() * alphabet)));
      const a = make();
      const b = make();
      const first = diffLines(a, b);
      expect(first.aligned).toBe(true);
      expect(replay(a, b, first.ops)).toEqual({ a, b });
      expect(equalLines(first.ops)).toBe(lcs(a, b));
      expect(diffLines(a, b)).toEqual(first);
    }
  });

  it("stays fast and bounded on two 20,000-line values with nothing in common", () => {
    const a = Array.from({ length: 20_000 }, (_, i) => `before ${i}`);
    const b = Array.from({ length: 20_000 }, (_, i) => `after ${i}`);
    const started = performance.now();
    const result = diffLines(a, b);
    const took = performance.now() - started;
    expect(result.aligned).toBe(false);
    expect(result.ops).toEqual([
      { op: "delete", a: 0, b: 0, n: 20_000 },
      { op: "insert", a: 20_000, b: 0, n: 20_000 },
    ]);
    // The edit bound stops the search long before the quadratic worst case.
    expect(took).toBeLessThan(2_000);
  });

  it("gives up past the edit bound even when the sides interleave", () => {
    // Every other line differs: D grows with the length, the trimmed ends do not help.
    const a = Array.from({ length: 6_000 }, (_, i) => (i % 2 === 0 ? `same ${i}` : `a ${i}`));
    const b = Array.from({ length: 6_000 }, (_, i) => (i % 2 === 0 ? `same ${i}` : `b ${i}`));
    const result = diffLines(a, b);
    expect(result.aligned).toBe(false);
    expect(replay(a, b, result.ops)).toEqual({ a, b });
    const within = diffLines(a.slice(0, 400), b.slice(0, 400));
    expect(within.aligned).toBe(true);
    expect(equalLines(within.ops)).toBe(200);
    expect(DEFAULT_MAX_EDITS).toBe(1000);
  });

  it("gives up when the step budget runs out, and still describes both sides", () => {
    const a = Array.from({ length: 300 }, (_, i) => `a${i % 7}`);
    const b = Array.from({ length: 300 }, (_, i) => `a${i % 5}`);
    const result = diffLines(a, b, { maxCost: 50 });
    expect(result.aligned).toBe(false);
    expect(replay(a, b, result.ops)).toEqual({ a, b });
  });

  it("finds one changed line in 50,000 at once", () => {
    const a = Array.from({ length: 50_000 }, (_, i) => `line ${i}`);
    const b = [...a];
    b[31_337] = "changed";
    const started = performance.now();
    const result = diffLines(a, b);
    expect(performance.now() - started).toBeLessThan(500);
    expect(result).toEqual({
      ops: [
        { op: "equal", a: 0, b: 0, n: 31_337 },
        { op: "delete", a: 31_337, b: 31_337, n: 1 },
        { op: "insert", a: 31_338, b: 31_337, n: 1 },
        { op: "equal", a: 31_338, b: 31_338, n: 18_662 },
      ],
      aligned: true,
    });
  });
});

describe("foldDiff", () => {
  const ops = (a: string[], b: string[]) => diffLines(a, b).ops;
  const lines = (n: number, tag = "l") => Array.from({ length: n }, (_, i) => `${tag}${i}`);

  it("keeps three lines of context around a change and folds the rest with exact ranges", () => {
    const a = lines(30);
    const b = [...a];
    b[15] = "changed";
    expect(foldDiff(ops(a, b))).toEqual([
      { kind: "fold", a: 0, b: 0, n: 12 },
      { kind: "context", a: 12, b: 12, n: 3 },
      { kind: "change", a: 15, b: 15, del: 1, ins: 1 },
      { kind: "context", a: 16, b: 16, n: 3 },
      { kind: "fold", a: 19, b: 19, n: 11 },
    ]);
  });

  it("numbers the two sides apart once lines were added", () => {
    const a = lines(20);
    const b = [...a.slice(0, 2), "new1", "new2", ...a.slice(2)];
    expect(foldDiff(ops(a, b))).toEqual([
      { kind: "context", a: 0, b: 0, n: 2 },
      { kind: "change", a: 2, b: 2, del: 0, ins: 2 },
      { kind: "context", a: 2, b: 4, n: 3 },
      { kind: "fold", a: 5, b: 7, n: 15 },
    ]);
  });

  it("does not fold a run that would hide fewer than two lines", () => {
    const a = lines(9);
    const b = [...a];
    b[0] = "x";
    b[8] = "y";
    // Seven unchanged lines between: 3 + 3 kept, one left, so nothing folds.
    expect(foldDiff(ops(a, b)).map((s) => s.kind)).toEqual(["change", "context", "change"]);
    const c = lines(10);
    const d = [...c];
    d[0] = "x";
    d[9] = "y";
    expect(foldDiff(ops(c, d))).toEqual([
      { kind: "change", a: 0, b: 0, del: 1, ins: 1 },
      { kind: "context", a: 1, b: 1, n: 3 },
      { kind: "fold", a: 4, b: 4, n: 2 },
      { kind: "context", a: 6, b: 6, n: 3 },
      { kind: "change", a: 9, b: 9, del: 1, ins: 1 },
    ]);
  });

  it("folds an unchanged value whole", () => {
    expect(foldDiff(ops(lines(10), lines(10)))).toEqual([{ kind: "fold", a: 0, b: 0, n: 10 }]);
  });

  it("folds nothing when asked to show a value whole, and still joins a removal to its addition", () => {
    const a = lines(30);
    const b = [...a];
    b[2] = "x";
    b.splice(25, 0, "y", "z");
    expect(foldDiff(ops(a, b), 0, Infinity)).toEqual([
      { kind: "context", a: 0, b: 0, n: 2 },
      { kind: "change", a: 2, b: 2, del: 1, ins: 1 },
      { kind: "context", a: 3, b: 3, n: 22 },
      { kind: "change", a: 25, b: 25, del: 0, ins: 2 },
      { kind: "context", a: 25, b: 27, n: 5 },
    ]);
    expect(foldDiff(ops(lines(10), lines(10)), 0, Infinity)).toEqual([{ kind: "context", a: 0, b: 0, n: 10 }]);
  });
});
