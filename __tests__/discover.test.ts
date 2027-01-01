import { describe, expect, it } from "vitest";
import { ConfigError, isAffected, normaliseDir, parseConfig } from "../src/discover/config";

const CONFIG = `
defaults:
  watch:
    - modules/**

workspaces:
  - name: dev / eu-west-1
    dir: ./envs/dev/eu-west-1/
    workspace: dev
    watch:
      - shared/dev/**
    var_file: dev.tfvars
    role_arn: arn:aws:iam::111:role/ci
  - dir: envs/prod/us-east-1
`;

describe("parseConfig", () => {
  it("reads names, directories and terraform workspaces", () => {
    const { workspaces } = parseConfig(CONFIG);
    expect(workspaces).toHaveLength(2);
    expect(workspaces[0]).toMatchObject({
      name: "dev / eu-west-1",
      slug: "dev-eu-west-1",
      dir: "envs/dev/eu-west-1",
      workspace: "dev",
    });
  });

  it("falls back to the directory when no name is given", () => {
    expect(parseConfig(CONFIG).workspaces[1]?.name).toBe("envs/prod/us-east-1");
  });

  it("merges default watch globs into every workspace", () => {
    const { workspaces } = parseConfig(CONFIG);
    expect(workspaces[0]?.watch).toEqual(["modules/**", "shared/dev/**"]);
    expect(workspaces[1]?.watch).toEqual(["modules/**"]);
  });

  it("forwards unknown keys so workflows can use them in the matrix", () => {
    expect(parseConfig(CONFIG).workspaces[0]?.extra).toEqual({
      var_file: "dev.tfvars",
      role_arn: "arn:aws:iam::111:role/ci",
    });
  });

  it("rejects a config with no workspaces", () => {
    expect(() => parseConfig("workspaces: []")).toThrow(/non-empty list/);
    expect(() => parseConfig("other: 1")).toThrow(ConfigError);
  });

  it("rejects a workspace without a directory", () => {
    expect(() => parseConfig("workspaces:\n  - name: x")).toThrow(/dir is required/);
  });

  it("accepts a name with a comma", () => {
    expect(parseConfig("workspaces:\n  - {name: 'one, two', dir: a}").workspaces[0]).toMatchObject({ name: "one, two", slug: "one-two" });
  });

  it.each(["", "  ", "\n"])("rejects the empty name %j", (name) => {
    const config = JSON.stringify({ workspaces: [{ dir: "a" }, { name, dir: "b" }] });
    expect(() => parseConfig(config)).toThrow(ConfigError);
    expect(() => parseConfig(config)).toThrow(/workspaces\[1\]\.name is empty/);
  });

  it.each(["one\ntwo", "one\r", "one\ttwo", "one\u0000", "one\u007f", "one\u0085two", "one\u2028two"])("rejects the control character in the name %j", (name) => {
    const config = JSON.stringify({ workspaces: [{ name, dir: "a" }] });
    expect(() => parseConfig(config)).toThrow(ConfigError);
    expect(() => parseConfig(config)).toThrow(/^workspaces\[0\]\.name "one\\u[0-9a-f]{4}(two)?" holds a line break or another control character/);
  });

  it("rejects a control character in a directory only when it is the name", () => {
    expect(() => parseConfig(JSON.stringify({ workspaces: [{ dir: "a\nb" }] }))).toThrow(/workspaces\[0\]\.dir .* control character/);
    expect(parseConfig(JSON.stringify({ workspaces: [{ name: "a", dir: "a\nb" }] })).workspaces[0]?.name).toBe("a");
  });

  it.each(["./", "/", ".", ".//", "././"])("rejects the repository root %j without a name", (dir) => {
    const config = JSON.stringify({ workspaces: [{ dir: "a" }, { dir }] });
    expect(() => parseConfig(config)).toThrow(ConfigError);
    expect(() => parseConfig(config)).toThrow(/^workspaces\[1\]\.dir is the repository root, so the workspace needs a `name`/);
  });

  it.each([["./", ""], ["/", ""], [".", "."]])("accepts the repository root %j with a name", (dir, kept) => {
    const config = JSON.stringify({ workspaces: [{ name: "root", dir }] });
    expect(parseConfig(config).workspaces[0]).toMatchObject({ name: "root", slug: "root", dir: kept });
  });

  it("trims the name", () => {
    expect(parseConfig("workspaces:\n  - {name: ' a ', dir: b}").workspaces[0]?.name).toBe("a");
  });

  it("rejects duplicate workspace names", () => {
    const yaml = "workspaces:\n  - {name: a, dir: one}\n  - {name: a, dir: two}";
    expect(() => parseConfig(yaml)).toThrow(/Duplicate workspace name/);
  });

  it("rejects an empty file with a clear message", () => {
    expect(() => parseConfig("")).toThrow(/empty/);
  });

  it("accepts a single watch glob written as a bare string", () => {
    const { workspaces } = parseConfig("workspaces:\n  - {dir: a, watch: 'modules/**'}");
    expect(workspaces[0]?.watch).toEqual(["modules/**"]);
  });
});

describe("normaliseDir", () => {
  it("strips ./ prefixes and trailing slashes", () => {
    expect(normaliseDir("./envs/dev/")).toBe("envs/dev");
  });
});

describe("isAffected", () => {
  const [dev, prod] = parseConfig(CONFIG).workspaces;

  it("matches files inside the workspace directory", () => {
    expect(isAffected(dev!, ["envs/dev/eu-west-1/main.tf"])).toBe(true);
    expect(isAffected(prod!, ["envs/dev/eu-west-1/main.tf"])).toBe(false);
  });

  it("fans a shared module edit out to every consumer", () => {
    const changed = ["modules/network/vpc.tf"];
    expect(isAffected(dev!, changed)).toBe(true);
    expect(isAffected(prod!, changed)).toBe(true);
  });

  it("honours workspace specific watch globs", () => {
    expect(isAffected(dev!, ["shared/dev/policy.json"])).toBe(true);
    expect(isAffected(prod!, ["shared/dev/policy.json"])).toBe(false);
  });

  it("does not match a directory that merely shares a prefix", () => {
    expect(isAffected(prod!, ["envs/prod/us-east-1-old/main.tf"])).toBe(false);
  });

  it("ignores unrelated changes", () => {
    expect(isAffected(dev!, ["README.md", ".github/workflows/ci.yml"])).toBe(false);
  });

  it("handles an empty change set", () => {
    expect(isAffected(dev!, [])).toBe(false);
  });
});

describe("slug uniqueness", () => {
  it("disambiguates names that slugify to the same value", () => {
    // Artifact names are derived from the slug, and duplicates are a hard error
    // in actions/upload-artifact.
    const yaml = [
      "workspaces:",
      "  - {name: 'dev / eu-west-1', dir: a}",
      "  - {name: 'dev - eu west 1', dir: b}",
      "  - {name: 'dev.eu.west.1',   dir: c}",
    ].join("\n");
    const slugs = parseConfig(yaml).workspaces.map((ws) => ws.slug);
    expect(slugs).toEqual(["dev-eu-west-1", "dev-eu-west-1-2", "dev-eu-west-1-3"]);
    expect(new Set(slugs).size).toBe(3);
  });

  it("keeps an explicit slug as written", () => {
    const yaml = "workspaces:\n  - {name: 'dev / eu', dir: a, slug: dev-eu}";
    expect(parseConfig(yaml).workspaces[0]?.slug).toBe("dev-eu");
  });

  it("rejects two workspaces that explicitly claim the same slug", () => {
    const yaml = [
      "workspaces:",
      "  - {name: one, dir: a, slug: shared}",
      "  - {name: two, dir: b, slug: shared}",
    ].join("\n");
    expect(() => parseConfig(yaml)).toThrow(/Duplicate workspace slug/);
  });
});
