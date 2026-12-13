/**
 * Glob matching for `watch` patterns, without a dependency and without
 * regular expressions.
 *
 * Translating a glob to a regex is the usual shortcut, and it is how glob
 * libraries keep ending up in security advisories: a pattern such as
 * `**\/**\/**\/*a*a*a` makes a backtracking engine take exponential time. This
 * matcher walks the pattern directly and is bounded by
 * `pattern length × path length` whatever the input.
 *
 * Supported syntax, matched against repository-relative paths with `/`
 * separators:
 *
 *   *        any run of characters inside one path segment (dotfiles included)
 *   **       any number of path segments, when it is a whole segment
 *   ?        exactly one character inside a segment
 *   [abc]    a character class with ranges; `[!abc]` or `[^abc]` negates it
 *   {a,b}    alternation, nestable
 *   \x       the character x, literally
 *   !pattern a leading `!` inverts the whole pattern
 */

const MAX_PATTERN_LENGTH = 1024;
const MAX_EXPANSIONS = 256;

type Token =
  | { kind: "char"; value: string }
  | { kind: "any" }
  | { kind: "star" }
  | { kind: "class"; negated: boolean; ranges: Array<[string, string]> };

type Segment = { globstar: true } | { globstar: false; tokens: Token[] };

/** Index of the `}` closing the brace at `open`, or -1 when it is unbalanced. */
function closingBrace(pattern: string, open: number): number {
  let depth = 0;
  for (let i = open; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === "\\") i++;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return i;
  }
  return -1;
}

/** Split on the commas that are not inside a nested brace group. */
function splitAlternatives(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === "\\") i++;
    else if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (char === "," && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

/** Expand `{a,b}` groups into plain patterns. A group without a comma is literal. */
function expandBraces(pattern: string): string[] {
  const done: string[] = [];
  const queue: Array<{ text: string; from: number }> = [{ text: pattern, from: 0 }];

  while (queue.length > 0) {
    const { text, from } = queue.pop() as { text: string; from: number };
    let expanded = false;

    for (let i = from; i < text.length; i++) {
      if (text[i] === "\\") {
        i++;
        continue;
      }
      if (text[i] !== "{") continue;
      const close = closingBrace(text, i);
      if (close === -1) continue;
      const alternatives = splitAlternatives(text.slice(i + 1, close));
      if (alternatives.length < 2) continue;

      for (const alternative of alternatives) {
        queue.push({ text: text.slice(0, i) + alternative + text.slice(close + 1), from: i });
      }
      expanded = true;
      break;
    }

    if (!expanded) done.push(text);
    if (done.length + queue.length > MAX_EXPANSIONS) {
      throw new Error(`Glob pattern expands to more than ${MAX_EXPANSIONS} alternatives.`);
    }
  }

  return done;
}

/** Split on the slashes that are not escaped. */
function splitSegments(pattern: string): string[] {
  const segments: string[] = [];
  let start = 0;
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === "\\") i++;
    else if (pattern[i] === "/") {
      segments.push(pattern.slice(start, i));
      start = i + 1;
    }
  }
  segments.push(pattern.slice(start));
  return segments;
}

function parseClass(text: string, open: number): { token: Token; end: number } | undefined {
  let i = open + 1;
  let negated = false;
  if (text[i] === "!" || text[i] === "^") {
    negated = true;
    i++;
  }

  const ranges: Array<[string, string]> = [];
  let first = true;
  for (; i < text.length; i++) {
    let char = text[i] as string;
    // A `]` right after the opening is a literal member of the class.
    if (char === "]" && !first) return { token: { kind: "class", negated, ranges }, end: i };
    first = false;
    if (char === "\\" && i + 1 < text.length) char = text[++i] as string;

    if (text[i + 1] === "-" && i + 2 < text.length && text[i + 2] !== "]") {
      let high = text[i + 2] as string;
      i += 2;
      if (high === "\\" && i + 1 < text.length) high = text[++i] as string;
      ranges.push([char, high]);
    } else {
      ranges.push([char, char]);
    }
  }
  return undefined;
}

function parseSegment(text: string): Segment {
  if (text === "**") return { globstar: true };

  const tokens: Token[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i] as string;

    if (char === "\\" && i + 1 < text.length) {
      tokens.push({ kind: "char", value: text[++i] as string });
    } else if (char === "*") {
      // Consecutive stars inside a segment mean the same as one.
      if (tokens[tokens.length - 1]?.kind !== "star") tokens.push({ kind: "star" });
    } else if (char === "?") {
      tokens.push({ kind: "any" });
    } else if (char === "[") {
      const parsed = parseClass(text, i);
      if (parsed) {
        tokens.push(parsed.token);
        i = parsed.end;
      } else {
        tokens.push({ kind: "char", value: char });
      }
    } else {
      tokens.push({ kind: "char", value: char });
    }
  }
  return { globstar: false, tokens };
}

function matchesToken(token: Token, char: string): boolean {
  switch (token.kind) {
    case "char":
      return token.value === char;
    case "any":
      return true;
    case "class":
      return token.ranges.some(([low, high]) => char >= low && char <= high) !== token.negated;
    case "star":
      return false;
  }
}

/**
 * Wildcard match with a single backtrack point: when a mismatch follows a
 * star, let that star swallow one more character and retry. Only the most
 * recent star ever needs revisiting, which keeps this O(tokens × text).
 */
function matchSegment(tokens: readonly Token[], text: string): boolean {
  let t = 0;
  let s = 0;
  let starToken = -1;
  let starText = 0;

  while (s < text.length) {
    const token = tokens[t];
    if (token?.kind === "star") {
      starToken = t++;
      starText = s;
    } else if (token && matchesToken(token, text[s] as string)) {
      t++;
      s++;
    } else if (starToken !== -1) {
      t = starToken + 1;
      s = ++starText;
    } else {
      return false;
    }
  }

  while (tokens[t]?.kind === "star") t++;
  return t === tokens.length;
}

/** Match whole paths; a globstar segment stands for zero or more directories. */
function matchPath(pattern: readonly Segment[], path: readonly string[]): boolean {
  // reachable[s] — the pattern consumed so far can end exactly before path[s].
  let reachable = new Array<boolean>(path.length + 1).fill(false);
  reachable[0] = true;

  for (const segment of pattern) {
    const next = new Array<boolean>(path.length + 1).fill(false);
    if (segment.globstar) {
      let seen = false;
      for (let s = 0; s <= path.length; s++) {
        seen ||= reachable[s] as boolean;
        next[s] = seen;
      }
    } else {
      for (let s = 0; s < path.length; s++) {
        if (reachable[s] && matchSegment(segment.tokens, path[s] as string)) next[s + 1] = true;
      }
    }
    reachable = next;
  }

  return reachable[path.length] as boolean;
}

export type GlobMatcher = (path: string) => boolean;

export function compileGlob(pattern: string): GlobMatcher {
  if (pattern.length > MAX_PATTERN_LENGTH) {
    throw new Error(`Glob pattern is longer than ${MAX_PATTERN_LENGTH} characters.`);
  }

  let body = pattern;
  let negate = false;
  while (body.startsWith("!")) {
    negate = !negate;
    body = body.slice(1);
  }
  body = body.replace(/^\.\/+/, "");

  const alternatives = expandBraces(body).map((alternative) => {
    const segments: Segment[] = [];
    for (const segment of splitSegments(alternative).map(parseSegment)) {
      // `**/**` is the same as `**`.
      if (segment.globstar && segments[segments.length - 1]?.globstar) continue;
      segments.push(segment);
    }
    return segments;
  });

  return (path) => {
    const parts = path.split("/");
    return alternatives.some((segments) => matchPath(segments, parts)) !== negate;
  };
}
