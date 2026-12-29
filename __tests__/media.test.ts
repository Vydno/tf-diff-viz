import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { MODES, README_SHOTS, SIZES, SKIN_ORDER, manifestText, screenshotName, shotsFor, type Manifest, type ScreenshotEntry } from "../scripts/media/matrix";
import { DEFAULT_SKIN, SKINS } from "../src/core/render/skins";

const ROOT = join(__dirname, "..");

function entry(file: string): ScreenshotEntry {
  const shot = README_SHOTS[0]!;
  return { file, kind: "screenshot", ...shot, viewport: { width: 1440, height: 900, scale: 1 }, width: 1440, height: 900, bytes: 1, sha256: "0" };
}

const manifest = (...files: string[]): Manifest => ({ schema: 1, version: "0.0.0", platform: "x", chrome: "x", files: files.map(entry) });

describe("what is captured", () => {
  const shots = shotsFor({ plan: "no-changes", tabs: ["changes", "providers"] });

  it("takes every tab in every skin, light and dark, at both widths", () => {
    expect(shots).toHaveLength(2 * SKINS.length * MODES.length * 2);
    for (const tab of ["changes", "providers"]) {
      for (const skin of SKINS) {
        for (const mode of MODES) {
          for (const size of ["desktop", "narrow"]) expect(shots).toContainEqual({ plan: "no-changes", tab, skin, mode, size });
        }
      }
    }
  });

  it("takes only the tabs the plan has", () => {
    expect(new Set(shots.map((shot) => shot.tab))).toEqual(new Set(["changes", "providers"]));
    expect(shotsFor({ plan: "x", tabs: [] })).toEqual([]);
  });

  it("starts with the default skin and has each one once", () => {
    expect(SKIN_ORDER[0]).toBe(DEFAULT_SKIN);
    expect([...SKIN_ORDER].sort()).toEqual([...SKINS].sort());
  });
});

describe("file names", () => {
  it("say what the picture shows", () => {
    expect(screenshotName({ plan: "mixed", tab: "changes", skin: "aws", mode: "dark", size: "narrow" })).toBe("screenshot-mixed-changes-aws-dark-narrow.png");
  });

  it("are distinct and safe for every plan there is", () => {
    const plans = readdirSync(join(ROOT, "examples", "plans"), { withFileTypes: true }).filter((e) => e.isDirectory());
    const tabs = ["changes", "outputs", "drift", "modules", "data-reads", "providers"];
    const names = plans.flatMap((plan) => shotsFor({ plan: plan.name, tabs })).map(screenshotName);
    expect(names.length).toBeGreaterThan(0);
    expect(() => manifestText(manifest(...names))).not.toThrow();
  });
});

describe("the manifest", () => {
  it("is JSON with the files last", () => {
    const text = manifestText({ ...manifest("a.png"), ffmpeg: "8" });
    expect(Object.keys(JSON.parse(text))).toEqual(["schema", "version", "platform", "chrome", "ffmpeg", "files"]);
    expect(text.endsWith("}\n")).toBe(true);
  });

  it("refuses a name used twice and one GitHub would change", () => {
    expect(() => manifestText(manifest("a.png", "a.png"))).toThrow('two files are called "a.png"');
    for (const name of ["a b.png", "a/b.png", "A.png", "../a.png", "a.exe"]) expect(() => manifestText(manifest(name))).toThrow("not a safe name");
  });
});

describe("images in the docs", () => {
  const IMAGES = join(ROOT, "docs", "images");
  const pages = ["README.md", ...readdirSync(join(ROOT, "docs")).filter((name) => name.endsWith(".md")).map((name) => join("docs", name))];
  const shown = pages.flatMap((page) =>
    [...readFileSync(join(ROOT, page), "utf8").matchAll(/<img[^>]*\ssrc="([^"]+)"|!\[[^\]]*\]\(([^)\s]+)/g)]
      .map((match) => (match[1] ?? match[2])!)
      .filter((src) => !/^[a-z]+:/i.test(src))
      .map((src) => ({ page, path: join(ROOT, dirname(page), src) })),
  );

  it("are all there", () => {
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter(({ path }) => !existsSync(path))).toEqual([]);
  });

  it("are all used", () => {
    const used = new Set(shown.map(({ path }) => path));
    expect(readdirSync(IMAGES).filter((name) => !used.has(join(IMAGES, name)))).toEqual([]);
  });

  it("come from npm run media", () => {
    // Not one of ours yet: no example plan has a provider alias inside a
    // module, or a provider setting withheld for its name.
    const byHand = ["report-providers.png"];
    expect(readdirSync(IMAGES).sort()).toEqual([...README_SHOTS.map(screenshotName), ...byHand].sort());
    for (const shot of README_SHOTS) {
      const png = readFileSync(join(IMAGES, screenshotName(shot)));
      const { width, height, scale } = SIZES[shot.size];
      // Width and height are the first two fields of a PNG's header.
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width * scale, height * scale]);
    }
  });
});
