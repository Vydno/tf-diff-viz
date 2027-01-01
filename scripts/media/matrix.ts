/**
 * What `npm run media` captures, what the files are called and how the
 * manifest lists them. No browser in here, so the tests can hold it to that.
 */
import { DEFAULT_SKIN, SKINS, type Skin } from "../../src/core/render/skins";

/** Everything goes in here, at the root of the repository, in one flat directory. */
export const OUTPUT_DIR = "media";
export const MANIFEST_FILE = "media.json";

export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/** Viewports in CSS pixels. `mobile` lays the page out as a phone does. */
export const SIZES = {
  desktop: { width: 1440, height: 900, scale: 2, mobile: false },
  narrow: { width: 390, height: 844, scale: 2, mobile: true },
  /** Desktop with a quarter of the pixels: these are committed, and shown 880 pixels wide. */
  readme: { width: 1440, height: 900, scale: 1, mobile: false },
} as const;
export type Size = keyof typeof SIZES;
/** What every tab is captured at; `readme` is for `README_SHOTS` alone. */
const MATRIX_SIZES = ["desktop", "narrow"] as const satisfies readonly Size[];

export interface Shot {
  plan: string;
  tab: string;
  skin: Skin;
  mode: Mode;
  size: Size;
}

/** A plan and the tabs its report has, as read from the report. */
export interface PlanTabs {
  plan: string;
  tabs: readonly string[];
}

/** The default skin first, whatever order the product lists them in. */
export const SKIN_ORDER: readonly Skin[] = [DEFAULT_SKIN, ...SKINS.filter((skin) => skin !== DEFAULT_SKIN)];

/** Every tab a plan has, in every skin, light and dark, at every width. */
export function shotsFor({ plan, tabs }: PlanTabs): Shot[] {
  return tabs.flatMap((tab) =>
    SKIN_ORDER.flatMap((skin) => MODES.flatMap((mode) => MATRIX_SIZES.map((size) => ({ plan, tab, skin, mode, size })))),
  );
}

export function screenshotName(shot: Shot): string {
  return `screenshot-${shot.plan}-${shot.tab}-${shot.skin}-${shot.mode}-${shot.size}.png`;
}

export const CLIP = { webm: "demo.webm", mp4: "demo.mp4", poster: "demo-poster.png" } as const;

/** The screenshots the README shows, committed under `docs/images/` with the same names. */
export const README_SHOTS: readonly Shot[] = [
  ...SKIN_ORDER.map((skin): Shot => ({ plan: "mixed", tab: "changes", skin, mode: "light", size: "readme" })),
  { plan: "modules", tab: "providers", skin: "github", mode: "light", size: "readme" },
];

interface FileEntry {
  file: string;
  /** In pixels: the viewport times its scale. */
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface ScreenshotEntry extends FileEntry, Shot {
  kind: "screenshot";
  viewport: { width: number; height: number; scale: number };
}

export interface ClipEntry extends FileEntry {
  kind: "clip";
  plan: string;
  codec: string;
  seconds: number;
  fps: number;
}

export interface PosterEntry extends FileEntry {
  kind: "poster";
  plan: string;
  /** Where in the clip the frame is from. */
  atSeconds: number;
}

export type MediaEntry = ScreenshotEntry | ClipEntry | PosterEntry;

export interface Manifest {
  schema: 1;
  /** The version in package.json. */
  version: string;
  /** What the pixels depend on besides the commit. */
  platform: string;
  chrome: string;
  /** Absent when there is no clip. */
  ffmpeg?: string;
  /** Over the clip's frames in order, before encoding. */
  framesSha256?: string;
  files: MediaEntry[];
}

/**
 * Release assets share one flat namespace, and GitHub renames a file whose
 * name has anything else in it, which would break the links to it.
 */
const SAFE_NAME = /^[a-z0-9][a-z0-9-]*\.(png|webm|mp4)$/;

/** The manifest as written. Has no time of its own, so equal runs give equal files. */
export function manifestText(manifest: Manifest): string {
  const seen = new Set<string>();
  for (const { file } of manifest.files) {
    if (!SAFE_NAME.test(file)) throw new Error(`"${file}" is not a safe name for a release asset`);
    if (seen.has(file)) throw new Error(`two files are called "${file}"`);
    seen.add(file);
  }
  const { files, ...about } = manifest;
  return `${JSON.stringify({ ...about, files }, null, 2)}\n`;
}
