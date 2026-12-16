/**
 * Facts about an output's value for the Outputs tab: its size written as
 * JSON, its JSON shape, terraform's own type when the plan states one, and
 * which parts are known only after apply.
 *
 * Nothing here guesses. A type is shown in terraform's notation only when the
 * plan carries it (`planned_values` / `prior_state`, terraform 1.2 and later);
 * otherwise the value is described as the JSON it is ("JSON object · 6 keys"),
 * because object and map, or list, set and tuple, look the same in JSON.
 *
 * Every walk here is bounded: by an explicit stack instead of recursion, by a
 * depth limit, or by a budget of characters or nodes.
 */
import { MAX_OUTPUT_NAME, MAX_VALUE_DEPTH, type JsonKind, type JsonValue } from "./types";
import { truncate } from "./util";

/** Deepest a type or a shadow tree is read; the model keeps no deeper value (validate.ts). */
export const MAX_DEPTH = MAX_VALUE_DEPTH;

/**
 * An output's name as a report keeps it: at most `MAX_OUTPUT_NAME`
 * characters, a longer one cut and ending in "…". Never cut inside a
 * surrogate pair.
 */
export function outputName(name: string): string {
  if (name.length <= MAX_OUTPUT_NAME) return name;
  let end = MAX_OUTPUT_NAME - 1;
  const last = name.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) end--;
  return `${name.slice(0, end)}…`;
}

/**
 * Whether objects and arrays nest in `value` deeper than `MAX_VALUE_DEPTH`
 * levels: a container at that depth or below, the value itself at depth 0.
 * Exactly where validate.ts cuts a model's value to `null`. Walked with a
 * stack, so any depth is safe; stops at the first one found.
 */
export function nestsTooDeep(value: unknown): boolean {
  const stack: [unknown, number][] = [[value, 0]];
  while (stack.length > 0) {
    const [v, depth] = stack.pop()!;
    if (v === null || typeof v !== "object") continue;
    if (depth >= MAX_VALUE_DEPTH) return true;
    const children = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>);
    for (const child of children) if (child !== null && typeof child === "object") stack.push([child, depth + 1]);
  }
  return false;
}

/** Nodes of an `after_unknown` tree kept; past this the rest is marked unknown whole. */
export const MAX_SHADOW_NODES = 10_000;

/** A string with nothing JSON escapes and nothing outside ASCII: one byte a character. */
const PLAIN = /^[\x20\x21\x23-\x5b\x5d-\x7e]*$/;

/** UTF-8 bytes of `JSON.stringify(text)`: quotes, escapes and all. */
function stringBytes(text: string): number {
  if (PLAIN.test(text)) return text.length + 2;
  let n = 2;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 0x22 || c === 0x5c) n += 2;
    else if (c < 0x20) n += c === 0x08 || c === 0x09 || c === 0x0a || c === 0x0c || c === 0x0d ? 2 : 6;
    else if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        n += 4;
        i++;
      } else {
        // A lone surrogate, which JSON.stringify writes as `\udXXX`.
        n += 6;
      }
    } else if (c >= 0xdc00 && c <= 0xdfff) n += 6;
    else n += 3;
  }
  return n;
}

/**
 * UTF-8 bytes of the value written as compact JSON, exactly as
 * `JSON.stringify` writes it (so a negative zero counts as `0`, though the Raw
 * view shows `-0`), counted in one pass without writing it.
 */
export function jsonBytes(value: JsonValue): number {
  let total = 0;
  const stack: JsonValue[] = [value];
  while (stack.length > 0) {
    const v = stack.pop()!;
    if (v === null) total += 4;
    else if (typeof v === "string") total += stringBytes(v);
    else if (typeof v === "number") total += String(v).length;
    else if (typeof v === "boolean") total += v ? 4 : 5;
    else if (Array.isArray(v)) {
      total += 2 + Math.max(0, v.length - 1);
      for (let i = v.length - 1; i >= 0; i--) stack.push(v[i]!);
    } else {
      const keys = Object.keys(v);
      // Braces, a comma between entries and a colon in each.
      total += 2 + Math.max(0, keys.length - 1) + keys.length;
      for (const key of keys) {
        total += stringBytes(key);
        stack.push(v[key]!);
      }
    }
  }
  return total;
}

export function jsonKind(value: JsonValue): JsonKind {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  if (typeof value === "boolean") return "bool";
  return typeof value === "number" ? "number" : "string";
}

/** Keys of an object, items of an array; nothing for any other kind. */
export function jsonCount(value: JsonValue): number | undefined {
  if (Array.isArray(value)) return value.length;
  if (value !== null && typeof value === "object") return Object.keys(value).length;
  return undefined;
}

/** A whole number with thousands separators. */
export function grouped(n: number): string {
  const text = String(n);
  return n < 1000 && n > -1000 ? text : text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function plural(n: number, word: string): string {
  return `${grouped(n)} ${word}${n === 1 ? "" : "s"}`;
}

const KIND_WORDS: Record<JsonKind, string> = {
  object: "JSON object",
  array: "JSON array",
  string: "JSON string",
  number: "JSON number",
  bool: "JSON boolean",
  null: "JSON null",
};

/**
 * "JSON object · 6 keys", "JSON array · 1 item", "JSON string": what JSON
 * shows, nothing more, worded so it cannot pass for a terraform type.
 */
export function shapeText(kind: JsonKind, count?: number): string {
  if (kind === "object" && count !== undefined) return `${KIND_WORDS.object} · ${plural(count, "key")}`;
  if (kind === "array" && count !== undefined) return `${KIND_WORDS.array} · ${plural(count, "item")}`;
  return KIND_WORDS[kind];
}

export function shapeOf(value: JsonValue): string {
  return shapeText(jsonKind(value), jsonCount(value));
}

/** An attribute name HCL accepts bare in an object type; any other is quoted. */
const IDENT = /^[A-Za-z_][A-Za-z0-9_-]*$/;

const PRIMITIVES = new Set(["string", "number", "bool", "dynamic"]);

class Cut extends Error {}
class Invalid extends Error {}

/**
 * Terraform's type of a value, from the JSON form the plan writes it in
 * (`"string"`, `["list","string"]`, `["object",{"a":"number"}]`), in the
 * notation a configuration uses: `list(string)`, `object({ a = number })`.
 * `undefined` for anything that is not such a type. At most `max` characters;
 * a longer one is cut and ends in "…". Object attributes keep the order the
 * plan gives them, which terraform writes sorted.
 */
export function typeText(type: unknown, max = 512): string | undefined {
  const out: string[] = [];
  let length = 0;
  const put = (text: string) => {
    out.push(text);
    length += text.length;
    if (length > max) throw new Cut();
  };
  const write = (t: unknown, depth: number): void => {
    if (depth > MAX_DEPTH) throw new Invalid();
    if (typeof t === "string") {
      if (!PRIMITIVES.has(t)) throw new Invalid();
      put(t);
      return;
    }
    if (!Array.isArray(t) || typeof t[0] !== "string") throw new Invalid();
    const [kind, inner] = t as [string, unknown];
    if ((kind === "list" || kind === "set" || kind === "map") && t.length === 2) {
      put(`${kind}(`);
      write(inner, depth + 1);
      put(")");
      return;
    }
    if (kind === "tuple" && t.length === 2 && Array.isArray(inner)) {
      put("tuple([");
      inner.forEach((item, i) => {
        if (i > 0) put(", ");
        write(item, depth + 1);
      });
      put("])");
      return;
    }
    // A third element lists optional attributes, which only a type
    // constraint has; a value's type never does.
    if (kind === "object" && (t.length === 2 || t.length === 3) && inner !== null && typeof inner === "object" && !Array.isArray(inner)) {
      const names = Object.keys(inner);
      if (names.length === 0) {
        put("object({})");
        return;
      }
      put("object({ ");
      names.forEach((name, i) => {
        if (i > 0) put(", ");
        put(`${IDENT.test(name) ? name : JSON.stringify(name)} = `);
        write((inner as Record<string, unknown>)[name], depth + 1);
      });
      put(" })");
      return;
    }
    throw new Invalid();
  };
  try {
    write(type, 1);
  } catch (error) {
    if (error instanceof Cut) return truncate(out.join(""), max);
    if (error instanceof Invalid) return undefined;
    throw error;
  }
  return out.join("");
}

/**
 * A type with what is inside its objects and tuples left out:
 * `map(object({ url = string, port = number }))` reads `map(object)`. Plain
 * text work over the notation `typeText` writes, as a model's type is free
 * text: quoted names are skipped whole, and a type cut short ends in "…".
 */
export function shortType(type: string): string {
  let out = "";
  let i = 0;
  while (i < type.length) {
    const kind = type.startsWith("object(", i) ? "object" : type.startsWith("tuple(", i) ? "tuple" : "";
    if (kind === "") {
      out += type[i];
      i++;
      continue;
    }
    // Skip from the opening parenthesis to the one that closes it.
    out += kind;
    let depth = 0;
    let j = i + kind.length;
    for (; j < type.length; j++) {
      const c = type[j];
      if (c === '"') {
        for (j++; j < type.length && type[j] !== '"'; j++) if (type[j] === "\\") j++;
      } else if (c === "(" || c === "{" || c === "[") depth++;
      else if (c === ")" || c === "}" || c === "]") {
        depth--;
        if (depth === 0) break;
      }
    }
    if (j >= type.length) return `${out}…`;
    i = j + 1;
  }
  return out;
}

/**
 * Which parts of a value are known only after apply: terraform's
 * `after_unknown` tree with only its `true` leaves kept, list positions
 * included, or `undefined` when it marks nothing. Also the way a model's copy
 * is rebuilt: anything but `true`, an array or an object marks nothing.
 * Bounded by depth and by `MAX_SHADOW_NODES`; past either, a subtree that marks
 * anything is marked unknown whole, which hides a value rather than show one
 * as known.
 */
export function pruneUnknown(spec: unknown): JsonValue | undefined {
  let nodes = 0;
  const marks = (s: unknown, depth: number): boolean => {
    // Only used past a bound, so its own walk is bounded the same way.
    if (s === true) return true;
    if (depth > MAX_DEPTH || s === null || typeof s !== "object") return false;
    const children = Array.isArray(s) ? s : Object.values(s as Record<string, unknown>);
    for (const child of children) {
      if (++nodes > MAX_SHADOW_NODES * 2) return true;
      if (marks(child, depth + 1)) return true;
    }
    return false;
  };
  const prune = (s: unknown, depth: number): JsonValue | undefined => {
    if (s === true) return true;
    if (s === null || typeof s !== "object") return undefined;
    if (depth >= MAX_DEPTH || nodes >= MAX_SHADOW_NODES) return marks(s, depth) ? true : undefined;
    nodes++;
    if (Array.isArray(s)) {
      const out: JsonValue[] = [];
      let last = -1;
      for (let i = 0; i < s.length; i++) {
        const child = prune(s[i], depth + 1);
        out.push(child ?? false);
        if (child !== undefined) last = i;
      }
      return last === -1 ? undefined : out.slice(0, last + 1);
    }
    // Built without a prototype, so a key like "__proto__" stays a key.
    const out = Object.create(null) as Record<string, JsonValue>;
    let any = false;
    for (const key of Object.keys(s)) {
      const child = prune((s as Record<string, unknown>)[key], depth + 1);
      if (child === undefined) continue;
      out[key] = child;
      any = true;
    }
    return any ? { ...out } : undefined;
  };
  return prune(spec, 0);
}
