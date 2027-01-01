import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "../src/discover/yaml";

/** Reads the `action.yml` files and workflows, for the tests that hold the docs and the examples to them. */

const ROOT = join(__dirname, "..");

export type Node = Record<string, unknown>;

/**
 * Read a workflow or action file with the repository's own strict parser, which
 * throws on anything outside its subset. That subset has no block scalars, so
 * each `key: |` or `key: >-` first becomes one quoted line. Line numbers in an
 * error are those of the shortened text.
 */
export function parseSource(source: string): unknown {
  const out: string[] = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    const block = /^( *(?:- )*)([\w-]+): *[|>][+-]?$/.exec(line);
    if (!block) {
      out.push(line);
      continue;
    }
    const indent = (block[1] as string).length;
    const text: string[] = [];
    while (i + 1 < lines.length && (lines[i + 1] === "" || /^ */.exec(lines[i + 1] as string)![0].length > indent)) {
      text.push((lines[++i] as string).trim());
    }
    out.push(`${block[1]}${block[2]}: ${JSON.stringify(text.join("\n"))}`);
  }
  return parseYaml(out.join("\n"));
}

export const readYaml = (source: string): Node => node(parseSource(source), "the file");

export function node(value: unknown, what: string): Node {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${what} is not a mapping`);
  return value as Node;
}

export interface Action {
  inputs: Set<string>;
  required: string[];
  /** The inputs that have a default other than an empty one. */
  defaults: Map<string, string>;
  outputs: Set<string>;
}

export function readAction(path: string): Action {
  const action = readYaml(readFileSync(join(ROOT, path), "utf8"));
  const inputs = node(action["inputs"], `${path}: inputs`);
  return {
    inputs: new Set(Object.keys(inputs)),
    required: Object.keys(inputs).filter((name) => node(inputs[name], name)["required"] === true),
    defaults: new Map(Object.keys(inputs).flatMap((name) => {
      const value = node(inputs[name], name)["default"];
      return value === undefined || value === null || value === "" ? [] : [[name, String(value)] as const];
    })),
    outputs: new Set(Object.keys(node(action["outputs"], `${path}: outputs`))),
  };
}
