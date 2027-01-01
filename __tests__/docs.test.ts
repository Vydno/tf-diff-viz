import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { readAction, type Action } from "./action-files";

/** The docs against the three `action.yml` files, and every link between files of the repository. */

const ROOT = join(__dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const PAGES = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((path) => path !== "" && existsSync(join(ROOT, path)));

/** Each action by the name `uses:` takes, with its heading in docs/configuration.md. */
const ACTIONS = [
  { uses: "Vydno/tf-diff-viz", heading: "## `tf-diff-viz` (report)", file: "action.yml" },
  { uses: "Vydno/tf-diff-viz/aggregate", heading: "## `tf-diff-viz/aggregate`", file: "aggregate/action.yml" },
  { uses: "Vydno/tf-diff-viz/discover", heading: "## `tf-diff-viz/discover`", file: "discover/action.yml" },
].map((action) => ({ ...action, ...readAction(action.file) }));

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
function differences(page: string, heading: string, action: Action): string[] {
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
  return [
    ...compare("input", action.inputs, inputs.keys()),
    ...compare("output", action.outputs, outputs),
    ...[...action.defaults]
      .map(([name, value]) => [name, value.replace(/^\$\{\{ (.*) \}\}$/, "$1")] as const)
      .filter(([name, value]) => inputs.has(name) && inputs.get(name) !== `\`${value}\``)
      .map(([name, value]) => `input ${name} has the default ${value}`),
    ...action.required.filter((name) => inputs.has(name) && inputs.get(name) !== "*required*").map((name) => `input ${name} is required`),
  ];
}

describe("docs/configuration.md", () => {
  const page = read("docs/configuration.md");

  it.each(ACTIONS)("has every input and output of $file, and no other", ({ heading, ...action }) => {
    expect(action.inputs.size).toBeGreaterThan(0);
    expect(action.outputs.size).toBeGreaterThan(0);
    expect(differences(page, heading, action)).toEqual([]);
  });

  it("would fail for one that is missing, unknown or given another default", () => {
    const text = [
      ...["## X", "### Inputs", "| Input | Default | |", "| - | - | - |", "| `plan` | | |", "| `a` / `b` | `1` / `2` | |", "| `old` | | |"],
      ...["### Outputs", "| Output | |", "| - | - |", "| `gone` | |", "## Y", "| `new` | | |"],
    ].join("\n");
    const action: Action = {
      required: ["plan"],
      inputs: new Set(["plan", "a", "b", "new"]),
      outputs: new Set(["out"]),
      defaults: new Map([["a", "1"], ["b", "3"]]),
    };
    expect(differences(text, "## X", action)).toEqual([
      "input new is not documented",
      "input old does not exist",
      "output out is not documented",
      "output gone does not exist",
      "input b has the default 3",
      "input plan is required",
    ]);
  });
});

/** The steps in a page's YAML that use one of the three actions, and the outputs its YAML reads from them. */
function usage(text: string): { uses: string; kind: "input" | "output"; name: string }[] {
  return [...text.matchAll(/^( *)```ya?ml\n(.*?)^ *```$/gms)].flatMap(([, , block = ""]) => {
    const found: ReturnType<typeof usage> = [];
    for (const step of block.split(/^(?=\s*- )/m)) {
      const uses = /\buses: (Vydno\/tf-diff-viz[\w/-]*)@/.exec(step)?.[1];
      if (!uses) continue;
      const given = /^( *)with:.*\n((?:\1 +.*\n|\s*\n)*)/m.exec(step)?.[2] ?? "";
      const indent = /^ */.exec(given)![0];
      for (const match of given.matchAll(new RegExp(`^${indent}([\\w-]+):`, "gm"))) found.push({ uses, kind: "input", name: match[1]! });
      const id = /\bid: ([\w-]+)/.exec(step)?.[1];
      if (!id) continue;
      for (const match of block.matchAll(new RegExp(`\\bsteps\\.${id}\\.outputs\\.([\\w-]+)`, "g"))) found.push({ uses, kind: "output", name: match[1]! });
    }
    return found;
  });
}

describe("YAML in the docs", () => {
  it("uses inputs and outputs that exist", () => {
    const used = PAGES.flatMap((page) => usage(read(page)).map((use) => ({ page, ...use })));
    for (const expected of [
      { page: "README.md", uses: "Vydno/tf-diff-viz", kind: "input", name: "plan" },
      { page: "README.md", uses: "Vydno/tf-diff-viz", kind: "output", name: "out-dir" },
      { page: "README.md", uses: "Vydno/tf-diff-viz/aggregate", kind: "input", name: "reports-dir" },
    ]) expect(used).toContainEqual(expected);
    const unknown = used.filter(({ uses, kind, name }) => !ACTIONS.find((action) => action.uses === uses)?.[`${kind}s`].has(name));
    expect(unknown).toEqual([]);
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

const isExternal = (link: string) => /^[a-z][a-z+.-]*:/i.test(link);

function broken(page: string, text: string): string[] {
  return links(text).filter((link) => {
    if (isExternal(link)) return false;
    const [path = "", anchor] = link.split("#") as [string, string?];
    const target = path === "" ? join(ROOT, page) : join(ROOT, dirname(page), decodeURIComponent(path));
    if (relative(ROOT, target).startsWith("..") || !existsSync(target)) return true;
    if (anchor === undefined) return false;
    return statSync(target).isDirectory() || !target.endsWith(".md") || !anchors(path === "" ? text : readFileSync(target, "utf8")).has(anchor);
  });
}

describe("links between files", () => {
  it("all lead somewhere", () => {
    expect(PAGES).toEqual(expect.arrayContaining(["README.md", "SECURITY.md", "CONTRIBUTING.md", "docs/hosting.md", "examples/README.md", "cf-worker/README.md"]));
    expect(PAGES.flatMap((page) => links(read(page))).length).toBeGreaterThan(100);
    expect(PAGES.flatMap((page) => broken(page, read(page)).map((link) => `${page}: ${link}`))).toEqual([]);
  });

  it("would be reported when broken", () => {
    const text = "# A `b` c\n\n## Same\n\n## Same\n\n```\n# not a heading\n```\n\n[1](#a-b-c) [2](#same-1) [3](LICENSE) [`x`](docs/cli.md#options)\n";
    expect(broken("README.md", text)).toEqual([]);
    const bad = '[1](#same-2) [2](#not-a-heading) [3](docs/none.md) [`x`](docs/cli.md#none) [5](../outside.md) <img src="docs/images/none.png">';
    expect(broken("README.md", `${text}\n${bad}\n`)).toEqual(["#same-2", "#not-a-heading", "docs/none.md", "docs/cli.md#none", "../outside.md", "docs/images/none.png"]);
  });

  it("are absolute in the changelog, which is published as release notes", () => {
    expect(links(read("CHANGELOG.md")).filter((link) => !isExternal(link))).toEqual([]);
  });
});
