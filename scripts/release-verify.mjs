/**
 * Compare a release on GitHub with the assets this run built.
 *
 *   node scripts/release-verify.mjs --tag v1.0.0 --commit <sha> --assets release-out/assets --notes release-out/notes.md
 *   ... --text-set-next   # other text on a draft is a warning: publishing sets it
 *   ... --published       # and it has to be public already
 *
 * A draft can wait for approval for days, and anyone with write access can
 * change it meanwhile. So the workflow runs this right before publishing, and
 * publishes the release by the id printed here: a tag name does not tell two
 * drafts apart. It runs once more afterwards. Needs `gh` with a token that sees
 * drafts; changes nothing.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assetsOf, releasesOf, repository } from "./release-github.mjs";
import { parseTag, remoteTags } from "./release-version.mjs";

/** Name -> `sha256:<hex>`, as GitHub writes a digest, of every file in the directory. */
export function localDigests(dir) {
  return new Map(readdirSync(dir).map((name) => [name, `sha256:${createHash("sha256").update(readFileSync(join(dir, name))).digest("hex")}`]));
}

/**
 * Every way the release differs from what was built. `releases` are those
 * GitHub has for the tag, `uploaded` the assets of the first, `built` the
 * digests of this run's files and `tags` maps the remote's tags to commits.
 */
export function releaseMismatches({ tag, commit, releases, uploaded, built, tags, published = false }) {
  if (releases.length !== 1) return [`There are ${releases.length} releases and drafts for ${tag}, not one.`];
  const [release] = releases;
  const problems = [];

  if (published && release.draft) problems.push(`${tag} is still a draft.`);
  if (release.draft && release.target_commitish !== commit) problems.push(`The draft is for ${release.target_commitish}, not for ${commit}.`);

  // Publishing a draft whose tag exists takes the tag as it is, target or not.
  const at = tags.get(tag);
  // A tag at the right commit under a draft is the trace of a release that was
  // public and has been hidden. A job run again must not bring it back.
  if (release.draft && at === commit) problems.push(`The tag ${tag} exists while its release is a draft: it was published before and hidden.`);
  else if (at === undefined ? !release.draft : at !== commit) problems.push(`The tag ${tag} is ${at === undefined ? "missing" : `at ${at}`}, not at ${commit}.`);

  if (built.size === 0) problems.push("There is nothing to compare the release with.");
  const names = new Set();
  for (const { name, digest } of uploaded) {
    if (names.has(name)) problems.push(`${name} is there twice.`);
    names.add(name);
    if (!built.has(name)) problems.push(`${name} was not built by this run.`);
    else if (digest !== built.get(name)) problems.push(`${name} has ${digest ?? "no digest"}, this run built ${built.get(name)}.`);
  }
  for (const name of built.keys()) if (!names.has(name)) problems.push(`${name} is missing.`);
  return problems;
}

/** Line ends and the end of the text are not a change: a web form sends CRLF. */
const plain = (text) => (text ?? "").replace(/\r\n?/g, "\n").trimEnd();

/** Every way the title, the notes and the pre-release mark differ from what this run computed. */
export function textMismatches(release, { title, notes, prerelease }) {
  const problems = [];
  if (release.name !== title) problems.push(`The title is ${JSON.stringify(release.name)}, not ${JSON.stringify(title)}.`);
  if (plain(release.body) !== plain(notes)) problems.push("The notes are not those of CHANGELOG.md.");
  if (release.prerelease !== prerelease) problems.push(`The release is ${release.prerelease ? "" : "not "}marked as a pre-release.`);
  return problems;
}

function main() {
  const { values } = parseArgs({
    options: {
      tag: { type: "string" },
      commit: { type: "string" },
      assets: { type: "string" },
      notes: { type: "string" },
      "text-set-next": { type: "boolean", default: false },
      published: { type: "boolean", default: false },
    },
  });
  const { tag, commit, assets, notes, published } = values;
  const version = parseTag(tag);
  if (!version || !/^[0-9a-f]{40}$/.test(commit ?? "") || !assets || !notes) {
    throw new Error("Usage: GITHUB_REPOSITORY=<owner/name> node scripts/release-verify.mjs --tag <vX.Y.Z> --commit <sha> --assets <dir> --notes <file> [--text-set-next | --published]");
  }

  repository(); // says what is missing before gh does
  const releases = releasesOf(tag);
  const uploaded = releases.length === 1 ? assetsOf(releases[0].id) : [];
  const problems = releaseMismatches({ tag, commit, releases, uploaded, built: localDigests(assets), tags: remoteTags(), published });
  if (releases.length === 1) {
    const text = textMismatches(releases[0], { title: tag, notes: readFileSync(notes, "utf8"), prerelease: version.pre !== undefined });
    // On stderr: stdout is $GITHUB_OUTPUT.
    if (values["text-set-next"] && releases[0].draft) for (const p of text) console.error(`::warning::Changed on the draft, and set back when it is published: ${p}`);
    else problems.push(...text);
  }
  if (problems.length > 0) {
    throw new Error(`The release ${tag} is not what this run built. See "If the release was tampered with" in docs/releasing.md.\n${problems.map((p) => `- ${p}`).join("\n")}`);
  }

  console.error(`${tag} holds the ${uploaded.length} assets of this run, for ${commit}.`);
  console.log(`id=${releases[0].id}\ndraft=${releases[0].draft}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
