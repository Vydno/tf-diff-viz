import { describe, expect, it } from "vitest";
import { JSON_MAX_DEPTH, formatJsonLines } from "../src/core/jsonfmt";

describe("formatJsonLines", () => {
  it("sorts keys and indents, so key order and whitespace noise disappear", () => {
    const a = formatJsonLines(`{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetObject"]}]}`);
    const b = formatJsonLines(`{\n  "Statement": [ { "Action": [ "s3:GetObject" ], "Effect": "Allow" } ],\n  "Version": "2012-10-17"\n}`);
    expect(a).toEqual(b);
    expect(a).toEqual([
      "{",
      `  "Statement": [`,
      "    {",
      `      "Action": [`,
      `        "s3:GetObject"`,
      "      ],",
      `      "Effect": "Allow"`,
      "    }",
      "  ],",
      `  "Version": "2012-10-17"`,
      "}",
    ]);
  });

  it("copies numbers exactly as written instead of round-tripping them", () => {
    const lines = formatJsonLines(`[12345678901234567890, 1.0, 1e400, -0, 0.1000000000000000055511151231257827]`)!;
    expect(lines).toEqual(["[", "  12345678901234567890,", "  1.0,", "  1e400,", "  -0,", "  0.1000000000000000055511151231257827", "]"]);
  });

  it("copies strings and keys with their escapes as written", () => {
    const text = String.raw`{"ba":"é\n\"q\"","é":"😀","a\\b":"\/"}`;
    expect(formatJsonLines(text)).toEqual(["{", String.raw`  "a\\b": "\/",`, String.raw`  "ba": "é\n\"q\"",`, `  "é": "😀"`, "}"]);
  });

  it("sorts by the key's value, not by how it is escaped", () => {
    // "a" is "a", which sorts before "b".
    expect(formatJsonLines(String.raw`{"b":1,"a":2}`)).toEqual(["{", String.raw`  "a": 2,`, `  "b": 1`, "}"]);
  });

  it("keeps a key written twice, both times, in their order", () => {
    expect(formatJsonLines(`{"k":1,"a":0,"k":2}`)).toEqual(["{", `  "a": 0,`, `  "k": 1,`, `  "k": 2`, "}"]);
  });

  it("handles hostile keys as plain text", () => {
    const lines = formatJsonLines(`{"__proto__":{"polluted":true},"constructor":1,"prototype":[]}`)!;
    expect(lines).toEqual(["{", `  "__proto__": {`, `    "polluted": true`, "  },", `  "constructor": 1,`, `  "prototype": []`, "}"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("keeps empty containers and scalars of every kind", () => {
    expect(formatJsonLines(`{"a":{},"b":[],"c":null,"d":true,"e":false,"f":""}`)).toEqual([
      "{",
      `  "a": {},`,
      `  "b": [],`,
      `  "c": null,`,
      `  "d": true,`,
      `  "e": false,`,
      `  "f": ""`,
      "}",
    ]);
  });

  it("is not JSON for a scalar, invalid text or anything JSON.parse refuses", () => {
    for (const text of [`"just a string"`, "42", "true", "null", "", "   ", "{", `{"a":1,}`, "[1 2]", "{'a':1}", "NaN", "yaml: true\nlist:\n  - a"]) {
      expect(formatJsonLines(text)).toBeUndefined();
    }
  });

  it("formats up to the depth bound and gives up past it", () => {
    const nest = (depth: number) => "[".repeat(depth) + "]".repeat(depth);
    expect(formatJsonLines(nest(JSON_MAX_DEPTH))).toBeDefined();
    expect(formatJsonLines(nest(JSON_MAX_DEPTH + 1))).toBeUndefined();
    // Far past anything a stack could take.
    expect(formatJsonLines(nest(200_000))).toBeUndefined();
  });

  it("accepts surrounding whitespace", () => {
    expect(formatJsonLines(` \n {"a":1} \n`)).toEqual(["{", `  "a": 1`, "}"]);
  });
});
