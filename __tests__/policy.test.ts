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
    expect(decide(counts({ delete: 5 }), true, "none", "5 to destroy").conclusion).toBe("success");
  });

  it("fails an errored plan under every other policy", () => {
    for (const policy of ["error", "destroy", "changes"] as const) {
      expect(decide(emptyCounts(), true, policy, undefined).conclusion).toBe("failure");
    }
  });

  it("ignores destructive changes under the error policy", () => {
    expect(decide(counts({ delete: 3 }), false, "error", "3 to destroy").conclusion).toBe("success");
  });

  it("fails on destroy and on replace under the destroy policy", () => {
    expect(decide(counts({ delete: 1 }), false, "destroy", "1 to destroy").conclusion).toBe("failure");
    expect(decide(counts({ replace: 1 }), false, "destroy", "1 to replace").conclusion).toBe("failure");
    expect(decide(counts({ create: 9 }), false, "destroy", "9 to add").conclusion).toBe("success");
  });

  it("fails on any change under the changes policy", () => {
    expect(decide(counts({ create: 1 }), false, "changes", "1 to add")).toEqual({
      conclusion: "failure",
      reason: "1 resource(s) would change and fail-on is set to changes.",
    });
    expect(decide(counts({ read: 4 }), false, "changes", "4 data sources to read")).toEqual({
      conclusion: "failure",
      reason: "The plan has changes (4 data sources to read) and fail-on is set to changes.",
    });
    expect(decide(counts({ "no-op": 4 }), false, "changes", undefined).conclusion).toBe("success");
  });

  it("does not take forgetting a resource for destroying it", () => {
    expect(decide(counts({ forget: 2 }), false, "destroy", "2 to forget").conclusion).toBe("success");
    expect(decide(counts({ forget: 2 }), false, "changes", "2 to forget").conclusion).toBe("failure");
  });

  it("explains itself", () => {
    expect(decide(counts({ delete: 2 }), false, "destroy", "2 to destroy").reason).toContain("2 resource(s)");
  });
});
