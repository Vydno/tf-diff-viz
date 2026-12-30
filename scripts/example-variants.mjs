/**
 * Write the example workflows as they read once their optional lines are used.
 *
 * Those lines are comments in the examples, so no linter sees them. A marker
 * says how to turn each on, for the reader and for this script alike:
 *
 *   # OPTION <name>: uncomment the next line
 *   # OPTION <name>: uncomment the next 2 lines
 *   # OPTION <name>: uncomment the next line and delete `<key>` above
 *   # FILE <name>.yml: uncomment everything below
 *
 * Markers of one name in a file belong together. Every option gives a file of
 * its own, two or more give one with all of them, and FILE gives the commented
 * workflow below it. Anything a marker does not match is an error, and so is a
 * commented setting without a marker: a check that skips quietly is no check.
 *
 *   node scripts/example-variants.mjs <directory>
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OPTION = /^ *# OPTION ([a-z][a-z0-9-]*): uncomment the next (?:line|([2-9]) lines)(?: and delete `([a-z][a-z0-9-]*)` above)?$/;
const FILE = /^# FILE ([a-z][a-z0-9-]*)\.yml: uncomment everything below$/;
/** A comment that is a setting switched off, such as `# show-sensitive: true`. */
const SETTING = /^ *# [a-z][a-z0-9-]*: (?:true|false|\d+|https?:\S+|\$\{\{.*)$/;

/** Every example workflow, as paths from the repository root. */
export function exampleFiles() {
  return ["examples", "examples/workflows"].flatMap((dir) =>
    readdirSync(join(ROOT, dir))
      .filter((name) => /\.ya?ml$/.test(name))
      .sort()
      .map((name) => `${dir}/${name}`),
  );
}

function uncomment(line, fail) {
  const match = /^( *)# (.*\S.*)$/.exec(line ?? "");
  if (!match) fail("there is no commented line to uncomment");
  return match[1] + match[2];
}

/**
 * The variants of one workflow.
 * @param {string} source
 * @param {string} file only for error messages
 * @returns {{ name: string, source: string }[]}
 */
export function variants(source, file) {
  const lines = source.replace(/\n$/, "").split("\n");
  const failAt = (index) => (why) => {
    throw new Error(`${file}:${index + 1}: ${why}: ${lines[index].trim()}`);
  };

  const options = [];
  const covered = new Set();
  let second;
  for (const [index, line] of lines.entries()) {
    const fail = failAt(index);
    const isFile = FILE.exec(line);
    if (isFile) {
      const body = lines.slice(index + 1);
      const loose = body.findIndex((text) => !/^#(?: |$)/.test(text));
      if (loose !== -1) failAt(index + 1 + loose)("not a comment, below a FILE marker");
      second = { name: isFile[1], source: `${body.map((text) => text.replace(/^# ?/, "")).join("\n")}\n` };
      if (second.source.trim() === "") fail("nothing below the marker");
      break;
    }
    const option = OPTION.exec(line);
    if (!option) {
      if (/# *(?:OPTION|FILE)\b/.test(line)) fail("not a marker this script understands");
      if (SETTING.test(line) && !covered.has(index)) fail("a commented setting without an OPTION marker");
      continue;
    }
    const [, name, count = "1", key] = option;
    const added = [];
    for (let i = index + 1; i <= index + Number(count); i++) {
      added.push([i, uncomment(lines[i], fail)]);
      covered.add(i);
    }
    let removed;
    if (key !== undefined) {
      const indent = /^ */.exec(added[0][1])[0];
      // Up to the start of the same mapping: a key further up is another step's.
      for (let i = index - 1; i >= 0; i--) {
        if (lines[i].startsWith(`${indent}${key}: `)) removed = i;
        if (removed !== undefined || (/\S/.test(lines[i]) && /^ */.exec(lines[i])[0].length < indent.length)) break;
      }
      if (removed === undefined) fail(`there is no \`${key}\` above to delete`);
    }
    options.push({ name, added, removed });
  }

  const apply = (chosen) => {
    const replaced = new Map(chosen.flatMap((option) => option.added));
    const gone = new Set(chosen.map((option) => option.removed));
    return `${lines
      .map((line, index) => replaced.get(index) ?? line)
      .filter((_, index) => !gone.has(index))
      .join("\n")}\n`;
  };
  const names = [...new Set(options.map((option) => option.name))];
  const result = names.map((name) => ({ name, source: apply(options.filter((option) => option.name === name)) }));
  if (names.length > 1) result.push({ name: "all-options", source: apply(options) });
  if (second) result.push(second);
  return result;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) {
    console.error("usage: node scripts/example-variants.mjs <directory>");
    process.exit(2);
  }
  mkdirSync(out, { recursive: true });
  let written = 0;
  for (const file of exampleFiles()) {
    for (const variant of variants(readFileSync(join(ROOT, file), "utf8"), file)) {
      const target = join(out, `${basename(file).replace(/\.ya?ml$/, "")}.${variant.name}.yml`);
      writeFileSync(target, variant.source);
      console.log(target);
      written++;
    }
  }
  if (written === 0) throw new Error("no example has an optional line; are the markers gone?");
}
