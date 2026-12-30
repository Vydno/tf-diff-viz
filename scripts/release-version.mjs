/**
 * What a release decides from its version: whether the commit is ready for the
 * tag, what the notes are, and whether the major tag (`v1`) may move.
 *
 *   node scripts/release-version.mjs check --tag v1.0.0   # every reason not to release HEAD as v1.0.0
 *   node scripts/release-version.mjs notes --tag v1.0.0   # its section of CHANGELOG.md
 *   node scripts/release-version.mjs latest --tag v1.0.0  # whether GitHub should show it as the latest
 *   node scripts/release-version.mjs major --tag v1.0.0   # after publishing: what to do with v1
 *
 * All but `notes` print `key=value` lines for $GITHUB_OUTPUT and say the rest
 * on stderr. `major` also asks GitHub about the release, through `gh`. Nothing
 * here writes to the repository or to GitHub, and nothing is imported from a
 * package, so the job that holds the write token runs it without installing any.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { get, repository } from "./release-github.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Semver, narrowed to what is safe as a tag, a file name and a URL: a leading
// v, no build metadata, and numbers short enough to compare as numbers.
const NUMBER = "(0|[1-9][0-9]{0,8})";
const PRE_PART = "(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)";
const TAG = new RegExp(`^v${NUMBER}\\.${NUMBER}\\.${NUMBER}(?:-(${PRE_PART}(?:\\.${PRE_PART})*))?$`);

/** `v1.2.3` or `v1.2.3-rc.1`; undefined for anything else. */
export function parseTag(tag) {
  const match = typeof tag === "string" && tag.length <= 64 ? TAG.exec(tag) : null;
  if (!match) return undefined;
  const [, major, minor, patch, pre] = match;
  return {
    tag,
    version: tag.slice(1),
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    ...(pre !== undefined ? { pre } : {}),
  };
}

/** GitHub's limit for the text of a release. Not in its documentation; it is what the API's error says. */
const MAX_NOTES = 125_000;

/** The tag that follows a version: `v1` for v1.2.3. */
const majorName = (version) => `v${version.major}`;

/** Order of two full versions. Pre-releases are never compared: they move nothing. */
function compare(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/** `git ls-remote --tags` as tag -> commit. An annotated tag is listed twice; the `^{}` line has its commit. */
export function parseRemoteTags(text) {
  const tags = new Map();
  const peeled = new Map();
  for (const line of text.split("\n")) {
    const match = /^([0-9a-f]{40,64})\trefs\/tags\/(.+?)(\^\{\})?$/.exec(line);
    if (match) (match[3] ? peeled : tags).set(match[2], match[1]);
  }
  return new Map([...tags, ...peeled]);
}

/** `git ls-remote --heads` as a set of branch names. */
export function parseRemoteBranches(text) {
  return new Set([...text.matchAll(/^[0-9a-f]{40,64}\trefs\/heads\/(.+)$/gm)].map((match) => match[1]));
}

const fullVersions = (tags) => [...tags.keys()].map(parseTag).filter((v) => v && v.pre === undefined);

/** Whether GitHub should show this release as the latest: no full version above it, in any major. */
export function isLatest(tag, tags) {
  const version = parseTag(tag);
  return version !== undefined && version.pre === undefined && fullVersions(tags).every((other) => compare(other, version) <= 0);
}

/**
 * What to do with the major tag once `tag` exists. `tags` maps every tag to its
 * commit, `tag` included. The table is in docs/releasing.md.
 */
export function decideMajorTag(tag, tags) {
  const version = parseTag(tag);
  if (!version) return { action: "refuse", reason: `${JSON.stringify(tag)} is not a version tag.` };

  const name = majorName(version);
  const commit = tags.get(tag);
  const current = tags.get(name);
  const is = (action, reason) => ({ action, name, reason });

  if (version.pre !== undefined) return is("keep", `${tag} is a pre-release.`);
  if (version.major === 0) return is("keep", "0.x versions promise nothing, so there is no v0 to follow.");
  if (commit === undefined) return is("refuse", `${tag} does not exist.`);

  const line = fullVersions(tags).filter((other) => other.major === version.major);
  const newest = line.reduce((a, b) => (compare(a, b) >= 0 ? a : b));
  if (compare(newest, version) > 0) return is("keep", `${newest.tag} is newer than ${tag}.`);

  if (current === undefined) return is("create", `${tag} is the newest ${name} version and ${name} does not exist.`);
  if (current === commit) return is("keep", `${name} is already at ${tag}.`);
  const at = line.find((other) => tags.get(other.tag) === current);
  if (!at) return is("refuse", `${name} is at ${current}, which is no ${name}.x.y version. Find out who moved it, and put it right by hand.`);
  return is("move", `${name} goes from ${at.tag} to ${tag}.`);
}

/**
 * Why the major tag must not be pointed at this release, or undefined. Undoing
 * a release marks it as a pre-release or hides it as a draft, and leaves its
 * tag; a job of its run started again would otherwise put `v1` back on it.
 * `release` is the published release of the tag, undefined when there is none:
 * GitHub gives a draft no address by tag.
 */
export function withdrawn(tag, release) {
  if (!release || release.draft) return `${tag} has no published release: it was hidden or deleted.`;
  if (release.prerelease) return `The release ${tag} is marked as a pre-release, which is how a bad one is withdrawn.`;
  return undefined;
}

/**
 * The text under `## <version>` in the changelog, without the heading. A date
 * may follow the version. Undefined when there is no such section.
 */
export function changelogSection(changelog, version) {
  let fence = false;
  let found;
  for (const line of changelog.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fence = !fence;
    const heading = fence ? null : /^## +(\S+)/.exec(line);
    if (heading) {
      if (found?.open) found.open = false;
      if (heading[1] === version) {
        if (found) throw new Error(`CHANGELOG.md has two sections for ${version}.`);
        found = { open: true, lines: [] };
      }
    } else if (found?.open) found.lines.push(line);
  }
  return found?.lines.join("\n").trim();
}

/** The notes of a release. A pre-release without a section of its own takes that of the version it leads to. */
export function releaseNotes(changelog, version) {
  const own = changelogSection(changelog, version);
  const dash = version.indexOf("-");
  return own ?? (dash === -1 ? undefined : changelogSection(changelog, version.slice(0, dash)));
}

/** Every reason not to release, so that a maintainer fixes them in one go. */
export function releaseProblems({ tag, commit, onMain, tags, branches, versions, changelog }) {
  const version = parseTag(tag);
  if (!version) return [`${JSON.stringify(tag)} is not a version tag such as v1.0.0 or v1.0.0-rc.1.`];

  const problems = [];
  for (const [where, found] of Object.entries(versions)) {
    if (found !== version.version) problems.push(`${where} says ${found}, the tag ${version.version}.`);
  }

  try {
    const notes = releaseNotes(changelog, version.version);
    if (notes === undefined) problems.push(`CHANGELOG.md has no "## ${version.version}" section.`);
    else if (notes === "") problems.push(`The CHANGELOG.md section for ${version.version} is empty.`);
    else if (notes.length > MAX_NOTES) problems.push(`The CHANGELOG.md section for ${version.version} has ${notes.length} characters. GitHub takes ${MAX_NOTES} as the text of a release.`);
  } catch (error) {
    problems.push(error.message);
  }

  if (tags.has(tag)) problems.push(`${tag} exists already. A published version is never moved: release the next one.`);
  if (version.pre === undefined && !onMain) problems.push(`${commit} is not on main. Only a pre-release may be cut from a branch.`);

  // `uses: ...@v1` does not say which of the two a runner takes.
  for (const name of [tag, majorName(version)]) {
    if (branches.has(name)) problems.push(`There is a branch called ${name}, like the tag. Rename the branch.`);
  }

  // Better to learn now than after the version is out.
  const major = decideMajorTag(tag, new Map([...tags, [tag, commit]]));
  if (major.action === "refuse") problems.push(major.reason);
  return problems;
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
const read = (file) => readFileSync(join(ROOT, file), "utf8");

/** Asked of the remote: a clone may lack tags, or hold some that were never pushed. */
export const remoteTags = () => parseRemoteTags(git("ls-remote", "--tags", "origin"));

const remoteBranches = () => parseRemoteBranches(git("ls-remote", "--heads", "origin"));

function isOnMain(commit) {
  try {
    git("merge-base", "--is-ancestor", commit, "origin/main");
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    throw error;
  }
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { tag: { type: "string" } } });
  const [command] = positionals;
  const { tag } = values;
  if (positionals.length !== 1 || !["check", "notes", "latest", "major"].includes(command) || tag === undefined) {
    throw new Error("Usage: node scripts/release-version.mjs check|notes|latest|major --tag <vX.Y.Z>");
  }
  const version = parseTag(tag);
  if (!version) throw new Error(`${JSON.stringify(tag)} is not a version tag such as v1.0.0 or v1.0.0-rc.1.`);

  if (command === "notes") {
    const notes = releaseNotes(read("CHANGELOG.md"), version.version);
    if (!notes) throw new Error(`CHANGELOG.md has nothing for ${version.version}.`);
    console.log(notes);
    return;
  }

  const tags = remoteTags();
  if (command === "major") {
    const { action, name, reason } = decideMajorTag(tag, tags);
    if (action === "refuse") throw new Error(reason);
    const why = action === "keep" ? undefined : withdrawn(tag, get(`repos/${repository()}/releases/tags/${tag}`));
    if (why) throw new Error(`${why} ${name} stays where it is.`);
    console.error(`${name}: ${action}. ${reason}`);
    console.log(`action=${action}\nname=${name}`);
    return;
  }

  const commit = git("rev-parse", "HEAD").trim();
  if (command === "latest") {
    console.log(`latest=${isLatest(tag, new Map([...tags, [tag, commit]]))}`);
    return;
  }

  const lock = JSON.parse(read("package-lock.json"));
  const problems = releaseProblems({
    tag,
    commit,
    onMain: isOnMain(commit),
    tags,
    branches: remoteBranches(),
    versions: {
      "package.json": JSON.parse(read("package.json")).version,
      "package-lock.json": lock.version,
      "package-lock.json (root package)": lock.packages[""].version,
      // The committed bundle, so this is what the tag will report.
      "bin/tf-diff-viz.mjs --version": execFileSync(process.execPath, [join(ROOT, "bin", "tf-diff-viz.mjs"), "--version"], { encoding: "utf8" }).trim(),
    },
    changelog: read("CHANGELOG.md"),
  });
  if (problems.length > 0) throw new Error(`${commit} cannot be released as ${tag}:\n${problems.map((p) => `- ${p}`).join("\n")}`);

  console.error(`${commit} can be released as ${tag}.`);
  console.log(`prerelease=${version.pre !== undefined}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
