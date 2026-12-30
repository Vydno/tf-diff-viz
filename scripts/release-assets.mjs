/**
 * Build everything a release publishes besides its tag, and the manifest that
 * lists it, into release-out/.
 *
 *   node scripts/release-assets.mjs --tag v1.0.0       # every asset set must be there
 *   node scripts/release-assets.mjs --tag v1.0.0-rc.1  # a missing set is reported and listed
 *   node scripts/release-assets.mjs --dry-run          # the same, for the version in package.json
 *
 * The same commit gives the same bytes, as the only date in them is the
 * commit's. The screenshots and the clip also depend on the machine.
 * The manifest's fields are a contract, see docs/releasing.md.
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";
import { buildBrowser } from "./build-browser.mjs";
import { parseTag } from "./release-version.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "release-out");

export const MANIFEST_SCHEMA = 1;
export const MANIFEST = "tf-diff-viz-manifest.json";
export const SUMS = "SHA256SUMS";

/**
 * The one list of what a release carries, and where each set is found.
 *
 * `plans` is a directory with one directory per plan, whose sources are
 * published along with a report per theme. `media` is what `npm run media`
 * writes: one flat directory with a list of its files, see collectMedia. For
 * the others `kinds` maps each extension the directory may hold to a kind of
 * asset, and every one of them is needed.
 */
export const ASSET_SETS = [
  {
    id: "browser",
    dir: "browser/dist",
    kinds: { ".mjs": "browser-bundle" },
    source: "`npm run build:browser` (#25)",
  },
  { id: "showcase", dir: "examples/plans", plans: true, source: "the showcase plans (#26)" },
  { id: "media", dir: "media", media: true, source: "`npm run media` (#27)" },
];

/** What `npm run media` calls its list, and the `schema` of it that is read here. */
const MEDIA_LIST = "media.json";
const MEDIA_SCHEMA = 1;

/**
 * Each `kind` in media.json: the set it counts towards, the kind of asset, the
 * name such a file has to have, and the fields the manifest takes over. They
 * keep their names but for two: `skin` is `theme` everywhere else in the
 * manifest, and `size` means bytes there, so desktop or narrow is the `layout`.
 */
const MEDIA_KINDS = {
  screenshot: {
    set: "screenshots",
    kind: "screenshot",
    name: (e) => [`screenshot-${e.plan}-${e.tab}-${e.skin}-${e.mode}-${e.size}.png`],
    about: ({ plan, tab, skin, mode, size, width, height, viewport }) => ({ plan, theme: skin, tab, mode, layout: size, width, height, viewport }),
  },
  clip: {
    set: "clip",
    kind: "clip",
    name: () => ["demo.webm", "demo.mp4"],
    about: ({ plan, codec, seconds, fps, width, height }) => ({ plan, codec, seconds, fps, width, height }),
  },
  poster: {
    set: "clip",
    kind: "clip-poster",
    name: () => ["demo-poster.png"],
    about: ({ plan, atSeconds, width, height }) => ({ plan, atSeconds, width, height }),
  },
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Not localeCompare: the order must not depend on the machine. */
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Directory entries without dotfiles, which are the file manager's or the editor's. */
const list = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith(".")).sort(byName) : []);

function collectFiles(root, set) {
  const assets = list(join(root, set.dir)).map((entry) => {
    const kind = set.kinds[extname(entry.name)];
    if (!entry.isFile() || !kind) {
      throw new Error(`${set.dir}/${entry.name} is not a ${Object.keys(set.kinds).join(", ")} file. Remove it, or declare it in ASSET_SETS.`);
    }
    return { name: entry.name, kind, bytes: readFileSync(join(root, set.dir, entry.name)) };
  });
  const absent = Object.keys(set.kinds).filter((ext) => !assets.some((asset) => extname(asset.name) === ext));
  return { assets, missing: absent.length > 0 ? [{ set: set.id, reason: `no ${absent.join(" or ")} file in ${set.dir}` }] : [] };
}

/**
 * The screenshots and the clip. The list beside them is held to the directory,
 * both ways and byte for byte, so that a file left over from another run, or
 * cut short, does not get into a release. What the list knows about a file goes
 * into the manifest; the list itself is not published, as two manifests could
 * disagree.
 */
function collectMedia(root, set, version) {
  const dir = join(root, set.dir);
  const listPath = join(dir, MEDIA_LIST);
  const found = new Map(list(dir).map((entry) => [entry.name, entry]));
  if (found.size > 0 && !found.has(MEDIA_LIST)) throw new Error(`${set.dir} has files and no ${MEDIA_LIST}: the run of \`npm run media\` that wrote them did not finish.`);
  found.delete(MEDIA_LIST);

  const media = existsSync(listPath) ? JSON.parse(readFileSync(listPath, "utf8")) : { schema: MEDIA_SCHEMA, version, files: [] };
  if (media.schema !== MEDIA_SCHEMA || !Array.isArray(media.files)) throw new Error(`${set.dir}/${MEDIA_LIST} has schema ${media.schema}. This script reads ${MEDIA_SCHEMA}.`);
  if (media.version !== version) throw new Error(`${set.dir} was made for version ${media.version}, not ${version}. Run \`npm run media\` again.`);

  const assets = [];
  for (const entry of media.files) {
    const where = `${set.dir}/${entry.file}`;
    const known = Object.hasOwn(MEDIA_KINDS, entry.kind) ? MEDIA_KINDS[entry.kind] : undefined;
    if (!known) throw new Error(`${where} is a ${JSON.stringify(entry.kind)}, which this script does not know. Declare it in MEDIA_KINDS.`);
    // Also what keeps a path out of here.
    if (!known.name(entry).includes(entry.file) || !/^[a-z0-9][a-z0-9-]*\.[a-z0-9]+$/.test(entry.file)) throw new Error(`${where} is not what a ${entry.kind} of that description is called.`);
    if (!found.get(entry.file)?.isFile()) throw new Error(`${where} is in ${MEDIA_LIST} ${media.files.filter(({ file }) => file === entry.file).length > 1 ? "twice" : "and not in the directory"}.`);
    found.delete(entry.file);

    const bytes = readFileSync(join(dir, entry.file));
    if (bytes.length !== entry.bytes) throw new Error(`${where} has ${bytes.length} bytes, ${MEDIA_LIST} says ${entry.bytes}.`);
    if (sha256(bytes) !== entry.sha256) throw new Error(`${where} has the SHA-256 ${sha256(bytes)}, ${MEDIA_LIST} says ${entry.sha256}.`);
    const about = known.about(entry);
    const unknown = Object.keys(about).filter((field) => about[field] === undefined);
    if (unknown.length > 0) throw new Error(`${where} has no value for its ${unknown.join(", ")} in ${MEDIA_LIST}.`);
    // An image of the repository's README, committed there.
    if (entry.kind === "screenshot" && entry.size === "readme") continue;
    assets.push({ name: entry.file, kind: known.kind, about, bytes });
  }
  if (found.size > 0) throw new Error(`${set.dir} has ${[...found.keys()].join(", ")}, which ${MEDIA_LIST} does not list.`);

  const names = new Set(assets.map(({ name }) => name));
  const missing = [];
  if (!assets.some(({ kind }) => kind === "screenshot")) missing.push({ set: "screenshots", reason: `no screenshot in ${set.dir}` });
  const clip = ["demo.webm", "demo.mp4", "demo-poster.png"].filter((name) => !names.has(name));
  if (clip.length > 0) missing.push({ set: "clip", reason: `no ${clip.join(" or ")} in ${set.dir}` });

  const { platform, chrome, ffmpeg, framesSha256 } = media;
  return { assets, missing, ...(assets.length > 0 ? { madeWith: { platform, chrome, ffmpeg, framesSha256 } } : {}) };
}

function collectPlans(root, set, render) {
  const assets = [];
  for (const entry of list(join(root, set.dir))) {
    if (entry.isFile() && extname(entry.name) === ".md") continue;
    if (!entry.isDirectory()) throw new Error(`${set.dir}/${entry.name} is not a directory with a plan. Each plan has its own.`);
    const plan = entry.name;
    const dir = join(root, set.dir, plan);
    const sources = ["plan.json", "plan.json.gz"].filter((file) => existsSync(join(dir, file)));
    if (sources.length !== 1) throw new Error(`${set.dir}/${plan} needs one of plan.json and plan.json.gz, and has ${sources.length === 0 ? "neither" : "both"}.`);

    // Published as committed, so that a copy can be compared with the tag.
    const add = (file, name, kind) => {
      const bytes = readFileSync(join(dir, file));
      assets.push({ name, kind, about: { plan }, bytes });
      return (file.endsWith(".gz") ? gunzipSync(bytes) : bytes).toString("utf8");
    };
    const showcase = { label: plan, plan: add(sources[0], sources[0].replace("plan", `plan-${plan}`), "showcase-plan") };
    if (existsSync(join(dir, "modules.json"))) showcase.modules = add("modules.json", `modules-${plan}.json`, "showcase-modules");
    if (existsSync(join(dir, "base-modules.json"))) {
      if (showcase.modules === undefined) throw new Error(`${set.dir}/${plan} has a base-modules.json and no modules.json to compare it with.`);
      showcase.baseModules = add("base-modules.json", `base-modules-${plan}.json`, "showcase-base-modules");
    }

    let reports;
    try {
      reports = render(showcase);
    } catch (error) {
      throw new Error(`${set.dir}/${plan} does not render: ${error.message}`);
    }
    for (const { theme, html } of reports) {
      assets.push({ name: `report-${plan}-${theme}.html`, kind: "showcase-report", about: { plan, theme }, bytes: Buffer.from(html, "utf8") });
    }
  }
  return { assets, missing: assets.length === 0 ? [{ set: set.id, reason: `no plan in ${set.dir}` }] : [] };
}

/** GitHub renames what it does not like and refuses empty files; a flat list holds a name once. */
function checkAssets(assets) {
  const taken = new Set([MANIFEST, SUMS].map((name) => name.toLowerCase()));
  for (const { name, bytes } of assets) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name) || name.includes("..")) {
      throw new Error(`${JSON.stringify(name)} cannot be an asset's name: use letters, digits, ".", "_" and "-".`);
    }
    if (taken.has(name.toLowerCase())) throw new Error(`Two assets are called ${name}.`);
    taken.add(name.toLowerCase());
    if (bytes.length === 0) throw new Error(`${name} is empty.`);
  }
}

/** The renderer of this checkout, sorted as in English like the browser bundle, whatever the machine's locale. */
async function loadRenderer() {
  const dir = mkdtempSync(join(tmpdir(), "tfdv-release-"));
  try {
    const outfile = join(dir, "render.mjs");
    await build({
      absWorkingDir: ROOT,
      entryPoints: ["scripts/render-showcase.ts"],
      outfile,
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node20",
      define: { TF_DIFF_VIZ_LOCALE: '"en-US"' },
      logLevel: "warning",
    });
    return (await import(pathToFileURL(outfile).href)).renderShowcase;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Write the assets of `root` to the new directory `out`. With `full`, a set
 * that is missing or incomplete is an error; without, it is listed in the
 * manifest's `missing`.
 */
export async function buildAssets({ root, out, version, commit, date, full, sets = ASSET_SETS }) {
  const renderShowcase = await loadRenderer();
  const render = (showcase) => renderShowcase(showcase, version, date);

  const assets = [];
  const missing = [];
  let media;
  for (const set of sets) {
    const found = set.plans ? collectPlans(root, set, render) : set.media ? collectMedia(root, set, version) : collectFiles(root, set);
    assets.push(...found.assets);
    missing.push(...found.missing.map(({ set: id, reason }) => ({ set: id, reason: `${reason}; it comes from ${set.source}` })));
    media ??= found.madeWith;
  }
  if (full && missing.length > 0) {
    throw new Error(
      `A full release needs every asset set, and ${version} lacks:\n` +
        missing.map(({ set, reason }) => `- ${set}: ${reason}`).join("\n") +
        "\nOnly a pre-release, such as v1.0.0-rc.1, or --dry-run may go without.",
    );
  }
  checkAssets(assets);
  assets.sort(byName);

  const manifest = {
    schema: MANIFEST_SCHEMA,
    product: "tf-diff-viz",
    version,
    tag: `v${version}`,
    commit,
    date: date.toISOString(),
    missing,
    ...(media ? { media } : {}),
    assets: assets.map(({ name, kind, about, bytes }) => ({
      name,
      kind,
      ...about,
      size: bytes.length,
      sha256: sha256(bytes),
    })),
  };
  const files = [...assets, { name: MANIFEST, bytes: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8") }].sort(byName);
  const sums = files.map(({ name, bytes }) => `${sha256(bytes)}  ${name}\n`).join("");

  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(out); // fails on leftovers, which would be uploaded too
  for (const { name, bytes } of files) writeFileSync(join(out, name), bytes);
  writeFileSync(join(out, SUMS), sums);
  return manifest;
}

async function main() {
  const { values } = parseArgs({ options: { tag: { type: "string" }, "dry-run": { type: "boolean", default: false } } });
  const packaged = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
  const version = parseTag(values.tag ?? `v${packaged}`);
  if (!version) throw new Error(`${JSON.stringify(values.tag)} is not a version tag such as v1.0.0 or v1.0.0-rc.1.`);
  if (version.version !== packaged) throw new Error(`package.json says ${packaged}, the tag ${version.version}.`);
  const full = !values["dry-run"] && version.pre === undefined;

  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  if (git("status", "--porcelain") !== "") {
    const text = "The working tree has changes, so the assets are not those of the commit the manifest names.";
    if (full) throw new Error(text);
    console.log(`note: ${text}`);
  }

  await buildBrowser();
  rmSync(OUT, { recursive: true, force: true });
  const manifest = await buildAssets({
    root: ROOT,
    out: join(OUT, "assets"),
    version: version.version,
    commit: git("rev-parse", "HEAD"),
    date: new Date(git("show", "-s", "--format=%cI", "HEAD")),
    full,
  });

  console.log(`${manifest.tag} at ${manifest.commit}, ${manifest.date}${full ? "" : " (dry run)"}`);
  for (const { name, kind, size, sha256: hash } of manifest.assets) {
    console.log(`  ${kind.padEnd(22)} ${name.padEnd(56)} ${String(size).padStart(9)}  ${hash}`);
  }
  console.log(`${manifest.assets.length} assets, ${MANIFEST} and ${SUMS} in release-out/assets`);
  for (const { set, reason } of manifest.missing) {
    console.log(`${process.env.GITHUB_ACTIONS ? "::warning::" : ""}MISSING ${set}: ${reason}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
