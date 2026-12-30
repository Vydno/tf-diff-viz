/**
 * Finds what a report would tell about the machine that made it: a directory
 * or the name of an account. The text is searched as a reader would see it,
 * so a path in JSON, in a URL or behind HTML entities is found too.
 */
import { homedir, tmpdir, userInfo } from "node:os";
import { basename } from "node:path";

/** Accounts that come with a system or a runner: they name nobody. */
const SHARED_ACCOUNTS = new Set(["admin", "administrator", "circleci", "debian", "docker", "jenkins", "runner", "ubuntu", "vagrant"]);
/** `node`, `root` or a short nickname is a word that any plan may contain. */
const NAME_LENGTH = 5;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", sol: "/" };

/** Lower case, with JSON, HTML and URL escapes undone. */
function plain(text: string): string {
  return text
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replaceAll("\\/", "/")
    .replace(/&#x([0-9a-f]{1,4});/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d{1,5});/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&(amp|lt|gt|quot|apos|sol);/gi, (_, name) => NAMED[name.toLowerCase()]!)
    // Only the ASCII ones: enough for a slash, a space or an at sign.
    .replace(/%([2-7][0-9a-f])/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .toLowerCase();
}

/** `word` in `text`, and not as a part of a longer one. */
function holds(text: string, word: string, partOfWord: RegExp): boolean {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (!partOfWord.test(text[at - 1] ?? "") && !partOfWord.test(text[at + word.length] ?? "")) return true;
  }
  return false;
}

export interface Local {
  paths: readonly string[];
  names: readonly string[];
}

/** The first of them that `html` shows, or undefined. */
export function findLocal(html: string, { paths, names }: Local): string | undefined {
  const text = plain(html);
  return (
    // A path of one directory, such as `/w` or `/root`, says nothing about
    // the machine and turns up in reports by chance.
    paths.map((path) => path.replace(/\/+$/, "")).find((path) => path.split("/").filter(Boolean).length > 1 && holds(text, path.toLowerCase(), /[a-z0-9_-]/)) ??
    names.find((name) => name.length >= NAME_LENGTH && !SHARED_ACCOUNTS.has(name.toLowerCase()) && holds(text, name.toLowerCase(), /[a-z0-9]/))
  );
}

/** This machine's own, and the directories of this run. */
export function localTraces(...dirs: string[]): Local {
  const names = [basename(homedir())];
  try {
    names.push(userInfo().username);
  } catch {
    // A container may run as a user that has no name.
  }
  return { paths: [...dirs, tmpdir(), homedir()], names };
}
