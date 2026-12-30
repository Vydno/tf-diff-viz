/**
 * Upload the assets of this run to the draft of a tag.
 *
 *   node scripts/release-upload.mjs --tag v1.0.0 --assets release-out/assets
 *
 * A release has over 200 files, and GitHub asks for no more than 80 requests a
 * minute that create something. So they go up in batches with a pause between
 * them, and after a failure only what GitHub does not hold yet is sent again.
 * Needs `gh` with a token that may write. scripts/release-verify.mjs has the
 * last word on what arrived.
 */
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assetsOf, releasesOf, repository } from "./release-github.mjs";
import { localDigests } from "./release-verify.mjs";
import { parseTag } from "./release-version.mjs";

/** Half of what GitHub allows in a minute, which leaves room for retries `gh` makes itself. */
export const BATCH = 40;
const MINUTE = 60_000;
/** After a failure GitHub asks to wait at least a minute, and longer each time. */
export const WAITS = [1, 2, 4, 8].map((minutes) => minutes * MINUTE);

/** The names still to send, in batches: files GitHub lacks, holds broken or holds with other bytes. */
export function pendingBatches(built, uploaded, size = BATCH) {
  const held = new Map(uploaded.filter(({ state }) => state === "uploaded").map(({ name, digest }) => [name, digest]));
  const names = [...built.keys()].filter((name) => held.get(name) !== built.get(name)).sort();
  return Array.from({ length: Math.ceil(names.length / size) }, (_, i) => names.slice(i * size, (i + 1) * size));
}

/**
 * Send until nothing is pending. `held` gives what GitHub holds now, `send`
 * uploads one batch and throws when any of it fails, `sleep` waits.
 */
export async function uploadAll({ built, held, send, sleep, log = () => {} }) {
  for (let failures = 0; ; ) {
    try {
      const batches = pendingBatches(built, held());
      if (batches.length === 0) return;
      for (const [i, batch] of batches.entries()) {
        if (i > 0) await sleep(MINUTE);
        send(batch);
        log(`batch ${i + 1} of ${batches.length}: ${batch.length} files`);
      }
      // Asked once more rather than believed.
      const left = pendingBatches(built, held()).flat();
      if (left.length === 0) return;
      throw new Error(`GitHub does not hold ${left.join(", ")} as sent.`);
    } catch (error) {
      const wait = WAITS[failures++];
      if (wait === undefined || error.fatal) throw error;
      log(`${error.message}\nTrying again in ${wait / MINUTE} min with what is missing.`);
      await sleep(wait);
    }
  }
}

async function main() {
  const { values } = parseArgs({ options: { tag: { type: "string" }, assets: { type: "string" } } });
  const { tag, assets } = values;
  if (!parseTag(tag) || !assets) throw new Error("Usage: GITHUB_REPOSITORY=<owner/name> node scripts/release-upload.mjs --tag <vX.Y.Z> --assets <dir>");
  const repo = repository();
  const built = localDigests(assets);

  await uploadAll({
    built,
    held() {
      const releases = releasesOf(tag);
      if (releases.length !== 1) throw new Error(`There are ${releases.length} releases and drafts for ${tag}, not one.`);
      // Nothing here may ever replace a file somebody could have downloaded.
      if (!releases[0].draft) throw Object.assign(new Error(`${tag} is published. Its assets stay as they are.`), { fatal: true });
      return assetsOf(releases[0].id);
    },
    // --clobber: a broken upload leaves an empty asset that keeps its name taken.
    send: (names) => execFileSync("gh", ["release", "upload", tag, "--repo", repo, "--clobber", ...names.map((name) => join(assets, name))], { stdio: ["ignore", "inherit", "inherit"] }),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    log: (text) => console.log(text),
  });
  console.log(`The draft of ${tag} holds ${built.size} files.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
