/**
 * Writing the tree of core/site.ts to disk. Everything in `site-dir` ends up
 * in the bucket, and a checkout can hold whatever a pull request put there, so
 * the directory has to be the tree and nothing else: no symbolic link on the
 * way to a file this action writes, and nothing beside `runs/` and `index/`.
 *
 * One job may report several workspaces into the same directory, one call
 * each. Two of them with one slug would be one page, so the second is refused;
 * the same workspace reported again in the same run replaces its own page.
 */
import { lstat, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";

import { invertedTime, runIndexPath, siteFiles, type RunRecord, type SiteLocation } from "../core/site";

/** The top of the tree; anything beside these is not ours to publish. */
const TOP = ["runs", "index"];
/** Entries a refusal names before it counts the rest. */
const NAMED = 3;
/** More than any `run.json` this action writes. */
const MAX_RECORD_BYTES = 1024 * 1024;

type Kind = "missing" | "directory" | "file" | "link" | "other";

async function kindOf(path: string): Promise<Kind> {
  try {
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) return "link";
    return stat.isDirectory() ? "directory" : stat.isFile() ? "file" : "other";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "missing";
    throw error;
  }
}

/** `path` is what it should be, or is not there yet. Returns whether it is there. */
async function check(path: string, expected: "directory" | "file"): Promise<boolean> {
  const kind = await kindOf(path);
  if (kind === "missing") return false;
  if (kind === "link") throw new Error(`site-dir: ${path} is a symbolic link, and the action does not write through one. Use a new directory, for example under \${{ runner.temp }}.`);
  if (kind !== expected) throw new Error(`site-dir: ${path} is in the way: it is not a ${expected}.`);
  return true;
}

/** Every directory from `siteDir` down to the one that holds `path`, which is relative to it. */
function directoriesTo(siteDir: string, path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return [siteDir, ...parts.map((_, i) => join(siteDir, ...parts.slice(0, i + 1)))];
}

async function checkDirectories(siteDir: string, path: string): Promise<boolean> {
  for (const directory of directoriesTo(siteDir, path)) if (!(await check(directory, "directory"))) return false;
  return true;
}

async function refuseStrangers(siteDir: string): Promise<void> {
  if (!(await check(siteDir, "directory"))) return;
  const others = (await readdir(siteDir)).filter((name) => !TOP.includes(name)).sort();
  if (others.length === 0) return;
  const named = others.slice(0, NAMED).map((name) => JSON.stringify(name));
  const more = others.length > NAMED ? ` and ${others.length - NAMED} more` : "";
  throw new Error(
    `site-dir: ${siteDir} already holds ${named.join(", ")}${more}, and everything in it would be published. ` +
      "Use a directory that holds nothing but `runs/` and `index/`, for example a new one under ${{ runner.temp }}.",
  );
}

/** What this run already wrote for the slug: whose page it is, and where its index entry is. */
interface Earlier {
  workspace: string;
  index: string;
}

async function earlierReport(siteDir: string, location: SiteLocation): Promise<Earlier | undefined> {
  const page = `${location.prefix}index.html`;
  const directory = join(siteDir, ...location.prefix.split("/"));
  if (!(await checkDirectories(siteDir, page)) || !(await check(join(directory, "index.html"), "file"))) return undefined;
  const file = join(directory, "run.json");
  try {
    if ((await check(file, "file")) && (await lstat(file)).size <= MAX_RECORD_BYTES) {
      const record = JSON.parse(await readFile(file, "utf8")) as Partial<RunRecord> | null;
      if (typeof record?.workspace === "string" && typeof record.createdAt === "string") {
        return { workspace: record.workspace, index: runIndexPath(location, invertedTime(record.createdAt)) };
      }
    }
  } catch {
    // Not a record of ours: refused below, like any page whose workspace is not known.
  }
  throw new Error(`site-dir already holds a page for the slug "${location.slug}" in this run (${directory}), and no record of whose it is. Use a new directory.`);
}

function refuseOther(earlier: Earlier | undefined, workspace: string, location: SiteLocation): void {
  if (earlier === undefined || earlier.workspace === workspace) return;
  throw new Error(
    `site-dir already holds a report for the slug "${location.slug}" in this run: ${JSON.stringify(earlier.workspace)} and ${JSON.stringify(workspace)} would be the same page. ` +
      "Give every workspace its own `label` or `slug`.",
  );
}

/**
 * Everything that can be refused before the plan is read, so a job with a bad
 * directory fails before terraform runs. `writeSite` checks it all again.
 */
export async function checkSiteDir(siteDir: string, outDir: string, location: SiteLocation, workspace: string): Promise<void> {
  const inside = relative(siteDir, outDir);
  if (inside === "" || (inside !== ".." && !inside.startsWith(`..${sep}`) && resolve(siteDir, inside) === outDir)) {
    throw new Error("site-dir must not hold out-dir: everything in site-dir is published, and out-dir has files that do not belong in the tree.");
  }
  await refuseStrangers(siteDir);
  await checkDirectories(siteDir, runIndexPath(location, ""));
  refuseOther(await earlierReport(siteDir, location), workspace, location);
}

/**
 * Write a workspace's page and its record. Returns whether it replaced a page
 * this run had already written for the same workspace; that page's index entry
 * goes with it, so the history still has one entry per run.
 */
export async function writeSite(siteDir: string, location: SiteLocation, record: RunRecord, html: string): Promise<boolean> {
  await refuseStrangers(siteDir);
  const earlier = await earlierReport(siteDir, location);
  refuseOther(earlier, record.workspace, location);

  const files = siteFiles(location, record, html);
  const old = earlier ? [...files.map((file) => file.path), earlier.index] : [];
  for (const path of old) {
    await checkDirectories(siteDir, path);
    await rm(join(siteDir, ...path.split("/")), { force: true });
  }

  await mkdir(dirname(siteDir), { recursive: true });
  for (const file of files) {
    // One directory at a time, each looked at: `recursive` would follow a link.
    for (const directory of directoriesTo(siteDir, file.path)) {
      if (!(await check(directory, "directory"))) await mkdir(directory);
    }
    // `wx` creates the file or fails: it never writes through a link or over a file.
    await writeFile(join(siteDir, ...file.path.split("/")), file.content, { encoding: "utf8", flag: "wx" });
  }
  return earlier !== undefined;
}
