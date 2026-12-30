import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, without types
import * as assets from "../scripts/release-assets.mjs";
import { renderShowcase } from "../scripts/render-showcase";
// @ts-expect-error plain JavaScript, without types
import * as environment from "../scripts/release-environment.mjs";
// @ts-expect-error plain JavaScript, without types
import * as upload from "../scripts/release-upload.mjs";
// @ts-expect-error plain JavaScript, without types
import * as verify from "../scripts/release-verify.mjs";
// @ts-expect-error plain JavaScript, without types
import * as release from "../scripts/release-version.mjs";
import { renderPlan } from "../src/browser/main";
import { SKINS } from "../src/core/render/skins";

const ROOT = resolve(__dirname, "..");
const fixture = (name: string) => join(ROOT, "fixtures", name);
const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);

describe("parseTag", () => {
  it("reads full versions and pre-releases", () => {
    expect(release.parseTag("v1.20.3")).toEqual({ tag: "v1.20.3", version: "1.20.3", major: 1, minor: 20, patch: 3 });
    expect(release.parseTag("v1.0.0-rc.1")).toMatchObject({ version: "1.0.0-rc.1", pre: "rc.1" });
    expect(release.parseTag("v1.0.0-0.x-y")).toMatchObject({ pre: "0.x-y" });
  });

  it.each([
    "", "v1", "v1.0", "1.0.0", "V1.0.0", "v01.0.0", "v1.0.0-", "v1.0.0-01", "v1.0.0-rc..1", "v1.0.0+build", " v1.0.0",
    "v1.0.0\n", "v1.0.0\nlatest=true", "v1.0.0;id", "v1.0.0-$(id)", "v1.0.0-`id`", "v1.0.0-rc/../x", "--draft=false",
    "v9999999999.0.0", `v1.0.0-${"a".repeat(80)}`, undefined, 1,
  ])("refuses %j", (tag) => {
    expect(release.parseTag(tag)).toBeUndefined();
  });
});

describe("the release workflow file", () => {
  const text = readFileSync(join(ROOT, ".github", "workflows", "release.yml"), "utf8");
  /** The lines of one job, from its name to the next job's name. */
  const job = (name: string) => {
    const from = text.indexOf(`\n  ${name}:\n`);
    expect(from, name).toBeGreaterThan(-1);
    const next = text.slice(from + 1).search(/\n {2}[a-z-]+:\n/);
    return next < 0 ? text.slice(from) : text.slice(from, from + 1 + next);
  };

  it("runs other people's actions only at a full commit id", () => {
    const uses = [...text.matchAll(/^\s*(?:- )?uses: (\S+)(.*)$/gm)].map((found): [string, string] => [found[1] ?? "", found[2] ?? ""]);
    const foreign = uses.filter(([target]) => !target.startsWith("./"));
    expect(foreign).toHaveLength(8);
    for (const [target, comment] of foreign) {
      expect(target, target).toMatch(/^actions\/[a-z-]+@[0-9a-f]{40}$/);
      expect(comment, target).toMatch(/^ # v\d+\.\d+\.\d+$/);
    }
  });

  it("publishes only a full release, and only through the release environment", () => {
    expect(job("publish")).toContain("\n    if: needs.build.outputs.prerelease == 'false'\n");
    expect(job("publish")).toContain("\n    environment: release\n");
    expect(job("publish")).toContain("\n    needs: [build, draft]\n");
  });

  it("creates the release as a draft, from files whose digests it checked", () => {
    expect(job("draft")).toMatch(/args=\(--draft /);
    expect(job("draft")).toContain("sha256sum --check --strict SHA256SUMS");
    expect(job("draft").indexOf("sha256sum --check")).toBeLessThan(job("draft").indexOf("args=(--draft"));
  });

  it("moves the major tag only after the published tag was tried", () => {
    expect(job("try-tag")).toContain("\n    needs: publish\n");
    expect(job("major")).toContain("\n    needs: try-tag\n");
    expect(job("try-major")).toContain("\n    needs: major\n");
  });

  it("lets only the three writing jobs write", () => {
    const writers = ["build", "try-commit", "draft", "publish", "try-tag", "major", "try-major"]
      .filter((name) => job(name).includes("contents: write"));
    expect(writers).toEqual(["draft", "publish", "major"]);
  });
});

describe("parseRemoteTags", () => {
  it("gives an annotated tag the commit it points at", () => {
    const text = `${A}\trefs/tags/v1.0.0\n${B}\trefs/tags/v1.1.0\n${C}\trefs/tags/v1.1.0^{}\nnonsense\n`;
    expect([...release.parseRemoteTags(text)]).toEqual([["v1.0.0", A], ["v1.1.0", C]]);
    expect(release.parseRemoteTags("").size).toBe(0);
  });
});

describe("the major tag", () => {
  const decide = (tag: string, tags: Record<string, string>) => release.decideMajorTag(tag, new Map(Object.entries(tags)));

  it.each<[string, string, Record<string, string>, string]>([
    ["is created by the first release", "v1.0.0", { "v1.0.0": A }, "create"],
    ["moves to a newer version", "v1.1.0", { "v1.0.0": A, v1: A, "v1.1.0": B }, "move"],
    ["compares numbers, not text", "v1.10.0", { "v1.9.0": A, v1: A, "v1.10.0": B }, "move"],
    ["does not go back for a hotfix", "v1.0.1", { "v1.0.0": A, "v1.1.0": B, v1: B, "v1.0.1": C }, "keep"],
    ["is not created at an older version", "v1.0.1", { "v1.1.0": B, "v1.0.1": C }, "keep"],
    ["does not go back by a patch number", "v1.0.0", { "v1.0.0": A, "v1.0.1": B, v1: B }, "keep"],
    ["moves on by a patch number", "v1.0.1", { "v1.0.0": A, v1: A, "v1.0.1": B }, "move"],
    ["moves on after it was put back by hand", "v1.1.1", { "v1.0.0": A, "v1.1.0": B, v1: A, "v1.1.1": C }, "move"],
    ["stays for a pre-release", "v1.1.0-rc.1", { "v1.0.0": A, v1: A, "v1.1.0-rc.1": B }, "keep"],
    ["ignores a newer pre-release", "v1.0.1", { "v1.0.0": A, v1: A, "v1.1.0-rc.1": B, "v1.0.1": C }, "move"],
    ["stays when the job runs again", "v1.0.0", { "v1.0.0": A, v1: A }, "keep"],
    ["has no v0", "v0.2.0", { "v0.2.0": A }, "keep"],
    ["is refused when it is at no known version", "v1.1.0", { "v1.0.0": A, v1: C, "v1.1.0": B }, "refuse"],
    ["is refused at another major's version", "v1.1.0", { "v1.0.0": A, "v2.0.0": C, v1: C, "v1.1.0": B }, "refuse"],
    ["is refused for a tag that does not exist", "v1.0.0", {}, "refuse"],
    ["is refused for a tag that is no version", "v1", { v1: A }, "refuse"],
  ])("%s", (_, tag, tags, action) => {
    expect(decide(tag, tags).action).toBe(action);
  });

  it("never crosses majors", () => {
    expect(decide("v2.0.0", { "v1.0.0": A, v1: A, "v2.0.0": B })).toMatchObject({ action: "create", name: "v2" });
    expect(decide("v1.0.1", { "v1.0.0": A, v1: A, "v2.0.0": B, v2: B, "v1.0.1": C })).toMatchObject({ action: "move", name: "v1" });
  });

  it("does not go back to a release that was withdrawn", () => {
    // What the tags alone say after v1.1.0 was undone, and its job run again.
    expect(decide("v1.1.0", { "v1.0.0": A, "v1.1.0": B, v1: A }).action).toBe("move");
    expect(release.withdrawn("v1.1.0", { draft: false, prerelease: false })).toBeUndefined();
    expect(release.withdrawn("v1.1.0", { draft: false, prerelease: true })).toMatch(/marked as a pre-release/);
    expect(release.withdrawn("v1.1.0", { draft: true, prerelease: false })).toMatch(/hidden or deleted/);
    expect(release.withdrawn("v1.1.0", undefined)).toMatch(/hidden or deleted/);
  });

  it("is apart from which release is the latest", () => {
    const tags = new Map([["v1.0.0", A], ["v2.0.0", B], ["v3.0.0-rc.1", C]]);
    expect(release.isLatest("v2.0.0", tags)).toBe(true);
    expect(release.isLatest("v1.0.1", tags)).toBe(false);
    expect(release.isLatest("v3.0.0-rc.1", tags)).toBe(false);
  });
});

describe("the changelog", () => {
  const text = "# Changelog\n\n## Unreleased\n\n- soon\n\n## 1.1.0 - 2027-02-01\n\nText.\n\n```\n## 1.0.0\n```\n\n### Fixed\n\n- a\n\n## 1.0.0\n\n- first\n";

  it("gives the section of one version", () => {
    expect(release.changelogSection(text, "1.1.0")).toBe("Text.\n\n```\n## 1.0.0\n```\n\n### Fixed\n\n- a");
    expect(release.changelogSection(text, "1.0.0")).toBe("- first");
    expect(release.changelogSection(text, "1.0")).toBeUndefined();
    expect(() => release.changelogSection(`${text}\n## 1.1.0\n`, "1.1.0")).toThrow("two sections");
  });

  it("gives a pre-release the section of the version it leads to", () => {
    expect(release.releaseNotes(text, "1.0.0-rc.1")).toBe("- first");
    expect(release.releaseNotes(`${text}\n## 1.0.0-rc.1\n\nTry it.\n`, "1.0.0-rc.1")).toBe("Try it.");
    expect(release.releaseNotes(text, "1.2.0-rc.1")).toBeUndefined();
  });

  it("of this repository has notes for the first release", () => {
    expect(release.releaseNotes(readFileSync(join(ROOT, "CHANGELOG.md"), "utf8"), "1.0.0")).toBeTruthy();
  });
});

describe("releaseProblems", () => {
  const ready = {
    tag: "v1.0.0",
    commit: A,
    onMain: true,
    tags: new Map(),
    branches: new Set(["main", "v1.0", "fix/v1"]),
    versions: { "package.json": "1.0.0", cli: "1.0.0" },
    changelog: "## 1.0.0\n\n- first\n",
  };
  const problems = (change: object) => release.releaseProblems({ ...ready, ...change }) as string[];

  it("finds none in a commit that is ready", () => {
    expect(problems({})).toEqual([]);
  });

  it("lists every one at once", () => {
    const found = problems({ onMain: false, tags: new Map([["v1.0.0", B]]), versions: { "package.json": "0.1.0", cli: "1.0.0" }, changelog: "## 1.0.0\n" });
    expect(found).toHaveLength(4);
    expect(found.join("\n")).toMatch(/package\.json says 0\.1\.0[^]*is empty[^]*exists already[^]*not on main/);
  });

  it("lets a pre-release come from a branch", () => {
    expect(problems({ tag: "v1.0.0-rc.1", onMain: false, versions: { "package.json": "1.0.0-rc.1" } })).toEqual([]);
  });

  it.each(["v1.0.0", "v1"])("finds a branch called %s", (name) => {
    expect(problems({ branches: new Set(["main", name]) })).toEqual([`There is a branch called ${name}, like the tag. Rename the branch.`]);
  });

  it("reads whole branch names", () => {
    const text = `${A}\trefs/heads/main\n${B}\trefs/heads/fix/v1\n${B}\trefs/tags/v1\n`;
    expect([...release.parseRemoteBranches(text)]).toEqual(["main", "fix/v1"]);
  });

  it("finds notes GitHub would refuse", () => {
    expect(problems({ changelog: `## 1.0.0\n\n${"a".repeat(125_000)}` })).toEqual([]);
    expect(problems({ changelog: `## 1.0.0\n\n${"a".repeat(125_001)}` }).join()).toMatch(/125001 characters/);
  });

  it("says before the release that the major tag is astray", () => {
    expect(problems({ tags: new Map([["v1", C]]) }).join()).toContain("put it right by hand");
  });

  it("stops at a tag that is no version", () => {
    expect(problems({ tag: "v1.0.0\nlatest=true" })).toHaveLength(1);
  });
});

describe("the command line", () => {
  it.each([["check"], ["check", "--tag", "v1.0.0$(id)"], ["major", "--tag", "v1"], ["publish", "--tag", "v1.0.0"]])("refuses %j %j %j", (...args) => {
    expect(() => execFileSync(process.execPath, [join(ROOT, "scripts", "release-version.mjs"), ...args], { stdio: "pipe" })).toThrow();
  });
});

/** Runs a script with a `gh` that answers from `answers`, path to JSON, and 404 to the rest. */
function withGh(script: string, args: string[], answers: Record<string, unknown>, failure = "gh: Not Found (HTTP 404)"): { code: number; out: string; err: string } {
  const bin = mkdtempSync(join(tmpdir(), "tfdv-release-gh-"));
  const stub = `#!${process.execPath}\nconst answer = ${JSON.stringify(answers)}[process.argv[3]];\nif (answer) console.log(JSON.stringify(answer)); else { console.error(${JSON.stringify(failure)}); process.exitCode = 1; }\n`;
  writeFileSync(join(bin, "gh"), stub, { mode: 0o755 });
  const env = { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, GITHUB_REPOSITORY: "o/r", GITHUB_ACTIONS: "true" };
  const run = spawnSync(process.execPath, [join(ROOT, "scripts", script), ...args], { encoding: "utf8", env });
  rmSync(bin, { recursive: true });
  return { code: run.status ?? -1, out: run.stdout, err: run.stderr };
}

describe("the release environment", () => {
  const reviewers = { type: "required_reviewers", prevent_self_review: true, reviewers: [{ type: "User" }] };
  const good = {
    name: "release",
    can_admins_bypass: false,
    protection_rules: [reviewers, { type: "branch_policy" }],
    deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
  };
  const main = [{ name: "main", type: "branch" }];
  const check = (env: object | undefined, policies: object[] = main) => environment.environmentProblems(env, policies) as { problems: string[]; warnings: string[] };

  it("is right with reviewers and main alone", () => {
    expect(check(good)).toEqual({ problems: [], warnings: [] });
  });

  it.each<[string, object | undefined, object[], RegExp]>([
    ["no environment", undefined, [], /^There is no/],
    ["no rules", { ...good, protection_rules: [] }, main, /no required reviewers/],
    ["a rule without reviewers", { ...good, protection_rules: [{ ...reviewers, reviewers: [] }] }, main, /no required reviewers/],
    ["any branch", { ...good, deployment_branch_policy: null }, [], /allows: any branch\.$/],
    ["protected branches", { ...good, deployment_branch_policy: { protected_branches: true, custom_branch_policies: false } }, [], /allows: protected branches\.$/],
    ["main and another", good, [...main, { name: "release/*", type: "branch" }], /allows: branch main, branch release\/\*\.$/],
    ["a tag called main", good, [{ name: "main", type: "tag" }], /allows: tag main\.$/],
    ["no branch at all", good, [], /allows: none\.$/],
  ])("is refused with %s", (_, env, policies, message) => {
    const { problems } = check(env, policies);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it("is only warned about when the review is weak", () => {
    const { problems, warnings } = check({ ...good, can_admins_bypass: true, protection_rules: [{ ...reviewers, prevent_self_review: false }] });
    expect(problems).toEqual([]);
    expect(warnings).toHaveLength(2);
  });

  const path = "repos/o/r/environments/release";
  const answers = { [path]: good, [`${path}/deployment-branch-policies?per_page=100`]: { branch_policies: main } };
  const run = (tag: string, ...more: [Record<string, unknown>, string?]) => withGh("release-environment.mjs", ["--tag", tag], ...more);

  it("stops a full release and warns a dry run", () => {
    expect(run("v1.0.0", answers)).toMatchObject({ code: 0, err: "" });
    expect(run("v1.0.0", {})).toMatchObject({ code: 1, err: expect.stringContaining("There is no `release` environment.") });
    expect(run("v1.0.0-rc.1", {})).toMatchObject({ code: 0, out: expect.stringMatching(/^::warning::There is no/) });
  });

  it("stops a full release when it cannot be read, and names the permission", () => {
    const denied = "gh: Resource not accessible by integration (HTTP 403)";
    expect(run("v1.0.0", {}, denied)).toMatchObject({ code: 1, err: expect.stringMatching(/`actions: read`.*HTTP 403/s) });
    expect(run("v1.0.0-rc.1", {}, denied).code).toBe(0);
    // The environment can be read and its branches cannot.
    expect(run("v1.0.0", { [path]: good }).code).toBe(1);
  });
});

describe("the upload", () => {
  const built = new Map(Array.from({ length: 95 }, (_, i) => [`a${String(i).padStart(2, "0")}`, `sha256:${i}`]));
  const asset = (name: string, state = "uploaded") => ({ name, digest: built.get(name), state });

  it("goes in batches GitHub allows", () => {
    const batches = upload.pendingBatches(built, []) as string[][];
    expect(batches.map((batch) => batch.length)).toEqual([40, 40, 15]);
    expect(batches.flat()).toEqual([...built.keys()]);
  });

  it("sends again only what is missing, broken or different", () => {
    const uploaded = [...built.keys()].slice(3).map((name) => asset(name));
    uploaded.push(asset("a01", "starter"), { ...asset("a02"), digest: "sha256:other" });
    expect(upload.pendingBatches(built, uploaded)).toEqual([["a00", "a01", "a02"]]);
    expect(upload.pendingBatches(built, [...built.keys()].map((name) => asset(name)))).toEqual([]);
  });

  /** A GitHub that takes `failing` batches only up to their tenth file. */
  async function run(failing: number) {
    const held = new Map<string, object>();
    const waits: number[] = [];
    let sent = 0;
    await upload.uploadAll({
      built,
      held: () => [...held.values()],
      send(names: string[]) {
        const broken = failing-- > 0;
        for (const name of broken ? names.slice(0, 10) : names) held.set(name, asset(name)), sent++;
        if (broken) throw new Error("HTTP 403: secondary rate limit");
      },
      sleep: async (ms: number) => void waits.push(ms / 60_000),
    });
    return { held: held.size, sent, waits };
  }

  it("waits between batches, and longer after each failure", async () => {
    expect(await run(0)).toEqual({ held: 95, sent: 95, waits: [1, 1] });
    expect(await run(2)).toEqual({ held: 95, sent: 95, waits: [1, 2, 1] });
    await expect(run(100)).rejects.toThrow("secondary rate limit");
  });

  it("does not touch a published release", () => {
    const dir = mkdtempSync(join(tmpdir(), "tfdv-release-upload-"));
    writeFileSync(join(dir, "a"), "abc");
    const published = { "--paginate": { id: 1, tag_name: "v1.0.0", draft: false } };
    expect(withGh("release-upload.mjs", ["--tag", "v1.0.0", "--assets", dir], published)).toMatchObject({ code: 1, err: expect.stringContaining("v1.0.0 is published") });
  });
});

describe("textMismatches", () => {
  const text = { title: "v1.0.0", notes: "First.\n\n- a\n", prerelease: false };
  const release = { name: "v1.0.0", body: "First.\n\n- a", prerelease: false };
  const mismatches = (change: object) => verify.textMismatches({ ...release, ...change }, text) as string[];

  it("finds none in what this run set", () => {
    expect(mismatches({})).toEqual([]);
    expect(mismatches({ body: "First.\r\n\r\n- a\r\n" })).toEqual([]);
  });

  it("finds a changed title, other notes and the pre-release mark", () => {
    expect(mismatches({ name: "v1.0.0 (do not use)" }).join()).toMatch(/^The title is/);
    expect(mismatches({ body: "Get it at evil.example" }).join()).toMatch(/^The notes are not/);
    expect(mismatches({ prerelease: true }).join()).toMatch(/is marked as a pre-release/);
    expect(mismatches({ name: null, body: null, prerelease: true })).toHaveLength(3);
  });
});

describe("releaseMismatches", () => {
  const built = new Map([["a.html", "sha256:1"], ["SHA256SUMS", "sha256:2"]]);
  const uploaded = [{ name: "SHA256SUMS", digest: "sha256:2" }, { name: "a.html", digest: "sha256:1" }];
  const draft = { id: 1, draft: true, target_commitish: A };
  const good = { tag: "v1.0.0", commit: A, releases: [draft], uploaded, built, tags: new Map() };
  const mismatches = (change: object) => (verify.releaseMismatches({ ...good, ...change }) as string[]).join("\n");
  const released = { releases: [{ ...draft, draft: false }], published: true };

  it("finds none in a draft, or a release, of this run", () => {
    expect(mismatches({})).toBe("");
    expect(mismatches({ ...released, tags: new Map([["v1.0.0", A]]) })).toBe("");
  });

  it.each<[string, object, RegExp]>([
    ["a replaced asset", { uploaded: [uploaded[0], { name: "a.html", digest: "sha256:9" }] }, /^a\.html has sha256:9/],
    ["replaced checksums", { uploaded: [{ name: "SHA256SUMS", digest: "sha256:9" }, uploaded[1]] }, /^SHA256SUMS has/],
    ["an asset GitHub has no digest of", { uploaded: [uploaded[0], { name: "a.html", digest: null }] }, /no digest/],
    ["an added asset", { uploaded: [...uploaded, { name: "x.exe", digest: "sha256:3" }] }, /^x\.exe was not built/],
    ["a removed asset", { uploaded: [uploaded[0]] }, /^a\.html is missing/],
    ["nothing built", { uploaded: [], built: new Map() }, /nothing to compare/],
    ["another target", { releases: [{ ...draft, target_commitish: "main" }] }, /^The draft is for main/],
    ["a tag somewhere else", { tags: new Map([["v1.0.0", B]]) }, /^The tag v1\.0\.0 is at b+/],
    ["a release that was public and is hidden", { tags: new Map([["v1.0.0", A]]) }, /published before and hidden/],
    ["no release", { releases: [] }, /^There are 0/],
    ["a second draft", { releases: [draft, { ...draft, id: 2 }] }, /^There are 2/],
    ["a draft that should be public", { published: true }, /still a draft/],
    ["a release without its tag", released, /is missing, not at/],
    ["a release with its tag elsewhere", { ...released, tags: new Map([["v1.0.0", B]]) }, /is at b+, not at/],
  ])("finds %s", (_, change, message) => {
    expect(mismatches(change)).toMatch(message);
  });

  it("reads the digests of every file", () => {
    const dir = mkdtempSync(join(tmpdir(), "tfdv-release-verify-"));
    writeFileSync(join(dir, "a"), "abc");
    expect([...verify.localDigests(dir)]).toEqual([["a", "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"]]);
  });
});

describe("the assets", () => {
  const date = new Date("2027-01-02T03:04:05Z");

  /** A checkout with these files, given as text, bytes or the path of a fixture. */
  function tree(files: Record<string, string | Buffer | { copy: string }>): string {
    const root = mkdtempSync(join(tmpdir(), "tfdv-release-test-"));
    for (const [name, content] of Object.entries(files)) {
      const path = join(root, name);
      mkdirSync(dirname(path), { recursive: true });
      if (typeof content === "string" || Buffer.isBuffer(content)) writeFileSync(path, content);
      else copyFileSync(fixture(content.copy), path);
    }
    return root;
  }

  const plans = {
    "examples/plans/README.md": "# Plans",
    "examples/plans/mixed/plan.json": { copy: "plan-mixed.json" },
    "examples/plans/mixed/config/main.tf": "# not an asset",
    "examples/plans/packed/plan.json.gz": gzipSync(readFileSync(fixture("plan-no-changes.json"))),
    "examples/plans/modules/plan.json": { copy: "plan-multi-provider.json" },
    "examples/plans/modules/modules.json": { copy: "modules-multi-provider.json" },
    "examples/plans/modules/base-modules.json": { copy: "modules-multi-provider-base.json" },
  };
  /** A media/ as `npm run media` writes it for one plan with two tabs. `change` edits its list. */
  function mediaOf(change: (list: { version?: string; files: Record<string, unknown>[] }) => void = () => {}): Record<string, string> {
    const files: Record<string, unknown>[] = [];
    const written: Record<string, string> = {};
    const add = (file: string, about: object) => {
      written[`media/${file}`] = `bytes of ${file}`;
      files.push({ file, ...about, width: 2880, height: 1800, bytes: written[`media/${file}`]!.length, sha256: createHash("sha256").update(written[`media/${file}`]!).digest("hex") });
    };
    const shot = (tab: string, skin: string, mode: string, size: string) =>
      add(`screenshot-mixed-${tab}-${skin}-${mode}-${size}.png`, { kind: "screenshot", plan: "mixed", tab, skin, mode, size, viewport: { width: 1440, height: 900, scale: 2 } });
    for (const tab of ["changes", "data-reads"]) for (const skin of SKINS) for (const mode of ["light", "dark"]) for (const size of ["desktop", "narrow"]) shot(tab, skin, mode, size);
    shot("changes", "github", "light", "readme");
    add("demo.webm", { kind: "clip", plan: "mixed", codec: "vp9", seconds: 24, fps: 30 });
    add("demo.mp4", { kind: "clip", plan: "mixed", codec: "h264", seconds: 24, fps: 30 });
    add("demo-poster.png", { kind: "poster", plan: "mixed", atSeconds: 1.5 });
    const list = { schema: 1, version: "1.0.0", platform: "linux-x64", chrome: "Chrome/143", ffmpeg: "8.0", framesSha256: "f".repeat(64), files };
    change(list);
    return { ...written, "media/media.json": JSON.stringify(list), "media/.DS_Store": "x" };
  }
  const media = mediaOf();
  const README_SHOT = "screenshot-mixed-changes-github-light-readme.png";
  const everything = { "browser/dist/tf-diff-viz-browser.mjs": "export {}", ...plans, ...media };

  interface Manifest {
    missing: { set: string; reason: string }[];
    media?: Record<string, string>;
    assets: { name: string; kind: string; size: number; sha256: string; plan?: string; theme?: string }[];
  }
  async function build(root: string, full = false): Promise<{ out: string; manifest: Manifest }> {
    const out = join(root, "out", "assets");
    const manifest = await assets.buildAssets({ root, out, version: "1.0.0", commit: A, date, full });
    return { out, manifest };
  }

  it("are all in the manifest, with their true hashes", async () => {
    const { out, manifest } = await build(tree(everything), true);
    expect(manifest).toMatchObject({ schema: 1, product: "tf-diff-viz", version: "1.0.0", tag: "v1.0.0", commit: A, date: "2027-01-02T03:04:05.000Z", missing: [] });
    expect(JSON.parse(readFileSync(join(out, assets.MANIFEST), "utf8"))).toEqual(manifest);

    const names = manifest.assets.map((asset) => asset.name);
    expect(readdirSync(out).sort()).toEqual([...names, assets.MANIFEST, assets.SUMS].sort());
    expect(names).toEqual([
      "base-modules-modules.json",
      "demo-poster.png",
      "demo.mp4",
      "demo.webm",
      "modules-modules.json",
      "plan-mixed.json",
      "plan-modules.json",
      "plan-packed.json.gz",
      ...["mixed", "modules", "packed"].flatMap((plan) => [...SKINS].sort().map((theme) => `report-${plan}-${theme}.html`)),
      ...Object.keys(media).filter((path) => path.startsWith("media/screenshot-") && !path.endsWith("-readme.png")).map((path) => path.slice(6)).sort(),
      "tf-diff-viz-browser.mjs",
    ]);

    const hash = (name: string) => createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
    for (const asset of manifest.assets) {
      expect(asset.sha256).toBe(hash(asset.name));
      expect(asset.size).toBe(readFileSync(join(out, asset.name)).length);
    }
    const sums = readFileSync(join(out, assets.SUMS), "utf8").trimEnd().split("\n");
    expect(sums).toEqual([...names, assets.MANIFEST].sort().map((name) => `${hash(name)}  ${name}`));
  });

  it("take over what media.json says, and leave out the list and the README's image", async () => {
    const { out, manifest } = await build(tree(everything), true);
    expect(manifest.media).toEqual({ platform: "linux-x64", chrome: "Chrome/143", ffmpeg: "8.0", framesSha256: "f".repeat(64) });
    const find = (name: string) => manifest.assets.find((asset) => asset.name === name);
    expect(find("screenshot-mixed-data-reads-aws-dark-narrow.png")).toEqual({
      name: "screenshot-mixed-data-reads-aws-dark-narrow.png",
      kind: "screenshot",
      plan: "mixed",
      theme: "aws",
      tab: "data-reads",
      mode: "dark",
      layout: "narrow",
      width: 2880,
      height: 1800,
      viewport: { width: 1440, height: 900, scale: 2 },
      size: expect.any(Number),
      sha256: expect.any(String),
    });
    expect(find("demo.webm")).toMatchObject({ kind: "clip", plan: "mixed", codec: "vp9", seconds: 24, fps: 30, width: 2880, height: 1800 });
    expect(find("demo-poster.png")).toMatchObject({ kind: "clip-poster", atSeconds: 1.5 });
    expect(readdirSync(out)).not.toContain("media.json");
    expect(readdirSync(out)).not.toContain(README_SHOT);
  });

  const first = "screenshot-mixed-changes-aws-light-desktop.png";
  const edit = (file: string, change: object) => mediaOf(({ files }) => void Object.assign(files.find((entry) => entry.file === file)!, change));
  it.each<[string, Record<string, string>, RegExp]>([
    ["an unlisted file", { ...media, "media/notes.png": "x" }, /media has notes\.png, which media\.json does not list/],
    ["a directory", { ...media, "media/dist/a.png": "x" }, /media has dist, which/],
    ["a listed file that is missing", Object.fromEntries(Object.entries(media).filter(([path]) => path !== `media/${first}`)), /-aws-light-desktop\.png is in media\.json and not in the directory/],
    ["other bytes of the same length", { ...media, "media/demo.mp4": "X".repeat(media["media/demo.mp4"]!.length) }, /demo\.mp4 has the SHA-256/],
    ["a file cut short", { ...media, "media/demo.mp4": "b" }, /demo\.mp4 has 1 bytes, media\.json says 17/],
    ["a changed README image", { ...media, [`media/${README_SHOT}`]: "x" }, /-readme\.png has 1 bytes/],
    ["files without the list", { "media/demo.mp4": "x" }, /files and no media\.json/],
    ["a file listed twice", mediaOf(({ files }) => void files.push(files[0]!)), /is in media\.json twice/],
    ["a kind that is not known", edit("demo.mp4", { kind: "toString" }), /is a "toString", which/],
    ["a name that says something else", edit(first, { skin: "github" }), /is not what a screenshot of that description is called/],
    ["a path for a name", edit(first, { file: "../package.json" }), /is not what a screenshot/],
    ["a field that is gone", edit("demo.mp4", { fps: undefined }), /demo\.mp4 has no value for its fps/],
    ["media of another version", mediaOf((list) => void (list.version = "0.9.0")), /made for version 0\.9\.0, not 1\.0\.0/],
    ["a list of another schema", mediaOf((list) => void Object.assign(list, { schema: 2 })), /has schema 2/],
  ])("stop at %s", async (_, files, message) => {
    await expect(build(tree(files))).rejects.toThrow(message);
  });

  it("go without the clip in a dry run alone, as after `npm run media -- --screenshots`", async () => {
    const files = mediaOf((list) => void (list.files = list.files.filter(({ kind }) => kind === "screenshot")));
    const root = tree({ ...everything, ...files });
    for (const name of ["demo.webm", "demo.mp4", "demo-poster.png"]) rmSync(join(root, "media", name));
    await expect(build(root, true)).rejects.toThrow(/clip: no demo\.webm or demo\.mp4 or demo-poster\.png in media/);
    expect((await build(root)).manifest.missing.map((entry) => entry.set)).toEqual(["clip"]);
  });

  it("name the plan and the theme of a report", async () => {
    const { out, manifest } = await build(tree(plans));
    const report = manifest.assets.find((asset) => asset.name === "report-modules-aws.html");
    expect(report).toMatchObject({ kind: "showcase-report", plan: "modules", theme: "aws" });
    const html = readFileSync(join(out, "report-modules-aws.html"), "utf8");
    expect(html).toContain('data-skin="aws"');
    expect(html).toContain('data-panel="modules"');
  });

  it("come out the same twice", async () => {
    const [one, two] = [await build(tree(everything)), await build(tree(everything))];
    for (const name of readdirSync(one.out)) expect(readFileSync(join(two.out, name)).equals(readFileSync(join(one.out, name)))).toBe(true);
  });

  it("list a missing set in a dry run and refuse a full release for it", async () => {
    const root = tree({ "browser/dist/tf-diff-viz-browser.mjs": "export {}" });
    await expect(build(root, true)).rejects.toThrow(/showcase: no plan in examples\/plans.*#26[^]*screenshots: .*#27[^]*clip: .*#27/);
    expect(readdirSync(root)).not.toContain("out");
    const { manifest } = await build(root);
    expect(manifest.missing.map((entry) => entry.set)).toEqual(["showcase", "screenshots", "clip"]);
    expect(manifest.assets.map((asset) => asset.name)).toEqual(["tf-diff-viz-browser.mjs"]);
    expect(manifest.media).toBeUndefined();
  });

  it.each<[string, Record<string, string | { copy: string }>, RegExp]>([
    ["a file of another type", { "browser/dist/notes.txt": "x" }, /notes\.txt is not a/],
    ["a directory among the files", { "browser/dist/old/a.mjs": "x" }, /dist\/old is not a/],
    ["a name that is no URL", { "browser/dist/a b.mjs": "x" }, /cannot be an asset's name/],
    ["an empty file", { "browser/dist/a.mjs": "" }, /is empty/],
    ["a plan outside a directory", { "examples/plans/mixed.json": "{}" }, /not a directory with a plan/],
    ["a directory without a plan", { "examples/plans/mixed/modules.json": "{}" }, /has neither/],
    ["a plan given twice", { "examples/plans/mixed/plan.json": "{}", "examples/plans/mixed/plan.json.gz": "x" }, /has both/],
    ["a base without modules", { "examples/plans/x/plan.json": "{}", "examples/plans/x/base-modules.json": "{}" }, /no modules\.json/],
    ["a plan that does not render", { "examples/plans/x/plan.json": "{}" }, /plans\/x does not render/],
  ])("stop at %s", async (_, files, message) => {
    await expect(build(tree(files))).rejects.toThrow(message);
  });

  it("cannot share a name", async () => {
    const root = tree({ "one/a.png": "1", "two/a.png": "2" });
    const sets = ["one", "two"].map((dir) => ({ id: dir, dir, kinds: { ".png": "screenshot" }, source: "a test" }));
    const options = { root, out: join(root, "out"), version: "1.0.0", commit: A, date, full: false };
    await expect(assets.buildAssets({ ...options, sets })).rejects.toThrow("Two assets are called a.png");
    rmSync(join(root, "two/a.png"));
    writeFileSync(join(root, "two", "A.png"), "2");
    await expect(assets.buildAssets({ ...options, sets })).rejects.toThrow("Two assets are called A.png");
  });

  it("are not mixed with those of an earlier build", async () => {
    const root = tree(media);
    await build(root);
    await expect(build(root)).rejects.toThrow(/EEXIST/);
  });

  it("render as the browser bundle does, but for the date", () => {
    const plan = readFileSync(fixture("plan-mixed.json"), "utf8");
    const version = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string }).version;
    const undated = (html: string) => html.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z(?=<\/code>| · )/g, "<time>");
    const reports = renderShowcase({ label: "mixed", plan }, version, date);
    expect(reports.map((report) => report.theme)).toEqual([...SKINS]);
    for (const { theme, html } of reports) expect(undated(html) === undated(renderPlan(plan, { label: "mixed", theme }))).toBe(true);
  });
});
