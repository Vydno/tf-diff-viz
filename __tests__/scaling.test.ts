import { describe, expect, it } from "vitest";
import { growth } from "./scaling"; // before src/: see there
import { matchable } from "../src/core/drift";
import { jsonBytes } from "../src/core/outputs";

/* The helper behind the scaling tests: were it to miss work, they would pass whatever the code did. */

/** A test's work must run something under src/; this is the least of it. */
const touch = () => matchable("a");

describe("growth", () => {
  it("is 1 for linear work", () => {
    const { ratio } = growth((n) => () => jsonBytes("\n".repeat(n)), 100, 8);
    expect(ratio).toBeGreaterThan(0.95);
    expect(ratio).toBeLessThan(1.05);
  });

  it("sees quadratic work in calls, in loops and inside built-ins", () => {
    const works: Record<string, (n: number) => () => unknown> = {
      calls: (n) => () => {
        for (let i = 0; i < n * n; i++) touch();
      },
      // One call, so only the count of the loop body inside it grows.
      "loop body": (n) => () => jsonBytes("\n".repeat(n * n)),
      "array includes": (n) => () => {
        const items = Array.from({ length: n }, (_, i) => i);
        for (let i = 0; i < n; i++) items.includes(-1);
        touch();
      },
      "map copied": (n) => () => {
        let map = new Map<number, number>();
        for (let i = 0; i < n; i++) map = new Map(map).set(i, i);
        touch();
      },
      "string read back": (n) => () => {
        let text = "";
        for (let i = 0; i < n; i++) {
          text += "x";
          text.includes("y");
        }
        touch();
      },
    };
    for (const [name, prepare] of Object.entries(works)) {
      const { ratio } = growth(prepare, 100, 8);
      expect(ratio, name).toBeGreaterThan(6);
      expect(ratio, name).toBeLessThan(8.1);
    }
  });

  it("refuses a ratio too low for linear work", () => {
    expect(() => growth(() => () => touch(), 100, 8)).toThrow("the count misses work");
  });

  it("puts the built-ins back, also when the work throws", () => {
    const builtins = () =>
      [Array, String, Map, Set].map(({ prototype }) => Object.getOwnPropertyDescriptors(prototype));
    const before = builtins();
    const includes = Array.prototype.includes;
    let during: unknown;
    const failing = () => () => {
      during = Array.prototype.includes;
      throw new Error("work failed");
    };
    // The first run of the work is not counted; let that one pass.
    let runs = 0;
    expect(() => growth(() => () => (runs++ === 0 ? touch() : failing()()), 1, 8)).toThrow("work failed");
    expect(during).not.toBe(includes);
    const after = builtins();
    before.forEach((descriptors, i) => {
      for (const key of Reflect.ownKeys(descriptors)) {
        const was = Reflect.get(descriptors, key) as PropertyDescriptor;
        const is = Reflect.get(after[i]!, key) as PropertyDescriptor;
        expect(is.value === was.value && is.writable === was.writable && is.enumerable === was.enumerable, String(key)).toBe(true);
      }
    });
  });
});
