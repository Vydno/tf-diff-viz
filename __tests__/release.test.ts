import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, without types
import * as assets from "../scripts/release-assets.mjs";
import { renderShowcase } from "../scripts/render-showcase";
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

describe("releaseMismatches", () => {
  const built = new Map([["a.html", "sha256:1"], ["SHA256SUMS", "sha256:2"]]);
  const uploaded = [{ name: "SHA256SUMS", digest: "sha256:2" }, { name: "a.html", digest: "sha256:1" }];
  const draft = { id: 1, draft: true, target_commitish: A };
  const good = { tag: "v1.0.0", commit: A, releases: [draft], uploaded, built, tags: new Map() };
  const mismatches = (change: object) => (verify.releaseMismatches({ ...good, ...change }) as string[]).join("\n");
  const released = { releases: [{ ...draft, draft: false }], published: true };

  it("finds none in a draft, or a release, of this run", () => {
    expect(mismatches({})).toBe("");
    expect(mismatches({ tags: new Map([["v1.0.0", A]]) })).toBe("");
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
  const media = {
    "media/dist/screenshots/changes-github-light.png": "png",
    "media/dist/screenshots/.DS_Store": "x",
    "media/dist/clip/demo.webm": "webm",
    "media/dist/clip/demo.mp4": "mp4",
    "media/dist/clip/demo.png": "poster",
  };
  const everything = { "browser/dist/tf-diff-viz-browser.mjs": "export {}", ...plans, ...media };

  interface Manifest {
    missing: { set: string; reason: string }[];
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
      "clip-demo.mp4",
      "clip-demo.png",
      "clip-demo.webm",
      "modules-modules.json",
      "plan-mixed.json",
      "plan-modules.json",
      "plan-packed.json.gz",
      ...["mixed", "modules", "packed"].flatMap((plan) => [...SKINS].sort().map((theme) => `report-${plan}-${theme}.html`)),
      "screenshot-changes-github-light.png",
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
    const root = tree({ "browser/dist/tf-diff-viz-browser.mjs": "export {}", "media/dist/clip/demo.webm": "webm" });
    await expect(build(root, true)).rejects.toThrow(/showcase: no plan in examples\/plans.*#26[^]*screenshots: .*#27[^]*clip: no \.mp4 or \.png file.*#27/);
    expect(readdirSync(root)).not.toContain("out");
    const { manifest } = await build(root);
    expect(manifest.missing.map((entry) => entry.set)).toEqual(["showcase", "screenshots", "clip"]);
    expect(manifest.assets.map((asset) => asset.name)).toEqual(["clip-demo.webm", "tf-diff-viz-browser.mjs"]);
  });

  it.each<[string, Record<string, string | { copy: string }>, RegExp]>([
    ["a file of another type", { "media/dist/clip/notes.txt": "x" }, /notes\.txt is not a/],
    ["a directory among the files", { "media/dist/screenshots/dark/a.png": "x" }, /screenshots\/dark is not a/],
    ["a name that is no URL", { "media/dist/screenshots/a b.png": "x" }, /cannot be an asset's name/],
    ["an empty file", { "media/dist/screenshots/a.png": "" }, /is empty/],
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
    const sets = ["one", "two"].map((dir) => ({ id: dir, dir, prefix: "", kinds: { ".png": "screenshot" }, source: "a test" }));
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
