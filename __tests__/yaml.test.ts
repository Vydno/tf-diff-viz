import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseYaml, YamlError } from "../src/discover/yaml";

const parse = (lines: string[]): unknown => parseYaml(lines.join("\n"));

describe("parseYaml", () => {
  it("parses the shipped example config", () => {
    const source = readFileSync(join(__dirname, "..", ".tf-diff-viz.example.yml"), "utf8");
    expect(parseYaml(source)).toEqual({
      defaults: { watch: ["modules/**", ".tflint.hcl"] },
      workspaces: [
        { name: "staging", dir: "envs/staging" },
        { name: "production", dir: "envs/production", watch: ["policies/production/**"] },
        {
          name: "platform",
          dir: "envs/platform",
          aws_role: "arn:aws:iam::222222222222:role/terraform-plan",
          aws_region: "eu-west-1",
        },
        { name: "shared / qa", dir: "infra/shared", workspace: "qa" },
      ],
    });
  });

  it("types plain scalars", () => {
    expect(
      parse([
        "a: 1",
        "b: -2.5",
        "c: true",
        "d: False",
        "e: null",
        "f: ~",
        "g:",
        "h: text with spaces",
        "i: 1e3",
        "j: http://example.com:8080/x",
      ]),
    ).toEqual({
      a: 1,
      b: -2.5,
      c: true,
      d: false,
      e: null,
      f: null,
      g: null,
      h: "text with spaces",
      i: 1000,
      j: "http://example.com:8080/x",
    });
  });

  it("keeps leading zeros and oversized integers as strings", () => {
    expect(parse(["account: 012345678901", "big: 99999999999999999999"])).toEqual({
      account: "012345678901",
      big: "99999999999999999999",
    });
  });

  it("handles quoted scalars, escapes and # inside quotes", () => {
    expect(
      parse([
        `a: "x # not a comment" # comment`,
        `b: 'it''s'`,
        `c: "tab\\there"`,
        `d: it's fine # comment`,
        `"quoted key": 'v: w'`,
        `e: "*.tf"`,
      ]),
    ).toEqual({
      a: "x # not a comment",
      b: "it's",
      c: "tab\there",
      d: "it's fine",
      "quoted key": "v: w",
      e: "*.tf",
    });
  });

  it("parses nested blocks and sequences at the key's own indentation", () => {
    expect(
      parse([
        "top:",
        "  list:",
        "  - a",
        "  - b",
        "  map:",
        "    k: v",
        "items:",
        "- name: one",
        "  tags: [x, 'y, z', 3]",
        "-",
        "  name: two",
        "- - nested",
        "  - list",
        "- plain",
      ]),
    ).toEqual({
      top: { list: ["a", "b"], map: { k: "v" } },
      items: [
        { name: "one", tags: ["x", "y, z", 3] },
        { name: "two" },
        ["nested", "list"],
        "plain",
      ],
    });
  });

  it("parses single-line flow collections", () => {
    expect(parse(["a: {x: 1, y: [p, q], z: {n: null}}", "b: []", "c: {}", "d: [a, b,]"])).toEqual({
      a: { x: 1, y: ["p", "q"], z: { n: null } },
      b: [],
      c: {},
      d: ["a", "b"],
    });
  });

  it("accepts JSON and a leading document marker", () => {
    expect(parseYaml('{"workspaces": [{"dir": "a"}]}')).toEqual({ workspaces: [{ dir: "a" }] });
    expect(parse(["---", "a: 1"])).toEqual({ a: 1 });
    expect(parseYaml("# only a comment\n")).toBeUndefined();
  });

  it.each([
    ["anchors", ["a: &x 1"]],
    ["aliases", ["a: *x"]],
    ["tags", ["a: !!js/function 'x'"]],
    ["merge keys", ["a:", "  <<: {b: 1}"]],
    ["block scalars", ["a: |", "  text"]],
    ["folded scalars", ["a: >-", "  text"]],
    ["multiple documents", ["a: 1", "---", "b: 2"]],
    ["directives", ["%YAML 1.2", "a: 1"]],
    ["tab indentation", ["a:", "\tb: 1"]],
    ["duplicate keys", ["a: 1", "a: 2"]],
    ["prototype keys", ["__proto__: {x: 1}"]],
    ["prototype keys in flow", ["a: {constructor: 1}"]],
    ["bad indentation", ["a: 1", "  b: 2"]],
    ["multi-line plain scalars", ["a: one", "  two"]],
    ["multi-line flow", ["a: [x,", "  y]"]],
    ["unbalanced flow", ["a: [x]]"]],
    ["unterminated quotes", [`a: "x`]],
    ["ambiguous plain scalars", ["a: b: c"]],
    ["non-mapping lines", ["a: 1", "just text"]],
    ["broken JSON", ['{"a": ']],
  ])("rejects %s", (_name, lines) => {
    expect(() => parse(lines)).toThrow(YamlError);
  });

  it("reports the offending line", () => {
    expect(() => parse(["a: 1", "b: &anchor 2"])).toThrow(/line 2: anchors are not supported/);
  });

  it("bounds nesting depth and input size", () => {
    const deep = Array.from({ length: 40 }, (_, i) => `${" ".repeat(i)}k:`).join("\n");
    expect(() => parseYaml(deep)).toThrow(/nested too deeply/);
    expect(() => parseYaml(`a: ${"[".repeat(40)}${"]".repeat(40)}`)).toThrow(/nested too deeply/);
    expect(() => parseYaml("a".repeat(1_000_001))).toThrow(/larger than 1 MB/);
  });
});
