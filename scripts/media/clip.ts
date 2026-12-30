/**
 * The demo clip: a storyboard played on the real report, one picture per
 * frame. Nothing is recorded in real time. Each step says how long it lasts,
 * the page is put in the state of every frame in turn, and a slow machine
 * only takes longer to give the same frames.
 */
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import type { Page, Viewport } from "./chrome";

export const CLIP_PLAN = "mixed";
/** 1920 x 1080 pixels, with the text half as large again as at scale 1. */
export const CLIP_VIEW: Viewport = { width: 1280, height: 720, scale: 1.5, mobile: false };
export const FPS = 30;

/** The bucket the clip opens and marks reviewed. */
const CARD = `[id="${CLIP_PLAN}--aws_s3_bucket.legacy_exports"]`;

export interface Recording {
  frames: Buffer[];
  /** The index of the frame that stands for the clip before it plays. */
  poster: number;
}

/** Headless Chrome draws no pointer, so the clip brings its own. */
function addPointer(): void {
  const svg = (name: string, attributes: Record<string, string>, parent: Element) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return parent.appendChild(el);
  };
  const root = svg("svg", { id: "media-pointer", width: "64", height: "64", viewBox: "-32 -32 64 64" }, document.documentElement) as SVGElement;
  Object.assign(root.style, { position: "fixed", left: "0", top: "0", zIndex: "2147483647", pointerEvents: "none" });
  svg("circle", { r: "0", fill: "#0969da", "fill-opacity": "0.25", stroke: "#0969da", "stroke-width": "2" }, root);
  svg("path", { d: "M0 0 L0 17 L4.2 13.2 L7 19.4 L9.8 18.1 L7.1 12.1 L12.6 12.1 Z", fill: "#111", stroke: "#fff", "stroke-width": "1.4", "stroke-linejoin": "round" }, root);
}

/** For the report to answer a click, which takes it milliseconds. */
const STEP_TIMEOUT = 5_000;

/** Starts and ends at rest. */
const ease = (t: number) => t * t * (3 - 2 * t);

class Recorder {
  readonly frames: Buffer[] = [];
  private x = 760;
  private y = 420;

  constructor(private readonly page: Page) {}

  private async frame(): Promise<void> {
    await this.page.settle();
    this.frames.push(await this.page.png());
  }

  private async draw(ring = 0): Promise<void> {
    await this.page.run(
      ({ x, y, ring }) => {
        const pointer = document.getElementById("media-pointer")!;
        pointer.style.transform = `translate(${x - 32}px, ${y - 32}px)`;
        const circle = pointer.querySelector("circle")!;
        circle.setAttribute("r", String(ring * 20));
        circle.setAttribute("opacity", String(ring === 0 ? 0 : 1 - ring));
      },
      { x: this.x, y: this.y, ring },
    );
  }

  async start(): Promise<void> {
    await this.page.run(addPointer, null);
    await this.draw();
    await this.page.mouse("mouseMoved", this.x, this.y);
    await this.frame();
  }

  /** Nothing moves: the last frame again, for this long. */
  hold(ms: number): void {
    const last = this.frames[this.frames.length - 1]!;
    for (let i = 0; i < Math.round((ms * FPS) / 1000); i++) this.frames.push(last);
  }

  /** To the middle of the one element `selector` names. */
  async moveTo(selector: string, ms: number): Promise<void> {
    const to = await this.page.run((selector) => {
      const found = document.querySelectorAll(selector);
      if (found.length !== 1) throw new Error(`${selector} matches ${found.length} elements`);
      const box = found[0]!.getBoundingClientRect();
      const [x, y] = [Math.round(box.left + Math.min(box.width / 2, 140)), Math.round(box.top + box.height / 2)];
      const top = document.elementFromPoint(x, y);
      if (!top || !(found[0]!.contains(top) || top.contains(found[0]!))) throw new Error(`${selector} is not on screen, or something covers it`);
      return { x, y };
    }, selector);
    const from = { x: this.x, y: this.y };
    const steps = Math.round((ms * FPS) / 1000);
    for (let i = 1; i <= steps; i++) {
      const t = ease(i / steps);
      this.x = Math.round((from.x + (to.x - from.x) * t) * 100) / 100;
      this.y = Math.round((from.y + (to.y - from.y) * t) * 100) / 100;
      await this.draw();
      // The real mouse goes along, for the hover styles.
      await this.page.mouse("mouseMoved", this.x, this.y);
      await this.frame();
    }
  }

  /**
   * A click where the pointer is, or `act` in its place, with a ring to show
   * it. `done` runs in the page with the selector `CARD`, and says whether the
   * click did what `step` calls it: a clip in which nothing happens looks fine
   * to everything else.
   */
  async click(step: string, done: (card: string) => boolean, act?: () => Promise<void>): Promise<void> {
    if (await this.page.run(done, CARD)) throw new Error(`clip, "${step}": the report is in that state before the click`);
    if (act) await act();
    else {
      await this.page.mouse("mousePressed", this.x, this.y);
      await this.page.mouse("mouseReleased", this.x, this.y);
    }
    const deadline = Date.now() + STEP_TIMEOUT;
    while (!(await this.page.run(done, CARD))) {
      if (Date.now() > deadline) throw new Error(`clip, "${step}": the click did not do it`);
      await this.page.settle();
    }
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      await this.draw(i / steps);
      await this.frame();
    }
    await this.draw();
    await this.frame();
  }

  /** Scroll until `selector` is `top` pixels below the top of the window. */
  async scrollTo(selector: string, top: number, ms: number): Promise<void> {
    const { from, to } = await this.page.run(
      ({ selector, top }) => {
        const wanted = scrollY + document.querySelector(selector)!.getBoundingClientRect().top - top;
        const most = document.documentElement.scrollHeight - innerHeight;
        return { from: scrollY, to: Math.round(Math.max(0, Math.min(wanted, most))) };
      },
      { selector, top },
    );
    const steps = Math.round((ms * FPS) / 1000);
    for (let i = 1; i <= steps; i++) {
      await this.page.run((y) => scrollTo(0, y), Math.round(from + (to - from) * ease(i / steps)));
      await this.page.mouse("mouseMoved", this.x, this.y);
      await this.frame();
    }
  }
}

/** Open the report, filter to destroy, open a resource, mark it reviewed, switch the theme. */
export async function recordClip(page: Page, report: string): Promise<Recording> {
  await page.viewport(CLIP_VIEW);
  await page.open(report, "light");
  const show = new Recorder(page);
  const pickSkin = (skin: string) =>
    // The list of a <select> is drawn by the system, not by the page, so it
    // cannot be in the picture: the choice is made the way the list makes it.
    page.run((skin) => {
      const select = document.querySelector<HTMLSelectElement>("#skin-select")!;
      select.value = skin;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }, skin);

  await show.start();
  show.hold(1800);

  await show.moveTo('.stats [data-filter="delete"]', 900);
  show.hold(200);
  await show.click("filter to destroy", () => {
    const shown = Array.from(document.querySelectorAll('.ws:not([hidden]) .res:not([hidden])'));
    const pressed = document.querySelector('.stats [data-filter="delete"]')?.getAttribute("aria-pressed") === "true";
    return pressed && shown.length > 0 && shown.every((card) => card.getAttribute("data-action") === "delete");
  });
  show.hold(1200);

  // The destroys arrive open; folded, the three of them fit on one screen.
  await show.moveTo('[data-panel="changes"] [data-level="resources"]', 900);
  show.hold(200);
  await show.click("fold the resources", () => document.querySelector('.ws:not([hidden]) .res[open]:not([hidden])') === null);
  show.hold(500);
  await show.scrollTo('[role="tabpanel"][data-panel="changes"]', 60, 900);
  show.hold(800);

  await show.moveTo(`${CARD} > summary .addr`, 900);
  show.hold(200);
  await show.click("open the bucket", (card) => document.querySelector<HTMLDetailsElement>(card)!.open);
  show.hold(500);
  await show.scrollTo(CARD, 194, 700);
  show.hold(2200);

  await show.moveTo(`${CARD} > summary .rvl input`, 900);
  show.hold(200);
  await show.click("mark the bucket reviewed", (selector) => {
    const card = document.querySelector(selector)!;
    return card.classList.contains("is-rv") && card.querySelector<HTMLInputElement>(".rvl input")!.checked;
  });
  show.hold(1600);

  // The poster is from half way there: the card is marked, and the pointer
  // is off the mark and over nothing else.
  const poster = show.frames.length + 13;
  await show.moveTo("#theme-toggle", 900);
  show.hold(200);
  await show.click("switch to dark", () => document.documentElement.getAttribute("data-theme") === "dark");
  show.hold(1500);

  await show.moveTo("#skin-select", 500);
  show.hold(200);
  await show.click("Terraform theme", () => document.documentElement.getAttribute("data-skin") === "terraform", () => pickSkin("terraform"));
  show.hold(1500);
  await show.click("AWS theme", () => document.documentElement.getAttribute("data-skin") === "aws", () => pickSkin("aws"));
  show.hold(2000);

  return { frames: show.frames, poster };
}

/* ---------- encoding ---------- */

/** These calls hold up everything else, the limit on the whole run included. */
const VERSION_TIMEOUT = 30_000;

/** `FFMPEG`, or the `ffmpeg` on the PATH. */
export function findFfmpeg(): string {
  const bin = process.env.FFMPEG ?? "ffmpeg";
  if (spawnSync(bin, ["-version"], { stdio: "ignore", timeout: VERSION_TIMEOUT }).status !== 0) {
    throw new Error(
      `cannot run ${process.env.FFMPEG ? `FFMPEG (${bin})` : "ffmpeg"}, which the clip needs. Install it (brew install ffmpeg, apt-get install ffmpeg), ` +
        "set FFMPEG to its path, or make the screenshots alone with: npm run media -- --screenshots",
    );
  }
  return bin;
}

export function ffmpegVersion(bin: string): string {
  return /^ffmpeg version (\S+)/.exec(spawnSync(bin, ["-version"], { encoding: "utf8", timeout: VERSION_TIMEOUT }).stdout)?.[1] ?? "unknown";
}

// A fixed number of threads: the encoders divide the work by it, and the
// result would otherwise depend on how many cores the machine has.
const CODECS = {
  // VP9 profile 0.
  vp9: ["-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-deadline", "good", "-cpu-used", "2", "-row-mt", "1", "-threads", "4"],
  // H.264 High at level 4.0, which old phones decode too, with the header first
  // so that it plays while it loads.
  h264: ["-c:v", "libx264", "-profile:v", "high", "-level", "4.0", "-preset", "slow", "-refs", "4", "-crf", "20", "-threads", "4", "-movflags", "+faststart"],
} as const;

export async function encodeClip(ffmpeg: string, codec: keyof typeof CODECS, frames: readonly Buffer[], file: string): Promise<void> {
  const args = [
    ...["-hide_banner", "-loglevel", "error", "-y"],
    ...["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-"],
    // 4:2:0 is what every browser decodes; the matrix is said both to the
    // converter and to the player, or the colours shift.
    ...["-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p"],
    ...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
    ...CODECS[codec],
    // No sound, date or random id in the file. The names of the encoders stay
    // in both, and in the MP4 also x264's build and settings.
    ...["-an", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact"],
    file,
  ];
  const encoder = spawn(ffmpeg, args, { stdio: ["pipe", "inherit", "inherit"] });
  const kill = () => encoder.kill("SIGKILL");
  process.on("exit", kill);
  const done = new Promise<void>((resolve, reject) => {
    encoder.on("error", reject);
    encoder.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg failed on ${codec} (exit ${code})`))));
  });
  // When it dies early the exit code is the thing to report, not the broken pipe.
  encoder.stdin.on("error", () => {});
  const feed = async () => {
    for (const frame of frames) if (!encoder.stdin.write(frame)) await once(encoder.stdin, "drain");
    encoder.stdin.end();
  };
  await Promise.race([Promise.all([feed(), done]), done]).finally(() => process.off("exit", kill));
}
