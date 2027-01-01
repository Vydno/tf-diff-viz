/**
 * Screenshots and the demo clip, made from the reports the CLI writes for the
 * plans in `examples/plans/`. See docs/media.md.
 *
 *   npm run media                      # everything, into media/
 *   npm run media -- --screenshots     # no clip, so no ffmpeg needed
 *   npm run media -- --clip            # only the clip
 *   npm run media -- --readme          # everything, then update docs/images/
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";
import { DEFAULT_SKIN, type Skin } from "../../src/core/render/skins";
import { findChrome, launch, limit, type Page } from "./chrome";
import { CLIP_PLAN, CLIP_VIEW, encodeClip, ffmpegVersion, findFfmpeg, FPS, recordClip } from "./clip";
import { findLocal, localTraces } from "./local";
import { CLIP, MANIFEST_FILE, manifestText, OUTPUT_DIR, README_SHOTS, SIZES, screenshotName, shotsFor, SKIN_ORDER, type Manifest } from "./matrix";

const ROOT = process.cwd();
const PLANS = join(ROOT, "examples", "plans");
const OUT = join(ROOT, OUTPUT_DIR);
const README_IMAGES = join(ROOT, "docs", "images");

/** What the report shows as the time it was generated and the directory of the root. */
const NOW = "2026-01-15T09:30:00.000Z";
const reportDir = (plan: string) => `infra/${plan}`;

const CLIP_SECONDS = { min: 20, max: 30 };
const CLIP_MAX_BYTES = 5_000_000;
/** One report takes the CLI about a second. */
const RENDER_TIMEOUT = 60_000;

const { values: options } = parseArgs({
  options: {
    screenshots: { type: "boolean", default: false },
    clip: { type: "boolean", default: false },
    readme: { type: "boolean", default: false },
  },
});
const both = options.screenshots === options.clip;
const wantScreenshots = both || options.screenshots;
const wantClip = both || options.clip;

const work = mkdtempSync(join(tmpdir(), "tf-diff-viz-media-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
// Exiting is what runs that, and what stops Chrome; a signal alone does neither.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => process.exit(1));
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

function planNames(): string[] {
  return readdirSync(PLANS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** The report of one plan opening in one skin, exactly as the CLI writes it. */
function renderReport(plan: string, skin: Skin): string {
  const source = join(PLANS, plan);
  const dir = join(work, reportDir(plan));
  const out = join(dir, `${skin}.html`);
  mkdirSync(dir, { recursive: true });
  const packed = join(source, "plan.json.gz");
  const json = existsSync(packed) ? gunzipSync(readFileSync(packed)) : readFileSync(join(source, "plan.json"));
  writeFileSync(join(dir, "plan.json"), json);
  const args = [`${plan}=${reportDir(plan)}/plan.json`, "--theme", skin, "--out", out, "--quiet"];
  for (const [flag, file] of [["--modules", "modules.json"], ["--base-modules", "base-modules.json"]] as const) {
    if (existsSync(join(source, file))) args.push(flag, join(source, file));
  }
  execFileSync(process.execPath, ["--import", join(ROOT, "scripts", "media", "pin.mjs"), join(ROOT, "bin", "tf-diff-viz.mjs"), ...args], {
    // The report names the directory of the plan relative to this one.
    cwd: work,
    env: { ...process.env, MEDIA_NOW: NOW },
    stdio: ["ignore", "ignore", "inherit"],
    // Nothing else runs meanwhile, not even the limit on the whole run.
    timeout: RENDER_TIMEOUT,
    killSignal: "SIGKILL",
  });

  const html = readFileSync(out, "utf8");
  if (!html.includes(`dir <code>${reportDir(plan)}</code>`)) throw new Error(`${plan}: the report does not show ${reportDir(plan)} as its directory`);
  const local = findLocal(html, localTraces(ROOT, work));
  if (local) throw new Error(`${plan}: the report shows ${local}, which is of this machine`);
  return `${reportDir(plan)}/${skin}.html`;
}

/** Fails when the page is not in the state the file name is going to claim. */
async function assertState(page: Page, want: { skin: string; mode: string; tab: string }): Promise<void> {
  const got = await page.run(
    () => ({
      skin: document.documentElement.getAttribute("data-skin"),
      mode: document.documentElement.getAttribute("data-theme"),
      tab: document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute("data-tab"),
    }),
    null,
  );
  for (const key of ["skin", "mode", "tab"] as const) {
    if (got[key] !== want[key]) throw new Error(`the page shows ${key} "${got[key]}", expected "${want[key]}"`);
  }
}

/**
 * Puts the row of tabs at the top of the window. Under a short tab the page
 * ends before it can scroll that far, so it first gets an empty window's
 * height below its end; the report file stays as the CLI wrote it.
 */
async function scrollToTabs(page: Page): Promise<void> {
  const top = await page.run(() => {
    document.documentElement.style.paddingBottom = "100vh";
    const tabs = document.querySelector('[role="tablist"]')!;
    tabs.scrollIntoView();
    return tabs.getBoundingClientRect().top;
  }, null);
  if (Math.abs(top) >= 1) throw new Error(`the row of tabs is ${top} px from the top of the picture`);
}

/**
 * Fails when the system has no font for a symbol the report draws, or only a
 * colour emoji for it: boxes and orange arrows are not what the report looks
 * like, and nobody looks at every picture of a release.
 */
async function assertFonts(page: Page): Promise<void> {
  const wrong = await page.run(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.font = `24px ${getComputedStyle(document.body).fontFamily}`;
    const draw = (char: string) => {
      context.clearRect(0, 0, 40, 40);
      context.fillText(char, 4, 30);
      return context.getImageData(0, 0, 40, 40).data;
    };
    // No font has a glyph for this one, so it shows what a missing one looks like.
    const missing = draw("\u{10FFFE}").join();
    // The tick is in the stylesheet, not in the text.
    const symbols = new Set([...(document.body.textContent ?? ""), "\u2713"].filter((char) => /[^\s\x00-\x7F]/.test(char)));
    return [...symbols].filter((char) => {
      const pixels = draw(char);
      if (pixels.join() === missing) return true;
      // Drawn in black, so only a colour font gives anything but grey.
      return pixels.some((value, i) => i % 4 !== 3 && value !== pixels[i - (i % 4)]);
    });
  }, null);
  if (wrong.length > 0) throw new Error(`no plain font here has ${wrong.join(" ")}, which the report draws. On Linux install fonts-noto-core; see docs/media.md`);
}

async function takeScreenshots(page: Page, base: string, manifest: Manifest): Promise<void> {
  for (const plan of planNames()) {
    const reports = new Map(SKIN_ORDER.map((skin) => [skin, base + renderReport(plan, skin)]));
    await page.open([...reports.values()][0]!, "light");
    await assertFonts(page);
    const tabs = await page.run(() => Array.from(document.querySelectorAll('[role="tab"]')).map((tab) => tab.getAttribute("data-tab")!), null);

    const shots = [...shotsFor({ plan, tabs }), ...README_SHOTS.filter((shot) => shot.plan === plan)];
    for (const shot of shots) {
      const { mobile, ...viewport } = SIZES[shot.size];
      await page.viewport({ ...viewport, mobile });
      // A fresh load each time: no picture depends on the ones before it.
      await page.open(`${reports.get(shot.skin)}#${plan}/${shot.tab}`, shot.mode);
      await assertState(page, shot);
      // On a phone the counts and the banner fill the first screen, whatever
      // the tab. Changes shows them; the others start at the row of tabs, or
      // some of them would hardly show the tab they are named after.
      if (mobile && shot.tab !== tabs[0]) await scrollToTabs(page);
      await page.settle();
      const png = await page.png();
      const file = screenshotName(shot);
      writeFileSync(join(OUT, file), png);
      manifest.files.push({
        file,
        kind: "screenshot",
        ...shot,
        viewport,
        width: viewport.width * viewport.scale,
        height: viewport.height * viewport.scale,
        bytes: png.length,
        sha256: sha256(png),
      });
    }
    console.log(`  ${plan}: ${tabs.join(", ")} (${shots.length} files)`);
  }
  const written = new Set(manifest.files.map(({ file }) => file));
  const missing = README_SHOTS.map(screenshotName).filter((file) => !written.has(file));
  if (missing.length > 0) throw new Error(`the README's ${missing.join(", ")} was not made`);
}

async function makeClip(page: Page, base: string, manifest: Manifest): Promise<void> {
  const ffmpeg = findFfmpeg();
  const report = base + renderReport(CLIP_PLAN, DEFAULT_SKIN);
  await page.open(report, "light");
  await assertFonts(page);
  const recording = await recordClip(page, report);
  const size = { width: CLIP_VIEW.width * CLIP_VIEW.scale, height: CLIP_VIEW.height * CLIP_VIEW.scale };
  const seconds = recording.frames.length / FPS;
  if (seconds < CLIP_SECONDS.min || seconds > CLIP_SECONDS.max) throw new Error(`the clip lasts ${seconds} s, not ${CLIP_SECONDS.min} to ${CLIP_SECONDS.max}`);
  manifest.ffmpeg = ffmpegVersion(ffmpeg);
  manifest.framesSha256 = sha256(Buffer.from(recording.frames.map(sha256Cached()).join("\n")));
  for (const [file, codec] of [[CLIP.webm, "vp9"], [CLIP.mp4, "h264"]] as const) {
    await encodeClip(ffmpeg, codec, recording.frames, join(OUT, file));
    const video = readFileSync(join(OUT, file));
    if (video.length >= CLIP_MAX_BYTES) throw new Error(`${file} is ${video.length} bytes, over the limit of ${CLIP_MAX_BYTES}`);
    manifest.files.push({ file, kind: "clip", plan: CLIP_PLAN, codec, seconds, fps: FPS, ...size, bytes: video.length, sha256: sha256(video) });
  }
  const poster = recording.frames[recording.poster]!;
  writeFileSync(join(OUT, CLIP.poster), poster);
  manifest.files.push({ file: CLIP.poster, kind: "poster", plan: CLIP_PLAN, atSeconds: Math.round((recording.poster / FPS) * 1000) / 1000, ...size, bytes: poster.length, sha256: sha256(poster) });
  console.log(`  clip: ${seconds} s, ${recording.frames.length} frames`);
}

/** A held frame is one buffer many times over; hash it once. */
function sha256Cached(): (frame: Buffer) => string {
  const known = new Map<Buffer, string>();
  return (frame) => {
    if (!known.has(frame)) known.set(frame, sha256(frame));
    return known.get(frame)!;
  };
}

/** The committed images are the ones a Mac draws; see docs/media.md. */
function updateReadmeImages(): void {
  if (process.platform !== "darwin") throw new Error("--readme needs macOS: the README's images come from there, and another system's fonts would redraw them all");
  mkdirSync(README_IMAGES, { recursive: true });
  for (const shot of README_SHOTS) copyFileSync(join(OUT, screenshotName(shot)), join(README_IMAGES, screenshotName(shot)));
  console.log(`  docs/images: ${README_SHOTS.length} files`);
}

async function main(): Promise<void> {
  if (options.readme && !wantScreenshots) throw new Error("--readme copies screenshots, so it cannot go with --clip alone");
  const plans = planNames();
  const absent = [...new Set([CLIP_PLAN, ...README_SHOTS.map((shot) => shot.plan)])].filter((plan) => !plans.includes(plan));
  if (absent.length > 0) throw new Error(`examples/plans/ has no "${absent.join('", "')}", which the clip or the README shows`);
  const chrome = findChrome();
  const server = createServer((req, res) => {
    // Only what this script rendered, and only to this machine.
    const path = resolve(work, `.${new URL(req.url ?? "/", "http://x").pathname}`);
    if (!path.startsWith(work) || !path.endsWith(".html") || !existsSync(path)) res.writeHead(404).end();
    else res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(readFileSync(path));
  });
  await new Promise<void>((done, reject) => server.once("error", reject).listen(0, "127.0.0.1", done));
  try {
    const page = await launch(chrome);
    try {
      await capture(page, `http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    } finally {
      await page.close();
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

async function capture(page: Page, base: string): Promise<void> {
  // Nothing of an earlier run is left to be taken for this one's.
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT);

  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const manifest: Manifest = { schema: 1, version, platform: `${process.platform}-${process.arch}`, chrome: page.version, files: [] };
  const save = () => writeFileSync(join(OUT, MANIFEST_FILE), manifestText(manifest));
  console.log(`media: ${page.version} on ${manifest.platform}`);
  if (wantScreenshots) {
    await takeScreenshots(page, base, manifest);
    // Before the clip, which can fail for want of ffmpeg.
    save();
    if (options.readme) updateReadmeImages();
  }
  if (wantClip) {
    await makeClip(page, base, manifest);
    save();
  }
  const bytes = manifest.files.reduce((sum, file) => sum + file.bytes, 0);
  console.log(`media: ${manifest.files.length} files, ${(bytes / 1e6).toFixed(1)} MB, listed in ${OUTPUT_DIR}/${MANIFEST_FILE}`);
}

/**
 * Exits in every case, rather than when nothing is left to wait for: a run
 * that hangs would hold a release job until the job's own limit.
 */
function finish(error?: unknown): never {
  if (error !== undefined) console.error(`media: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(error === undefined ? 0 : 1);
}

try {
  // Many times what a run takes, for what no limit on a single step catches.
  const seconds = limit("MEDIA_RUN_TIMEOUT", 15 * 60);
  setTimeout(() => finish(new Error(`not finished after ${seconds} s, given up`)), seconds * 1000);
  main().then(() => finish(), finish);
} catch (error) {
  finish(error);
}
