import { describe, expect, it } from "vitest";
import { decide, parseFailOn } from "../src/core/policy";
import { emptyCounts } from "../src/core/types";

const counts = (over: Partial<ReturnType<typeof emptyCounts>>) => ({ ...emptyCounts(), ...over });

describe("parseFailOn", () => {
  it("defaults to error", () => {
    expect(parseFailOn(undefined)).toBe("error");
    expect(parseFailOn("")).toBe("error");
  });

  it("is case and whitespace insensitive", () => {
    expect(parseFailOn("  DESTROY ")).toBe("destroy");
  });

  it("rejects unknown values instead of silently passing", () => {
    expect(() => parseFailOn("destroy-everything")).toThrow(/Invalid fail-on/);
  });
});

describe("decide", () => {
  it("never fails when fail-on is none, even for an errored plan", () => {
    expect(decide(counts({ delete: 5 }), true, "none").conclusion).toBe("success");
  });

  it("fails an errored plan under every other policy", () => {
    for (const policy of ["error", "destroy", "changes"] as const) {
      expect(decide(emptyCounts(), true, policy).conclusion).toBe("failure");
    }
  });

  it("ignores destructive changes under the error policy", () => {
    expect(decide(counts({ delete: 3 }), false, "error").conclusion).toBe("success");
  });

  it("fails on destroy and on replace under the destroy policy", () => {
    expect(decide(counts({ delete: 1 }), false, "destroy").conclusion).toBe("failure");
    expect(decide(counts({ replace: 1 }), false, "destroy").conclusion).toBe("failure");
    expect(decide(counts({ create: 9 }), false, "destroy").conclusion).toBe("success");
  });

  it("fails on any change under the changes policy", () => {
    expect(decide(counts({ create: 1 }), false, "changes").conclusion).toBe("failure");
    expect(decide(counts({ read: 4 }), false, "changes").conclusion).toBe("success");
  });

  it("explains itself", () => {
    expect(decide(counts({ delete: 2 }), false, "destroy").reason).toContain("2 resource(s)");
  });
});
