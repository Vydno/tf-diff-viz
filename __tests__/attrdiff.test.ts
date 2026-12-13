import { describe, expect, it } from "vitest";
import { diffAttributes } from "../src/core/attrdiff";

describe("diffAttributes", () => {
  it("emits only changed scalars and counts the rest as unchanged", () => {
    const result = diffAttributes(
      { a: 1, b: "same", c: true },
      { a: 2, b: "same", c: true },
      {},
      {},
      {},
    );
    expect(result.attrs).toHaveLength(1);
    expect(result.attrs[0]).toMatchObject({ path: "a", before: 1, after: 2, kind: "update" });
    expect(result.unchangedCount).toBe(2);
  });

  it("descends into nested blocks and renders terraform style paths", () => {
    const result = diffAttributes(
      { root_block_device: [{ volume_size: 20, encrypted: false }] },
      { root_block_device: [{ volume_size: 40, encrypted: false }] },
      {},
      {},
      {},
    );
    expect(result.attrs.map((a) => a.path)).toEqual(["root_block_device[0].volume_size"]);
  });

  it("quotes map keys that are not valid identifiers", () => {
    const result = diffAttributes(
      { tags: { "kubernetes.io/cluster": "owned" } },
      { tags: { "kubernetes.io/cluster": "shared" } },
      {},
      {},
      {},
    );
    expect(result.attrs[0]?.path).toBe('tags["kubernetes.io/cluster"]');
  });

  it("marks computed values as unknown and never invents an after value", () => {
    const result = diffAttributes(
      { id: "old" },
      { id: null },
      { id: true },
      {},
      {},
    );
    expect(result.attrs[0]).toMatchObject({ path: "id", unknown: true, after: undefined });
  });

  it("surfaces attributes that exist only in the unknown tree", () => {
    // A newly computed attribute has no key in `after` at all.
    const result = diffAttributes({}, {}, { arn: true }, {}, {});
    expect(result.attrs.map((a) => a.path)).toEqual(["arn"]);
    expect(result.attrs[0]?.unknown).toBe(true);
  });

  it("redacts sensitive values on both sides", () => {
    const result = diffAttributes(
      { password: "old-secret" },
      { password: "new-secret" },
      {},
      { password: true },
      { password: true },
    );
    const attr = result.attrs[0]!;
    expect(attr.beforeSensitive).toBe(true);
    expect(attr.afterSensitive).toBe(true);
    expect(attr.before).toBeUndefined();
    expect(attr.after).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("hides sensitive values that did not actually change", () => {
    const result = diffAttributes(
      { password: "same-secret" },
      { password: "same-secret" },
      {},
      { password: true },
      { password: true },
    );
    expect(result.attrs).toHaveLength(0);
    expect(result.unchangedCount).toBe(1);
  });

  it("propagates a sensitive marker down a whole subtree", () => {
    const result = diffAttributes(
      { config: { user: "a", token: "t1" } },
      { config: { user: "b", token: "t2" } },
      {},
      { config: true },
      { config: true },
    );
    expect(result.attrs).toHaveLength(1);
    expect(result.attrs[0]?.path).toBe("config");
    expect(JSON.stringify(result)).not.toContain("t1");
  });

  it("flags attributes listed in replace_paths, including nested children", () => {
    const result = diffAttributes(
      { image_id: "old", root_block_device: [{ size: 10 }] },
      { image_id: "new", root_block_device: [{ size: 20 }] },
      {},
      {},
      {},
      { replacePaths: [["image_id"], ["root_block_device"]] },
    );
    expect(result.attrs.every((a) => a.forcesReplacement)).toBe(true);
  });

  it("treats a container turning into a scalar as a single leaf change", () => {
    const result = diffAttributes({ a: { b: 1 } }, { a: "scalar" }, {}, {}, {});
    expect(result.attrs).toHaveLength(1);
    expect(result.attrs[0]).toMatchObject({ path: "a", after: "scalar" });
  });

  it("reports added and removed list elements", () => {
    const result = diffAttributes({ ids: ["a", "b"] }, { ids: ["a", "b", "c"] }, {}, {}, {});
    expect(result.attrs).toHaveLength(1);
    expect(result.attrs[0]).toMatchObject({ path: "ids[2]", kind: "add", after: "c" });
  });

  it("treats every attribute as an addition when before is null", () => {
    const result = diffAttributes(null, { name: "app", count: 2 }, {}, {}, {});
    expect(result.attrs.map((a) => a.kind)).toEqual(["add", "add"]);
  });

  it("stops emitting once maxAttrs is reached", () => {
    const before: Record<string, number> = {};
    const after: Record<string, number> = {};
    for (let i = 0; i < 50; i++) {
      before[`k${i}`] = i;
      after[`k${i}`] = i + 1;
    }
    const result = diffAttributes(before, after, {}, {}, {}, { maxAttrs: 10 });
    expect(result.attrs).toHaveLength(10);
    expect(result.truncated).toBe(true);
  });

  it("collapses values deeper than maxDepth into a single row", () => {
    const result = diffAttributes(
      { a: { b: { c: { d: 1 } } } },
      { a: { b: { c: { d: 2 } } } },
      {},
      {},
      {},
      { maxDepth: 2 },
    );
    expect(result.attrs).toHaveLength(1);
    expect(result.attrs[0]?.path).toBe("a.b");
  });
});

describe("diffAttributes unknown value classification", () => {
  it("classifies a recomputed existing attribute as an update, not a removal", () => {
    // `after` has no `id` key at all when terraform marks it unknown.
    const result = diffAttributes({ id: "lt-999" }, {}, { id: true }, {}, {});
    expect(result.attrs[0]).toMatchObject({ path: "id", kind: "update", before: "lt-999" });
  });

  it("classifies a brand new computed attribute as an addition", () => {
    const result = diffAttributes({}, {}, { arn: true }, {}, {});
    expect(result.attrs[0]).toMatchObject({ path: "arn", kind: "add", before: undefined });
  });
});
