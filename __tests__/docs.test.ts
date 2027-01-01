import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { node, parseSource, readAction, type Action } from "./action-files";

/** The docs against the three `action.yml` files, and every link between files of the repository. */

const ROOT = join(__dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const PAGES = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((path) => path !== "" && existsSync(join(ROOT, path)));

/**
 * Each action by the name `uses:` takes, with its heading in docs/configuration.md.
 * `computed` is what the docs say for an input whose default the code works out,
 * so that `action.yml` gives none.
 */
const ACTIONS = [
  {
    uses: "Vydno/tf-diff-viz",
    heading: "## `tf-diff-viz` (report)",
    file: "action.yml",
    computed: {
      label: "`workspace`, then `working-directory`",
      slug: "derived from `label`",
      "check-name": "`terraform plan (<label>)`",
      "pr-number": "from the event",
      "head-sha": "pull request head",
    },
  },
  {
    uses: "Vydno/tf-diff-viz/aggregate",
    heading: "## `tf-diff-viz/aggregate`",
    file: "aggregate/action.yml",
    computed: { "pr-number": "from the event", "head-sha": "from the event" },
  },
  {
    uses: "Vydno/tf-diff-viz/discover",
    heading: "## `tf-diff-viz/discover`",
    file: "discover/action.yml",
    computed: { "base-ref": "pull request base", "head-ref": "head" },
  },
].map((action) => ({ ...action, computed: new Map<string, string>(Object.entries(action.computed)), ...readAction(action.file) }));

/** The text from a heading to the next one of its level or above. */
function section(text: string, heading: string): string {
  const lines = text.split("\n");
  const start = lines.indexOf(heading);
  if (start < 0) throw new Error(`there is no heading "${heading}"`);
  const level = /^#+/.exec(heading)![0].length;
  const length = lines.slice(start + 1).findIndex((line) => new RegExp(`^#{1,${level}} `).test(line));
  return lines.slice(start + 1, length < 0 ? undefined : start + 1 + length).join("\n");
}

/** The rows of a table, without its two header lines, split into cells. */
function rows(text: string): string[][] {
  const table = text.split("\n").filter((line) => line.startsWith("|")).slice(2);
  return table.map((line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim()));
}

const code = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);

/** Where the tables of one action differ from its `action.yml`. */
function differences(page: string, heading: string, action: Action, computed: Map<string, string>): string[] {
  const text = section(page, heading);
  const inputs = new Map<string, string>();
  for (const [names = "", defaults = ""] of rows(section(text, "### Inputs"))) {
    // A row can hold two inputs, `a` / `b`, and then both defaults in that order.
    const both = defaults.split(" / ");
    code(names).forEach((name, i) => inputs.set(name, both[i] ?? defaults));
  }
  const outputs = new Set(rows(section(text, "### Outputs")).flatMap(([names = ""]) => code(names)));
  const compare = (kind: string, real: Iterable<string>, documented: Iterable<string>) => {
    const [a, b] = [new Set(real), new Set(documented)];
    return [
      ...[...a].filter((name) => !b.has(name)).map((name) => `${kind} ${name} is not documented`),
      ...[...b].filter((name) => !a.has(name)).map((name) => `${kind} ${name} does not exist`),
    ];
  };
  /** What the Default cell has to say. */
  const expected = (name: string) => {
    if (action.required.includes(name)) return "*required*";
    const value = action.defaults.get(name);
    return value === undefined ? computed.get(name) ?? "" : `\`${value.replace(/^\$\{\{ (.*) \}\}$/, "$1")}\``;
  };
  return [
    ...compare("input", action.inputs, inputs.keys()),
    ...compare("output", action.outputs, outputs),
    ...[...inputs]
      .filter(([name, cell]) => action.inputs.has(name) && cell !== expected(name))
      .map(([name, cell]) => `input ${name} has the default "${cell}" in the docs, not "${expected(name)}"`),
  ];
}

/** How many non-empty defaults and required inputs the text of an `action.yml` has, without parsing it. */
const stated = (source: string) => ({
  defaults: source.match(/^ {4}default:(?! *(?:""|'')? *(?: #.*)?$)/gm)?.length ?? 0,
  required: source.match(/^ {4}required: +true *(?: #.*)?$/gm)?.length ?? 0,
});

describe("docs/configuration.md", () => {
  const page = read("docs/configuration.md");

  it.each(ACTIONS)("has every input and output of $file, and no other", ({ heading, file, computed, ...action }) => {
    expect(action.inputs.size).toBeGreaterThan(0);
    expect(action.outputs.size).toBeGreaterThan(0);
    // Counted in the text as well, so that a reader that finds nothing cannot pass.
    expect({ defaults: action.defaults.size, required: action.required.length }).toEqual(stated(read(file)));
    expect(differences(page, heading, action, computed)).toEqual([]);
  });

  it("counts defaults and required inputs however they are written", () => {
    const input = (...lines: string[]) => ["  a:", ...lines.map((line) => `    ${line}`), ""].join("\n");
    for (const empty of ['""', "''", '"" # note', "'' # note"]) expect(stated(input(`default: ${empty}`)).defaults, empty).toBe(0);
    for (const given of ['"x"', "'x'", "x # note", ">-", '"#"']) expect(stated(input(`default: ${given}`)).defaults, given).toBe(1);
    for (const yes of ["true", "true # note"]) expect(stated(input(`required: ${yes}`)).required, yes).toBe(1);
    expect(stated(input("required: false # not true")).required).toBe(0);
  });

  it("would fail for one that is missing, unknown or given another default", () => {
    const text = [
      ...["## X", "### Inputs", "| Input | Default | |", "| - | - | - |", "| `plan` | | |", "| `a` / `b` | `1` / `2` | |", "| `old` | | |",
        "| `invented` | `5` | |", "| `optional` | *required* | |", "| `dropped` | | |", "| `worked-out` | from `a` | |"],
      ...["### Outputs", "| Output | |", "| - | - |", "| `gone` | |", "## Y", "| `new` | | |"],
    ].join("\n");
    const action: Action = {
      required: ["plan"],
      inputs: new Set(["plan", "a", "b", "new", "invented", "optional", "dropped", "worked-out"]),
      outputs: new Set(["out"]),
      defaults: new Map([["a", "1"], ["b", "3"], ["dropped", "x"]]),
    };
    expect(differences(text, "## X", action, new Map([["worked-out", "from `a`"]]))).toEqual([
      "input new is not documented",
      "input old does not exist",
      "output out is not documented",
      "output gone does not exist",
      'input plan has the default "" in the docs, not "*required*"',
      'input b has the default "`2`" in the docs, not "`3`"',
      'input invented has the default "`5`" in the docs, not ""',
      'input optional has the default "*required*" in the docs, not ""',
      'input dropped has the default "" in the docs, not "`x`"',
    ]);
  });
});

interface Use {
  uses: string;
  kind: "input" | "output" | "missing";
  name: string;
}

/** Every mapping with a `uses:` in a parsed value, at any depth. */
function steps(value: unknown): Record<string, unknown>[] {
  if (typeof value !== "object" || value === null) return [];
  const inner = Object.values(value).flatMap(steps);
  return "uses" in value ? [value as Record<string, unknown>, ...inner] : inner;
}

/**
 * What a page's YAML gives the three actions, what it reads from them, and which
 * required inputs it leaves out. Read with the strict parser, so a snippet in a
 * form that it does not know fails rather than being passed over.
 */
function usage(text: string): Use[] {
  return [...text.matchAll(/^( *)```ya?ml[^\n]*\n(.*?)^ *```$/gms)].flatMap(([, indent = "", block = ""]) => {
    if (!block.includes("Vydno/tf-diff-viz")) return [];
    const all = steps(parseSource(block.replace(new RegExp(`^${indent}`, "gm"), "")));
    // Lines that only show how to write the version are not a step to copy.
    const onlyVersions = all.every((step) => Object.keys(step).length === 1);
    return all.flatMap((step): Use[] => {
      const uses = /^(Vydno\/tf-diff-viz[\w/-]*)@/.exec(String(step["uses"]))?.[1];
      if (!uses) return [];
      const action = ACTIONS.find((known) => known.uses === uses);
      if (!action) return [{ uses, kind: "missing", name: "action.yml" }];
      const given = step["with"] === undefined ? [] : Object.keys(node(step["with"], `${uses}: with`));
      const read = step["id"] === undefined ? [] : [...block.matchAll(new RegExp(`\\bsteps\\.${step["id"]}\\.outputs\\.([\\w-]+)`, "g"))];
      return [
        ...given.map((name) => ({ uses, kind: "input" as const, name })),
        ...read.map((match) => ({ uses, kind: "output" as const, name: match[1]! })),
        ...(onlyVersions ? [] : action.required.filter((name) => !given.includes(name)).map((name) => ({ uses, kind: "missing" as const, name }))),
      ];
    });
  });
}

/** The uses that are wrong: an unknown input or output, or a missing action or required input. */
const wrong = <T extends Use>(used: T[]): T[] =>
  used.filter(({ uses, kind, name }) => kind === "missing" || !ACTIONS.find((action) => action.uses === uses)?.[`${kind}s`].has(name));

describe("YAML in the docs", () => {
  it("uses inputs and outputs that exist, and every required input", () => {
    const used = PAGES.flatMap((page) => usage(read(page)).map((use) => ({ page, ...use })));
    for (const expected of [
      { page: "README.md", uses: "Vydno/tf-diff-viz", kind: "input", name: "plan" },
      { page: "README.md", uses: "Vydno/tf-diff-viz", kind: "output", name: "out-dir" },
      { page: "README.md", uses: "Vydno/tf-diff-viz/aggregate", kind: "input", name: "reports-dir" },
    ]) expect(used).toContainEqual(expected);
    expect(wrong(used)).toEqual([]);
  });

  it("would be reported when wrong, in flow style and in an indented block too", () => {
    const uses = "Vydno/tf-diff-viz";
    const fenced = (lines: string[], indent = "") => ["```yaml", ...lines, "```"].map((line) => `${indent}${line}\n`).join("");
    expect(wrong(usage(fenced([`- uses: ${uses}@v1`, "  with: { plan: a, flow: b }"])))).toEqual([{ uses, kind: "input", name: "flow" }]);
    expect(wrong(usage(fenced([`- uses: ${uses}@v1`, "  id: x", "  with:", "    plan: a", "    nested: b", "- run: echo ${{ steps.x.outputs.gone }}"], "   ")))).toEqual([
      { uses, kind: "input", name: "nested" },
      { uses, kind: "output", name: "gone" },
    ]);
    expect(wrong(usage(fenced([`- uses: ${uses}@v1`, "  with:", "    label: a"])))).toEqual([{ uses, kind: "missing", name: "plan" }]);
    expect(wrong(usage(fenced([`- uses: ${uses}@v1`, `- uses: ${uses}/aggregate@v1`, "  with: { title: a }"])))).toEqual([{ uses, kind: "missing", name: "plan" }]);
    expect(wrong(usage(fenced([`- uses: ${uses}/nowhere@v1`])))).toEqual([{ uses: `${uses}/nowhere`, kind: "missing", name: "action.yml" }]);
    expect(wrong(usage(fenced([`- uses: ${uses}@v1`, `- uses: ${uses}@0a1b2c3`])))).toEqual([]);
  });
});

const withoutCode = (text: string) => text.replace(/^( *)(`{3,})[^\n]*\n.*?^ *\2`*$/gms, "");

/** The anchors GitHub gives a page's headings: a repeated one gets `-1`, `-2` and so on. */
function anchors(text: string): Set<string> {
  const seen = new Map<string, number>();
  const found = [...withoutCode(text).matchAll(/^#{1,6} +(.+?) *#*$/gm)].map(([, heading = ""]) => {
    const slug = heading
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
      .replace(/ /g, "-");
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    return count === 0 ? slug : `${slug}-${count}`;
  });
  return new Set(found);
}

function links(text: string): string[] {
  // A link written inside a code span is not one. Spans end with their paragraph.
  const prose = withoutCode(text).replace(/(?<!`)(`+)(?!`)((?:(?!\n\n).)*?[^`])\1(?!`)/gs, (span) => (span.includes("](") ? "" : span));
  return [...prose.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)|\b(?:href|src)="([^"]+)"|^\[[^\]]+\]: *(\S+)/gm)].map((match) => (match[1] ?? match[2] ?? match[3])!);
}

/**
 * The references, `[x][ref]` or `[ref][]`, that no `[ref]: link` line defines.
 * Numbers and quoted names right after a word or another bracket are indexes, as
 * in `a[0][1]`. Any other name there is a reference, so `a[i][j]` belongs in code.
 */
function undefinedReferences(text: string): string[] {
  const prose = withoutCode(text).replace(/(?<!`)(`+)(?!`)((?:(?!\n\n).)*?[^`])\1(?!`)/gs, "code");
  const label = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
  const defined = new Set([...prose.matchAll(/^ {0,3}\[([^\]]+)\]:/gm)].map((match) => label(match[1]!)));
  const isIndex = (name: string) => /^(\d+|"[^"]*"|'[^']*')$/.test(name);
  return [...prose.matchAll(/(?:(^|.)\[([^[\]]*))?\]\[([^[\]]*)\]/gms)]
    .filter(([, before = "", shown = "", name = ""]) => !(/[\w\])]/.test(before) && isIndex(shown) && isIndex(name)))
    .map(([, , shown = "", name = ""]) => label(name || shown))
    .filter((name) => !defined.has(name))
    .map((name) => `[${name}]`);
}

const isExternal = (link: string) => /^[a-z][a-z+.-]*:/i.test(link);

function broken(page: string, text: string): string[] {
  const lost = links(text).filter((link) => {
    if (isExternal(link)) return false;
    const [path = "", anchor] = link.split("#") as [string, string?];
    const target = path === "" ? join(ROOT, page) : join(ROOT, dirname(page), decodeURIComponent(path));
    if (relative(ROOT, target).startsWith("..") || !existsSync(target)) return true;
    if (anchor === undefined) return false;
    return statSync(target).isDirectory() || !target.endsWith(".md") || !anchors(path === "" ? text : readFileSync(target, "utf8")).has(anchor);
  });
  return [...lost, ...undefinedReferences(text)];
}

describe("links between files", () => {
  it("all lead somewhere", () => {
    expect(PAGES).toEqual(expect.arrayContaining(["README.md", "SECURITY.md", "CONTRIBUTING.md", "docs/hosting.md", "examples/README.md", "cf-worker/README.md"]));
    expect(PAGES.flatMap((page) => links(read(page))).length).toBeGreaterThan(100);
    expect(PAGES.flatMap((page) => broken(page, read(page)).map((link) => `${page}: ${link}`))).toEqual([]);
  });

  it("would be reported when broken", () => {
    const text = "# A `b` c\n\n## Same\n\n## Same\n\n```\n# not a heading\n```\n\n[1](#a-b-c) [2](#same-1) [3](LICENSE) [`x`](docs/cli.md#options) [x][Ref] [ref][] `[x][code]` a[0][1] and b.c[\"k\"][0]\n\n[ref]: LICENSE\n";
    expect(broken("README.md", text)).toEqual([]);
    const bad = '[1](#same-2) [2](#not-a-heading) [3](docs/none.md) [`x`](docs/cli.md#none) [5](../outside.md) <img src="docs/images/none.png"> [x][none] [`y`][gone] [nowhere][]';
    expect(broken("README.md", `${text}\n${bad}\n`)).toEqual(["#same-2", "#not-a-heading", "docs/none.md", "docs/cli.md#none", "../outside.md", "docs/images/none.png", "[none]", "[gone]", "[nowhere]"]);
    expect(broken("README.md", "[a][none]\n[b][gone] ([c][lost]) [![d](LICENSE)][away]")).toEqual(["[none]", "[gone]", "[lost]", "[away]"]);
    expect(broken("README.md", "the[page][nowhere] the[page][1] a[x][] [a](LICENSE)[b][after]")).toEqual(["[nowhere]", "[1]", "[x]", "[after]"]);
  });

  it("are absolute in the changelog, which is published as release notes", () => {
    expect(links(read("CHANGELOG.md")).filter((link) => !isExternal(link))).toEqual([]);
  });
});
