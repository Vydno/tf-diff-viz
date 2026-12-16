/**
 * Pretty print a JSON document with the keys of every object sorted, so two
 * versions of a policy that differ only in key order or whitespace line up.
 *
 * It works on the text, not on a parsed value: every number, string and key
 * is copied out exactly as written, so `12345678901234567890`, `1.0`, `1e400`
 * and `"é"` read the same after formatting, and a key that appears twice
 * is shown twice. Only whitespace and the order of keys change, and the page
 * says so wherever it shows the result.
 *
 * Something is JSON here when `JSON.parse` accepts it and gives an object or
 * an array, nested no deeper than `JSON_MAX_DEPTH`. Anything else, a bare
 * string or number included, is not formatted.
 */

export const JSON_MAX_DEPTH = 64;

type Node =
  | { t: "scalar"; raw: string }
  | { t: "array"; items: Node[] }
  | { t: "object"; entries: { key: string; raw: string; value: Node }[] };

class TooDeep extends Error {}

const WS = new Set([" ", "\t", "\n", "\r"]);

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * A recursive descent over text that `JSON.parse` has already accepted, so it
 * only has to find where each token ends, never to report an error.
 */
function parse(text: string): Node {
  let i = 0;
  const skip = () => {
    while (i < text.length && WS.has(text[i]!)) i++;
  };
  const stringEnd = (from: number): number => {
    let j = from + 1;
    while (j < text.length) {
      const c = text[j];
      if (c === "\\") j += 2;
      else if (c === '"') return j + 1;
      else j++;
    }
    return j;
  };
  const value = (depth: number): Node => {
    if (depth > JSON_MAX_DEPTH) throw new TooDeep();
    skip();
    const c = text[i];
    if (c === "{") {
      i++;
      const entries: { key: string; raw: string; value: Node }[] = [];
      skip();
      if (text[i] === "}") {
        i++;
        return { t: "object", entries };
      }
      for (;;) {
        skip();
        const end = stringEnd(i);
        const raw = text.slice(i, end);
        i = end;
        skip();
        i++; // ":"
        const item = value(depth + 1);
        // Keys sort by what they say, so "a" sorts as "a".
        const key = raw.includes("\\") ? (JSON.parse(raw) as string) : raw.slice(1, -1);
        entries.push({ key, raw, value: item });
        skip();
        if (text[i] === ",") {
          i++;
          continue;
        }
        i++; // "}"
        return { t: "object", entries };
      }
    }
    if (c === "[") {
      i++;
      const items: Node[] = [];
      skip();
      if (text[i] === "]") {
        i++;
        return { t: "array", items };
      }
      for (;;) {
        items.push(value(depth + 1));
        skip();
        if (text[i] === ",") {
          i++;
          continue;
        }
        i++; // "]"
        return { t: "array", items };
      }
    }
    if (c === '"') {
      const end = stringEnd(i);
      const raw = text.slice(i, end);
      i = end;
      return { t: "scalar", raw };
    }
    const start = i;
    while (i < text.length && !WS.has(text[i]!) && text[i] !== "," && text[i] !== "]" && text[i] !== "}") i++;
    return { t: "scalar", raw: text.slice(start, i) };
  };
  return value(1);
}

function print(node: Node, indent: string, prefix: string, suffix: string, out: string[]): void {
  if (node.t === "scalar") {
    out.push(`${indent}${prefix}${node.raw}${suffix}`);
    return;
  }
  const inner = `${indent}  `;
  if (node.t === "array") {
    if (node.items.length === 0) {
      out.push(`${indent}${prefix}[]${suffix}`);
      return;
    }
    out.push(`${indent}${prefix}[`);
    node.items.forEach((item, i) => print(item, inner, "", i < node.items.length - 1 ? "," : "", out));
    out.push(`${indent}]${suffix}`);
    return;
  }
  if (node.entries.length === 0) {
    out.push(`${indent}${prefix}{}${suffix}`);
    return;
  }
  // Stable, so a key written twice keeps its two values in their order.
  const sorted = [...node.entries].sort((a, b) => compare(a.key, b.key));
  out.push(`${indent}${prefix}{`);
  sorted.forEach((entry, i) => print(entry.value, inner, `${entry.raw}: `, i < sorted.length - 1 ? "," : "", out));
  out.push(`${indent}}${suffix}`);
}

/**
 * A number as JSON: what JavaScript writes for the double `JSON.parse` gave,
 * which reads back as the same double. A negative zero stays `-0`, where
 * `JSON.stringify` would drop its sign; a number JSON cannot hold is `null`.
 */
export function numberJson(n: number): string {
  if (!Number.isFinite(n)) return "null";
  return Object.is(n, -0) ? "-0" : String(n);
}

/** How many lines, and characters on them, `formatValueLines` may write. */
export interface FormatLimits {
  lines: number;
  chars: number;
}

class TooLong extends Error {}

/**
 * The lines of a value that is already parsed, such as an output's, laid out
 * as `formatJsonLines` lays out a document: two spaces a level, the keys of
 * every object sorted. The plan's own text is gone by then, so strings and
 * keys are written as `JSON.stringify` writes them and numbers as
 * `numberJson` does: nothing is lost beyond what `JSON.parse` already lost.
 * `undefined` when the value is nested deeper than `JSON_MAX_DEPTH` or would
 * take more than `limits`.
 */
export function formatValueLines(value: unknown, limits: FormatLimits): string[] | undefined {
  const out: string[] = [];
  let chars = 0;
  const push = (line: string) => {
    out.push(line);
    chars += line.length;
    if (out.length > limits.lines || chars > limits.chars) throw new TooLong();
  };
  const scalar = (v: unknown): string => (typeof v === "number" ? numberJson(v) : v === null || v === undefined ? "null" : JSON.stringify(v));
  const write = (v: unknown, indent: string, prefix: string, suffix: string, depth: number): void => {
    if (v === null || typeof v !== "object") {
      push(`${indent}${prefix}${scalar(v)}${suffix}`);
      return;
    }
    // Containers only: validate.ts keeps 64 levels of them, and a value at the
    // bottom one still has its scalars.
    if (depth > JSON_MAX_DEPTH) throw new TooDeep();
    const inner = `${indent}  `;
    if (Array.isArray(v)) {
      if (v.length === 0) {
        push(`${indent}${prefix}[]${suffix}`);
        return;
      }
      push(`${indent}${prefix}[`);
      for (let i = 0; i < v.length; i++) write(v[i], inner, "", i < v.length - 1 ? "," : "", depth + 1);
      push(`${indent}]${suffix}`);
      return;
    }
    const keys = Object.keys(v).sort(compare);
    if (keys.length === 0) {
      push(`${indent}${prefix}{}${suffix}`);
      return;
    }
    push(`${indent}${prefix}{`);
    const record = v as Record<string, unknown>;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!;
      write(record[key], inner, `${JSON.stringify(key)}: `, i < keys.length - 1 ? "," : "", depth + 1);
    }
    push(`${indent}}${suffix}`);
  };
  try {
    write(value, "", "", "", 1);
  } catch (error) {
    if (error instanceof TooDeep || error instanceof TooLong || error instanceof RangeError) return undefined;
    throw error;
  }
  return out;
}

/**
 * The lines of `text` formatted with sorted keys, or `undefined` when it is
 * not a JSON object or array (or is nested too deeply to format).
 */
export function formatJsonLines(text: string): string[] | undefined {
  let at = 0;
  while (at < text.length && WS.has(text[at]!)) at++;
  if (text[at] !== "{" && text[at] !== "[") return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== "object" || parsed === null) return undefined;
  let tree: Node;
  try {
    tree = parse(text);
  } catch (error) {
    if (error instanceof TooDeep || error instanceof RangeError) return undefined;
    throw error;
  }
  const out: string[] = [];
  print(tree, "", "", "", out);
  return out;
}
