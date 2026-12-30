/**
 * Writing the tree of core/site.ts to disk. Everything in `site-dir` ends up
 * in the bucket, and a checkout can hold whatever a pull request put there, so
 * the directory has to be this run's tree and nothing else: all of it is
 * walked, no link is followed, and every page has to come with the record the
 * action writes beside it.
 *
 * One job may report several workspaces into the same directory, one call
 * each. Two of them with one slug would be one page, so the second is refused;
 * the same workspace reported again in the same run replaces its own page.
 */
import { constants } from "node:fs";
import { lstat, mkdir, open, opendir, readlink, realpath, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, parse, relative, sep } from "node:path";

import {
  invertedTime,
  layoutKind,
  readRunRecord,
  recordJson,
  runIndexPath,
  siblingLocation,
  siteFiles,
  workspaceLabel,
  type RunRecord,
  type SiteLocation,
} from "../core/site";

/** Entries a refusal names before it counts the rest. */
const NAMED = 3;
/** More than any `run.json` this action writes. */
const MAX_RECORD_BYTES = 1024 * 1024;
/**
 * Files and directories looked at before giving up. A workspace adds five, so
 * this is about 2,000 workspaces in one job; a planted tree of a million must
 * not hold the job up.
 */
const MAX_ENTRIES = 10_000;
/** Links followed in one path before it counts as a loop, as in Linux. */
const MAX_LINKS = 40;
/** Windows has no such flag, and no need of one: a link there takes a privilege. */
const NO_FOLLOW = constants.O_NOFOLLOW ?? 0;

const ELSEWHERE = "Use a new directory, for example under ${{ runner.temp }}.";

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

function wrongKind(path: string, kind: Kind, expected: "directory" | "file"): string {
  return kind === "link"
    ? `site-dir: ${path} is a symbolic link, and the action does not write through one. ${ELSEWHERE}`
    : `site-dir: ${path} is in the way: it is not a ${expected}.`;
}

/** `path` is a directory, or is not there yet. Returns whether it is there. */
async function checkDirectory(path: string): Promise<boolean> {
  const kind = await kindOf(path);
  if (kind !== "missing" && kind !== "directory") throw new Error(wrongKind(path, kind, "directory"));
  return kind === "directory";
}

function contains(parent: string, path: string): boolean {
  const inside = relative(parent, path);
  return inside !== ".." && !inside.startsWith(`..${sep}`) && !isAbsolute(inside);
}

const components = (path: string): string[] => path.split(sep === "\\" ? /[\\/]/ : "/").filter((name) => name !== "" && name !== ".");

/**
 * Where an absolute path really leads, links resolved, whether or not its end
 * exists yet. `realpath` alone fails on a missing end, and taking its nearest
 * existing parent instead would miss a link to something not there yet.
 *
 * With `workspace`, a link that lies in it is refused: the pull request may
 * have committed it. Links elsewhere are the system's (`/tmp` and `/var` on
 * macOS, a runner's work directory) and are followed.
 */
async function realPath(path: string, workspace?: string): Promise<string> {
  let current = parse(path).root;
  let links = 0;
  const rest = components(path.slice(current.length));
  while (rest.length > 0) {
    const name = rest.shift()!;
    if (name === "..") {
      current = dirname(current);
      continue;
    }
    const next = join(current, name);
    const kind = await kindOf(next);
    if (kind === "missing") return join(await realpath(current), name, ...rest);
    if (kind === "link") {
      if (workspace !== undefined && contains(workspace, await realpath(current))) throw new Error(wrongKind(next, kind, "directory"));
      if (++links > MAX_LINKS) throw new Error(`site-dir: ${path} goes through too many symbolic links.`);
      const target = await readlink(next);
      const { root } = parse(target);
      if (root !== "") current = root;
      rest.unshift(...components(target.slice(root.length)));
      continue;
    }
    if (kind !== "directory" && rest.length > 0) throw new Error(`site-dir: ${next} is in the way: it is not a directory.`);
    current = next;
  }
  // Once more for the spelling, on a file system that ignores case.
  return realpath(current);
}

/** The real path of `site-dir`, which may not itself be a link, wherever it is. */
async function realSiteDir(siteDir: string): Promise<string> {
  await realPath(dirname(siteDir), await realPath(process.env["GITHUB_WORKSPACE"] || process.cwd()));
  await checkDirectory(siteDir);
  return realPath(siteDir);
}

function refuseStrangers(siteDir: string, location: SiteLocation, strangers: string[]): void {
  if (strangers.length === 0) return;
  strangers.sort();
  // Quoted as JSON, so that a planted name cannot break the line.
  const named = strangers.slice(0, NAMED).map((path) => JSON.stringify(path));
  const more = strangers.length > NAMED ? ` and ${strangers.length - NAMED} more` : "";
  throw new Error(
    `site-dir: ${siteDir} already holds ${named.join(", ")}${more}, and everything in it would be published. ` +
      `This run writes only ${siblingLocation(location, "<slug>").prefix}{index.html,run.json} and index/workspaces/<slug>/<inv>-${location.run}.json. ${ELSEWHERE}`,
  );
}

/** Every file in `site-dir`, relative to it. Refuses whatever this run cannot have written, by its path. */
async function walk(siteDir: string, location: SiteLocation): Promise<Set<string>> {
  const files = new Set<string>();
  const strangers: string[] = [];
  const directories = [""];
  let seen = 0;
  for (let directory = directories.pop(); directory !== undefined; directory = directories.pop()) {
    // Read entry by entry, so one huge directory is not listed whole first.
    for await (const { name } of await opendir(join(siteDir, directory))) {
      if (++seen > MAX_ENTRIES) {
        throw new Error(`site-dir: ${siteDir} holds more than ${MAX_ENTRIES} files and directories, more than this action looks through. ${ELSEWHERE}`);
      }
      const path = directory === "" ? name : `${directory}/${name}`;
      const kind = await kindOf(join(siteDir, path));
      const expected = layoutKind(location, path);
      if (kind === "link") throw new Error(wrongKind(`${JSON.stringify(path)} in ${siteDir}`, kind, "file"));
      if (kind === "other") throw new Error(`site-dir: ${JSON.stringify(path)} in ${siteDir} is neither a file nor a directory. ${ELSEWHERE}`);
      // Listed and yet missing: a name that is not UTF-8, which cannot be looked up.
      if (expected === undefined || kind === "missing") strangers.push(path);
      else if (kind !== expected) throw new Error(wrongKind(`${JSON.stringify(path)} in ${siteDir}`, kind, expected));
      else if (kind === "directory") directories.push(path);
      else files.add(path);
    }
  }
  refuseStrangers(siteDir, location, strangers);
  return files;
}

/** A small file's text, or undefined when it is not one. */
async function readSmall(path: string): Promise<string | undefined> {
  const file = await open(path, constants.O_RDONLY | NO_FOLLOW);
  try {
    const stat = await file.stat();
    return stat.isFile() && stat.size <= MAX_RECORD_BYTES ? await file.readFile("utf8") : undefined;
  } finally {
    await file.close();
  }
}

/**
 * What earlier calls of this run wrote, by slug. A page has to have the record
 * the action writes beside it, and that record its index entry; anything less,
 * and any entry over, was not written by a call that finished.
 */
async function earlierReports(siteDir: string, location: SiteLocation): Promise<Map<string, RunRecord>> {
  const reports = new Map<string, RunRecord>();
  if (!(await checkDirectory(siteDir))) return reports;
  const files = await walk(siteDir, location);
  const slugs = new Set([...files].filter((path) => path.startsWith("runs/")).map((path) => path.split("/")[4]!));
  for (const slug of slugs) {
    const at = siblingLocation(location, slug);
    const [page, json] = [`${at.prefix}index.html`, `${at.prefix}run.json`];
    const text = files.has(page) && files.has(json) ? await readSmall(join(siteDir, json)) : undefined;
    const record = text === undefined ? undefined : readRunRecord(at, text);
    if (!record) {
      throw new Error(
        `site-dir already holds a page for the slug "${slug}" in this run (${at.prefix} in ${siteDir}), and no record of whose it is: it needs both index.html and the run.json this action writes. Another version of the action may have written it: use one version in the whole job. ${ELSEWHERE}`,
      );
    }
    const index = runIndexPath(at, invertedTime(record.createdAt));
    if (!files.has(index) || (await readSmall(join(siteDir, index))) !== recordJson(record)) {
      throw new Error(`site-dir: ${json} in ${siteDir} has no index entry with the same content (${index}). ${ELSEWHERE}`);
    }
    for (const path of [page, json, index]) files.delete(path);
    reports.set(slug, record);
  }
  refuseStrangers(siteDir, location, [...files]);
  return reports;
}

/** `workspace` is the label as `run.json` holds it, cut when it is long. */
function refuseOther(earlier: RunRecord | undefined, workspace: string, location: SiteLocation): void {
  if (earlier === undefined || earlier.workspace === workspace) return;
  throw new Error(
    `site-dir already holds a report for the slug "${location.slug}" in this run: ${JSON.stringify(earlier.workspace)} and ${JSON.stringify(workspace)} would be the same page. ` +
      "Give every workspace its own `label` or `slug`.",
  );
}

/**
 * Everything that can be refused before the plan is read, so a job with a bad
 * directory fails before terraform runs. Returns the real paths of `outFiles`,
 * the files the action writes in `outDir`, none of which is in `site-dir`.
 *
 * `site-dir` inside `out-dir` is allowed: nothing of `out-dir` is published by
 * it, and the page it adds to `out-dir` is the one that is there already.
 */
export async function checkSiteDir(siteDir: string, outDir: string, outFiles: string[], location: SiteLocation, workspace: string): Promise<string[]> {
  const site = await realSiteDir(siteDir);
  const real: string[] = [];
  for (const path of [outDir, ...outFiles]) {
    const to = await realPath(path);
    if (contains(site, to)) {
      throw new Error(
        `site-dir must not hold out-dir: everything in site-dir is published, and out-dir has files that do not belong in the tree. ${path} leads to ${to}, which is in ${site}.`,
      );
    }
    real.push(to);
  }
  refuseOther((await earlierReports(site, location)).get(location.slug), workspaceLabel(workspace), location);
  return real.slice(1);
}

/** Write a file at a path `checkSiteDir` gave, unless a link has taken its place since. */
export async function writeReal(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, { encoding: "utf8", flag: constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | NO_FOLLOW });
}

/** Every directory from `siteDir` down to the one that holds `path`, which is relative to it. */
function directoriesTo(siteDir: string, path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return [siteDir, ...parts.map((_, i) => join(siteDir, ...parts.slice(0, i + 1)))];
}

/**
 * Write a workspace's page and its record. Returns whether it replaced a page
 * this run had already written for the same workspace; that page's index entry
 * goes with it, so the history still has one entry per run.
 */
export async function writeSite(siteDir: string, location: SiteLocation, record: RunRecord, html: string): Promise<boolean> {
  // All of it again: the plan was read since `checkSiteDir`.
  const site = await realSiteDir(siteDir);
  const earlier = (await earlierReports(site, location)).get(location.slug);
  refuseOther(earlier, record.workspace, location);

  for (const { path } of earlier ? siteFiles(location, earlier, "") : []) {
    for (const directory of directoriesTo(site, path)) await checkDirectory(directory);
    await rm(join(site, path), { force: true });
  }

  await mkdir(dirname(site), { recursive: true });
  for (const file of siteFiles(location, record, html)) {
    // One directory at a time, each looked at: `recursive` would follow a link.
    for (const directory of directoriesTo(site, file.path)) {
      if (!(await checkDirectory(directory))) await mkdir(directory);
    }
    // `wx` creates the file or fails: it never writes through a link or over a file.
    await writeFile(join(site, file.path), file.content, { encoding: "utf8", flag: "wx" });
  }
  return earlier !== undefined;
}
