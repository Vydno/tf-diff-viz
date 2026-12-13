/**
 * A strict parser for the subset of YAML a workspace map needs.
 *
 * Full YAML is a large language with features that have no place in a config
 * read by CI — anchors, merge keys, custom tags, multiple documents. Rather
 * than bundle a general parser, this one accepts block mappings, block
 * sequences, single-line flow collections (`[a, b]`, `{k: v}`), quoted and
 * plain scalars and comments,
 * and **rejects everything else with a line number**. It never guesses.
 *
 * A config that needs more can be written as JSON, which is accepted as is.
 */

export class YamlError extends Error {
  constructor(message: string, line?: number) {
    super(line === undefined ? message : `line ${line}: ${message}`);
    this.name = "YamlError";
  }
}

const MAX_SOURCE_LENGTH = 1_000_000;
const MAX_DEPTH = 32;

interface Line {
  indent: number;
  text: string;
  number: number;
}

/** Drop a trailing `# comment`, leaving `#` inside quoted scalars alone. */
function stripComment(text: string): string {
  let quote: '"' | "'" | undefined;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote === '"') {
      if (char === "\\") i++;
      else if (char === '"') quote = undefined;
    } else if (quote === "'") {
      if (char === "'") {
        if (text[i + 1] === "'") i++;
        else quote = undefined;
      }
    } else if (char === '"' || char === "'") {
      // A quote only opens a scalar at the start of a value; an apostrophe in
      // the middle of a plain scalar is just a character.
      const before = text.slice(0, i);
      const trimmed = before.trimEnd();
      const afterIndicator =
        trimmed === "" ||
        /[[{,]$/.test(trimmed) ||
        (/[:-]$/.test(trimmed) && before !== trimmed);
      if (afterIndicator) quote = char;
    } else if (char === "#" && (i === 0 || /\s/.test(text[i - 1] as string))) {
      return text.slice(0, i);
    }
  }
  return text;
}

function toLines(source: string): Line[] {
  const lines: Line[] = [];
  const raw = source.replace(/^﻿/, "").split(/\r?\n/);

  raw.forEach((original, index) => {
    const number = index + 1;
    const indentMatch = /^[ \t]*/.exec(original) as RegExpExecArray;
    const text = stripComment(original.slice(indentMatch[0].length)).trimEnd();
    if (text === "") return;

    if (indentMatch[0].includes("\t")) {
      throw new YamlError("tabs cannot be used for indentation", number);
    }
    if (text === "---") {
      if (lines.length > 0) throw new YamlError("multiple documents are not supported", number);
      return;
    }
    if (text === "..." || text.startsWith("--- ") || text.startsWith("%")) {
      throw new YamlError("document markers and directives are not supported", number);
    }
    lines.push({ indent: indentMatch[0].length, text, number });
  });

  return lines;
}

function parseDoubleQuoted(text: string, line: number): string {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "string") return value;
  } catch {
    // Reported below.
  }
  throw new YamlError(`unsupported escape or malformed double-quoted string: ${text}`, line);
}

function parseScalar(raw: string, line: number): unknown {
  const text = raw.trim();

  if (text.startsWith('"')) {
    if (!/^"(?:[^"\\]|\\.)*"$/.test(text)) {
      throw new YamlError(`unterminated or trailing content after quoted string: ${text}`, line);
    }
    return parseDoubleQuoted(text, line);
  }
  if (text.startsWith("'")) {
    if (!/^'(?:[^']|'')*'$/.test(text)) {
      throw new YamlError(`unterminated or trailing content after quoted string: ${text}`, line);
    }
    return text.slice(1, -1).replace(/''/g, "'");
  }

  if (text === "" || text === "~" || /^(null|Null|NULL)$/.test(text)) return null;
  if (/^(true|True|TRUE)$/.test(text)) return true;
  if (/^(false|False|FALSE)$/.test(text)) return false;

  const first = text[0] as string;
  if ("&*!|>@`%".includes(first)) {
    const what: Record<string, string> = {
      "&": "anchors",
      "*": "aliases",
      "!": "tags",
      "|": "block scalars",
      ">": "block scalars",
    };
    throw new YamlError(
      `${what[first] ?? `plain values starting with "${first}"`} are not supported; ` +
        `quote the value if it is meant literally: ${text}`,
      line,
    );
  }
  if (first === "{" || first === "[") {
    throw new YamlError(`nested flow collections are not supported: ${text}`, line);
  }
  if (/:(\s|$)/.test(text)) {
    throw new YamlError(`a plain value cannot contain ": "; quote it: ${text}`, line);
  }

  // Numbers with a leading zero stay strings on purpose: an AWS account id
  // such as 012345678901 must not lose its zero on the way to the matrix.
  if (/^[-+]?(0|[1-9][0-9]*)$/.test(text)) {
    const value = Number(text);
    return Number.isSafeInteger(value) ? value : text;
  }
  if (/^[-+]?(0|[1-9][0-9]*)?\.[0-9]+([eE][-+]?[0-9]+)?$/.test(text)) return Number(text);
  if (/^[-+]?(0|[1-9][0-9]*)[eE][-+]?[0-9]+$/.test(text)) return Number(text);

  return text;
}

/** Split `a, "b, c", [d, e]` on the commas outside quotes and nested brackets. */
function splitFlow(body: string, line: number): string[] {
  if (body.trim() === "") return [];

  const items: string[] = [];
  let quote: '"' | "'" | undefined;
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (quote === '"') {
      if (char === "\\") i++;
      else if (char === '"') quote = undefined;
    } else if (quote === "'") {
      if (char === "'") {
        if (body[i + 1] === "'") i++;
        else quote = undefined;
      }
    } else if ((char === '"' || char === "'") && /(^|[[{,:])\s*$/.test(body.slice(start, i))) {
      quote = char;
    } else if (char === "[" || char === "{") {
      depth++;
    } else if (char === "]" || char === "}") {
      depth--;
      if (depth < 0) throw new YamlError("unbalanced brackets in a flow collection", line);
    } else if (char === "," && depth === 0) {
      items.push(body.slice(start, i));
      start = i + 1;
    }
  }
  if (quote || depth !== 0) {
    throw new YamlError("a flow collection must open and close on the same line", line);
  }
  items.push(body.slice(start));

  // A trailing comma is legal in a flow collection.
  if ((items[items.length - 1] as string).trim() === "") items.pop();

  for (const item of items) {
    if (item.trim() === "") throw new YamlError("empty entry in a flow collection", line);
  }
  return items.map((item) => item.trim());
}

function parseFlowSequence(text: string, line: number, depth: number): unknown[] {
  if (!text.endsWith("]")) {
    throw new YamlError("a flow sequence must open and close on the same line", line);
  }
  return splitFlow(text.slice(1, -1), line).map((item) => parseInline(item, line, depth + 1));
}

function parseFlowMapping(text: string, line: number, depth: number): Record<string, unknown> {
  if (!text.endsWith("}")) {
    throw new YamlError("a flow mapping must open and close on the same line", line);
  }
  const result: Record<string, unknown> = {};
  for (const item of splitFlow(text.slice(1, -1), line)) {
    const entry = splitEntry(item, line);
    if (!entry) throw new YamlError(`expected "key: value" inside { }, got: ${item}`, line);
    assertKey(entry.key, result, line);
    result[entry.key] = entry.rest === "" ? null : parseInline(entry.rest, line, depth + 1);
  }
  return result;
}

function parseInline(text: string, line: number, depth = 0): unknown {
  if (depth > MAX_DEPTH) throw new YamlError("the document is nested too deeply", line);
  if (text.startsWith("[")) return parseFlowSequence(text, line, depth);
  if (text.startsWith("{")) return parseFlowMapping(text, line, depth);
  return parseScalar(text, line);
}

/** Keys that are unsupported YAML features, or that would shadow the prototype. */
function assertKey(key: string, target: Record<string, unknown>, line: number): void {
  if (key === "<<") throw new YamlError("merge keys are not supported", line);
  if (key.startsWith("? ") || key === "?") {
    throw new YamlError("complex keys are not supported", line);
  }
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    throw new YamlError(`"${key}" is not allowed as a key`, line);
  }
  if (Object.hasOwn(target, key)) throw new YamlError(`duplicate key "${key}"`, line);
}

/** Split `key: rest` when the text is a mapping entry, else return undefined. */
function splitEntry(text: string, line: number): { key: string; rest: string } | undefined {
  if (text.startsWith('"') || text.startsWith("'")) {
    const quoted =
      text[0] === '"' ? /^"(?:[^"\\]|\\.)*"/.exec(text) : /^'(?:[^']|'')*'/.exec(text);
    if (!quoted) return undefined;
    const after = text.slice(quoted[0].length);
    if (!/^\s*:(\s|$)/.test(after)) return undefined;
    return {
      key: String(parseScalar(quoted[0], line)),
      rest: after.replace(/^\s*:/, "").trim(),
    };
  }
  if (text.startsWith("[") || text.startsWith("{")) return undefined;

  const match = /:(\s|$)/.exec(text);
  if (!match) return undefined;
  const key = text.slice(0, match.index).trim();
  if (key === "") return undefined;
  return { key, rest: text.slice(match.index + 1).trim() };
}

class Parser {
  #pos = 0;
  readonly #lines: Line[];

  constructor(lines: Line[]) {
    this.#lines = lines;
  }

  #peek(): Line | undefined {
    return this.#lines[this.#pos];
  }

  parseDocument(): unknown {
    const first = this.#peek();
    if (!first) return undefined;
    const value = this.#parseBlock(first.indent, 0);
    const leftover = this.#peek();
    if (leftover) throw new YamlError("unexpected indentation", leftover.number);
    return value;
  }

  #parseBlock(indent: number, depth: number): unknown {
    if (depth > MAX_DEPTH) {
      throw new YamlError("the document is nested too deeply", this.#peek()?.number);
    }
    const line = this.#peek() as Line;
    if (line.text === "-" || line.text.startsWith("- ")) return this.#parseSequence(indent, depth);
    if (splitEntry(line.text, line.number)) return this.#parseMapping(indent, depth);

    // A lone scalar is only valid as the entire value at this level.
    this.#pos++;
    return parseInline(line.text, line.number);
  }

  #parseSequence(indent: number, depth: number): unknown[] {
    const items: unknown[] = [];

    for (;;) {
      const line = this.#peek();
      if (!line || line.indent < indent) break;
      if (line.indent > indent) throw new YamlError("unexpected indentation", line.number);
      if (!(line.text === "-" || line.text.startsWith("- "))) break;

      const afterDash = line.text.slice(1);
      const rest = afterDash.trimStart();

      if (rest === "") {
        this.#pos++;
        const next = this.#peek();
        items.push(next && next.indent > indent ? this.#parseBlock(next.indent, depth + 1) : null);
        continue;
      }

      const nested = rest === "-" || rest.startsWith("- ") || splitEntry(rest, line.number);
      if (nested) {
        // `- key: value` opens a block whose indentation is the column of `key`.
        const column = indent + 1 + (afterDash.length - rest.length);
        this.#lines[this.#pos] = { indent: column, text: rest, number: line.number };
        items.push(this.#parseBlock(column, depth + 1));
        continue;
      }

      this.#pos++;
      items.push(parseInline(rest, line.number));
    }

    return items;
  }

  #parseMapping(indent: number, depth: number): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (;;) {
      const line = this.#peek();
      if (!line || line.indent < indent) break;
      if (line.indent > indent) throw new YamlError("unexpected indentation", line.number);

      const entry = splitEntry(line.text, line.number);
      if (!entry) {
        if (line.text === "-" || line.text.startsWith("- ")) break;
        throw new YamlError(`expected "key: value", got: ${line.text}`, line.number);
      }
      const { key, rest } = entry;

      assertKey(key, result, line.number);

      this.#pos++;

      if (rest !== "") {
        result[key] = parseInline(rest, line.number);
        const next = this.#peek();
        if (next && next.indent > indent) {
          throw new YamlError("multi-line plain values are not supported; quote the value", next.number);
        }
        continue;
      }

      const next = this.#peek();
      if (next && next.indent > indent) {
        result[key] = this.#parseBlock(next.indent, depth + 1);
      } else if (next && next.indent === indent && (next.text === "-" || next.text.startsWith("- "))) {
        // A sequence may sit at the same indentation as the key that owns it.
        result[key] = this.#parseSequence(indent, depth + 1);
      } else {
        result[key] = null;
      }
    }

    return result;
  }
}

/** Parse a config document written in the supported YAML subset, or in JSON. */
export function parseYaml(source: string): unknown {
  if (source.length > MAX_SOURCE_LENGTH) {
    throw new YamlError("the document is larger than 1 MB");
  }

  const trimmed = source.replace(/^﻿/, "").trimStart();
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch (error) {
      throw new YamlError(`the document looks like JSON but does not parse: ${(error as Error).message}`);
    }
  }

  return new Parser(toLines(source)).parseDocument();
}
