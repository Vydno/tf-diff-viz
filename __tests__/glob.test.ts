import { describe, expect, it } from "vitest";
import { compileGlob } from "../src/discover/glob";

const cases: Array<[pattern: string, path: string, expected: boolean]> = [
  ["modules/**", "modules/vpc/main.tf", true],
  ["modules/**", "modules/a/b/c/.hidden", true],
  ["modules/**", "modulesx/a.tf", false],
  ["modules/**", "other/modules/a.tf", false],
  ["**/*.tf", "main.tf", true],
  ["**/*.tf", "a/b/main.tf", true],
  ["**/*.tf", "a/b/main.tfvars", false],
  ["**", "anything/at/all", true],
  ["*.tf", "main.tf", true],
  ["*.tf", ".hidden.tf", true],
  ["*.tf", "dir/main.tf", false],
  ["envs/*/main.tf", "envs/prod/main.tf", true],
  ["envs/*/main.tf", "envs/prod/eu/main.tf", false],
  ["a/**/b", "a/b", true],
  ["a/**/b", "a/x/y/b", true],
  ["a/**/b", "a/xb", false],
  ["a**b", "axxb", true],
  ["a**b", "a/b", false],
  ["file?.tf", "file1.tf", true],
  ["file?.tf", "file.tf", false],
  ["file?.tf", "file/.tf", false],
  ["[abc].tf", "b.tf", true],
  ["[abc].tf", "d.tf", false],
  ["[!abc].tf", "d.tf", true],
  ["[^abc].tf", "a.tf", false],
  ["[a-c]x", "bx", true],
  ["[]]x", "]x", true],
  ["[unclosed", "[unclosed", true],
  ["*.{tf,tfvars}", "a.tfvars", true],
  ["*.{tf,tfvars}", "a.hcl", false],
  ["{envs,modules}/**", "modules/x", true],
  ["{a,{b,c}}/x", "c/x", true],
  ["{single}", "{single}", true],
  [".tflint.hcl", ".tflint.hcl", true],
  [".tflint.hcl", "xtflint.hcl", false],
  ["a+b(c)|d$.tf", "a+b(c)|d$.tf", true],
  ["a\\*b", "a*b", true],
  ["a\\*b", "axb", false],
  ["./modules/**", "modules/x.tf", true],
  ["!modules/**", "modules/x.tf", false],
  ["!modules/**", "envs/x.tf", true],
];

describe("compileGlob", () => {
  it.each(cases)("%s vs %s -> %s", (pattern, path, expected) => {
    expect(compileGlob(pattern)(path)).toBe(expected);
  });

  it("matches the whole path, including across newlines", () => {
    expect(compileGlob("a/*")("a/b\nc")).toBe(true);
    expect(compileGlob("a")("a\nb")).toBe(false);
  });

  it("rejects absurdly long patterns", () => {
    expect(() => compileGlob("a".repeat(2000))).toThrow(/longer than/);
  });

  it("stays fast on a pathological pattern", () => {
    const match = compileGlob(`${"**/".repeat(20)}${"*a".repeat(12)}`);
    const started = Date.now();
    match(`${"x/".repeat(40)}${"a".repeat(40)}b`);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
