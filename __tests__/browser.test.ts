import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { generateLargePlan } from "../scripts/gen-large-plan";
import type { RenderPlanOptions } from "../src/browser/main";
import { VERSION } from "../src/version";

const ROOT = resolve(__dirname, "..");
const CLI = join(ROOT, "bin", "tf-diff-viz.mjs");
const FIXTURES = join(ROOT, "fixtures");
const fixture = (name: string) => join(FIXTURES, name);
const read = (path: string) => readFileSync(path, "utf8");

const work = mkdtempSync(join(tmpdir(), "tfdv-browser-"));
const bundle = join(work, "bundle.mjs");
const large = join(work, "large.json");
let printed = "";

type Result = { html?: string; error?: string; name?: string; message?: string };

/** Render with the browser bundle, in a process without Node's globals. */
function renderAll(jobs: { plan: string; options?: RenderPlanOptions | undefined }[], env: NodeJS.ProcessEnv = {}): Result[] {
  // By file, not stdin: Node on macOS can wait forever for a child that waits for its input.
  const input = join(work, "jobs.json");
  writeFileSync(input, JSON.stringify({ bundle, jobs }));
  const stdout = execFileSync(process.execPath, [join(__dirname, "browser-harness.mjs"), input], {
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 256 * 1024 * 1024,
  });
  return JSON.parse(stdout) as Result[];
}
const render = (plan: string, options: RenderPlanOptions = {}) => renderAll([{ plan, options }])[0]!;

function cli(args: string[]): string {
  const out = join(mkdtempSync(join(work, "cli-")), "report.html");
  execFileSync(process.execPath, [CLI, ...args, "-o", out], { stdio: "pipe" });
  return read(out);
}

/** A report has its two timestamps, in the workspace's heading and the footer; more would hide a difference. */
function normalised(html: string | undefined): string {
  let seen = 0;
  const text = (html ?? "").replace(/(generated <code>| · )\d{4}-\d\d-\d\dT[\d:.]+Z(?=<\/code>| · )/g, (_, before: string) => (seen++, `${before}<time>`));
  expect(seen).toBe(2);
  return text;
}

/** Compare whole pages, showing only where they first part: a diff of two reports is unreadable. */
function expectSame(browser: string | undefined, node: string): void {
  const [a, b] = [normalised(browser), normalised(node)];
  if (a === b) return;
  let at = 0;
  while (a[at] === b[at]) at++;
  expect(a.slice(Math.max(0, at - 80), at + 80)).toBe(b.slice(Math.max(0, at - 80), at + 80));
}

beforeAll(() => {
  printed = execFileSync(process.execPath, [join(ROOT, "scripts", "build-browser.mjs"), "--out", bundle], { encoding: "utf8" });
  writeFileSync(large, JSON.stringify(generateLargePlan()));
}, 60_000);

const plans = readdirSync(FIXTURES).filter((name) => name.startsWith("plan-"));
const withModules: [plan: string, modules: string, base?: string][] = [
  ["plan-multi-provider.json", "modules-multi-provider.json"],
  ["plan-multi-provider.json", "modules-multi-provider.json", "modules-multi-provider-base.json"],
  ["plan-terraform-test.json", "modules-terraform-test.json"],
];

describe("the browser bundle", () => {
  it.each(plans)("draws %s as the CLI does", (name) => {
    const html = cli([`some <label>=${fixture(name)}`, "--title", "A & B", "--theme", "aws"]);
    const options = { label: "some <label>", title: "A & B", theme: "aws", directory: FIXTURES };
    expectSame(render(read(fixture(name)), options).html, html);
  });

  it.each(withModules)("draws %s with %s (base %s) as the CLI does", (plan, modules, base) => {
    const html = cli([`prod=${fixture(plan)}`, "--modules", fixture(modules), ...(base ? ["--base-modules", fixture(base)] : [])]);
    expect(html).toContain('data-tab="modules"');
    const options = {
      label: "prod",
      directory: FIXTURES,
      modules: read(fixture(modules)),
      ...(base ? { baseModules: read(fixture(base)) } : {}),
    };
    expectSame(render(read(fixture(plan)), options).html, html);
  });

  it("draws a large plan as the CLI does, whatever the language of the machine", () => {
    const html = cli([`prod=${large}`]);
    const job = { plan: read(large), options: { label: "prod", directory: dirname(large) } };
    // Lithuanian sorts "y" before "k", so an order left to the machine would show.
    for (const locale of ["en_US.UTF-8", "lt_LT.UTF-8"]) {
      expectSame(renderAll([job], { LC_ALL: locale })[0]!.html, html);
    }
    const names = ["yak", "key"].map((name) => ({ address: `t.${name}`, mode: "managed", type: "t", name, change: { actions: ["create"], before: null, after: {} } }));
    const plan = JSON.stringify({ format_version: "1.2", resource_changes: names });
    const drawn = renderAll([{ plan }], { LC_ALL: "lt_LT.UTF-8" })[0]!.html!;
    expect(drawn.match(/t\.(?:key|yak)\b/g)?.[0]).toBe("t.key");
  });

  it("names its own stylesheet and script in the policy", () => {
    const hash = (text: string) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
    const plan = read(fixture("plan-multi-provider.json"));
    for (const options of [{}, { modules: read(fixture("modules-multi-provider.json")) }]) {
      const html = render(plan, options).html!;
      const policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)![1]!.replace(/&#39;/g, "'");
      expect(policy).toContain(`script-src ${hash(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!)};`);
      expect(policy).toContain(`style-src ${hash(/<style>([\s\S]*?)<\/style>/.exec(html)![1]!)};`);
    }
  });

  it("says what is wrong with its input, without quoting the plan", () => {
    const plan = read(fixture("plan-mixed.json"));
    const [text, state, modules, base, big, theme] = renderAll([
      { plan: "hunter2" },
      { plan: read(fixture("state-not-plan.json")) },
      { plan, options: { modules: "[]" } },
      { plan, options: { baseModules: "{}" } },
      { plan, options: { modules: " ".repeat(4 * 1024 * 1024 + 1) } },
      { plan, options: { theme: "neon" } },
    ]);
    expect(text!.error).toBe("PlanParseError");
    expect(text!.message).not.toContain("hunter2");
    expect(state!.error).toBe("PlanParseError");
    expect(modules!.error).toBe("ModulesFileError");
    expect(base!.error).toBe("ModulesFileError");
    expect(big!.message).toContain("4 MiB");
    expect(theme!.message).toContain("Invalid theme");
  });

  it("gives a page that frames a report the sources of every kind of page it draws", async () => {
    const { cspSources } = (await import(pathToFileURL(bundle).href)) as { cspSources(): { style: string[]; script: string[] } };
    const hash = (text: string) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
    const plan = read(fixture("plan-multi-provider.json"));
    const pages = [{}, { modules: read(fixture("modules-multi-provider.json")) }].map((options) => render(plan, options).html!);
    expect(cspSources()).toEqual({
      style: pages.map((html) => hash(/<style>([\s\S]*?)<\/style>/.exec(html)![1]!)),
      script: pages.map((html) => hash(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!)),
    });
    for (const list of Object.values(cspSources())) for (const source of list) expect(printed).toContain(source);
  });

  it("refuses Node's globals, the network and code from text, but not their names in strings", async () => {
    const path = join(ROOT, "scripts", "portable-code.mjs");
    const { forbiddenReferences } = (await import(pathToFileURL(path).href)) as { forbiddenReferences(code: string): string[] };
    const names = (code: string) => forbiddenReferences(code).map((found) => found.replace(/ \(.*/, ""));
    for (const [code, name] of [
      ['Buffer.from("x")', "Buffer"],
      ["const k = process.env.K", "process"],
      ['typeof process === "undefined"', "process"],
      ['require("fs")', "require"],
      ["f(__dirname, 1)", "__dirname"],
      ["f(__filename, 1)", "__filename"],
      ['fetch("/x")', "fetch"],
      ["new XMLHttpRequest()", "XMLHttpRequest"],
      ['new WebSocket("wss://x")', "WebSocket"],
      ['importScripts("x")', "importScripts"],
      ['eval("1")', "eval"],
      ['new Function("return 1")()', "Function"],
      ['(() => {}).constructor("return 1")()', ".constructor"],
      ['import("./x.mjs")', "import"],
      ['import x from "./x.mjs"', "import"],
      ['export { x } from "./x.mjs"', "export from"],
      ['globalThis["fetch"]("/x")', "globalThis"],
      ["const s = `a ${fetch} b`", "fetch"],
      ["const o = { fetch }", "fetch"],
    ] as const) {
      expect(names(code), code).toEqual([name]);
    }
    for (const code of [
      "const s = \"window.fetch('x'); eval(1); import('x')\"",
      "const s = `document.title = process.env`",
      "// fetch(1)\nconst x = { process: 1, eval() {} }; x.process; x.fetch()",
      "const r = /require\\(/",
    ]) {
      expect(names(code), code).toEqual([]);
    }
    // The bundle passed when it was built; it does hold the client script, as text.
    const code = read(bundle);
    expect(code).toContain("window.matchMedia");
    expect(names(code)).toEqual([]);
    expect(names(`${code}\nBuffer.from("x")`)).toEqual(["Buffer"]);
  });

  // Letters no message of ours has in this order, so any piece of it is a leak.
  const MARKER = "zqxjkvwzyq";
  const leaks = (message: string) =>
    Array.from({ length: MARKER.length - 2 }, (_, i) => MARKER.slice(i, i + 3)).filter((piece) => message.includes(piece));
  const change = { actions: ["update"], before: { [MARKER]: MARKER }, after: {} };
  const resource = { address: MARKER, mode: "managed", type: MARKER, name: MARKER, change };
  const planWith = (over: object) => JSON.stringify({ format_version: "1.2", [MARKER]: MARKER, resource_changes: [resource], ...over });
  const deep = `${"[".repeat(200_000)}"${MARKER}"${"]".repeat(200_000)}`;

  it.each<[what: string, plan: string]>([
    ["text that is not JSON", `${MARKER} = "${MARKER}"`],
    ["JSON cut short", `{"password": "${MARKER}`],
    ["a bare string", JSON.stringify(MARKER)],
    ["a list", JSON.stringify([MARKER])],
    ["null", "null"],
    ["terraform state", JSON.stringify({ values: { [MARKER]: MARKER } })],
    ["no resource_changes", JSON.stringify({ [MARKER]: MARKER })],
    ["terraform_version a number", planWith({ terraform_version: 5 })],
    ["terraform_version an object", planWith({ terraform_version: { toString: MARKER } })],
    ["a null resource change", planWith({ resource_changes: [null, resource] })],
    ["replace_paths a number", planWith({ resource_changes: [{ ...resource, change: { ...change, replace_paths: 5 } }] })],
    ["a null provider", planWith({ configuration: { provider_config: { [MARKER]: null } } })],
    ["address a number", planWith({ resource_changes: [{ ...resource, address: 5 }] })],
    ["address an object", planWith({ resource_changes: [{ ...resource, address: { [MARKER]: MARKER } }, resource] })],
    ["type a list", planWith({ resource_changes: [{ ...resource, type: [MARKER] }] })],
    ["importing.id an object", planWith({ resource_changes: [{ ...resource, change: { ...change, importing: { id: { [MARKER]: MARKER } } } }] })],
    ["actions an object", planWith({ resource_changes: [{ ...resource, change: { ...change, actions: { length: 1, 0: MARKER } } }] })],
    ["a value nested without end", planWith({}).replace(`"${MARKER}"}`, `${deep}}`)],
  ])("throws PlanParseError for %s, and quotes nothing", (_, plan) => {
    const result = render(plan);
    expect(result.html).toBeUndefined();
    expect(result).toMatchObject({ error: "PlanParseError", name: "PlanParseError" });
    expect(leaks(result.message!)).toEqual([]);
  });

  const entry = { Key: MARKER, Source: MARKER, Version: MARKER };
  const file = (...entries: unknown[]) => JSON.stringify({ [MARKER]: MARKER, Modules: entries });
  it.each<[what: string, text: string]>([
    ["text that is not JSON", `${MARKER} = "${MARKER}"`],
    ["JSON cut short", `{"password": "${MARKER}`],
    ["a list", JSON.stringify([MARKER])],
    ["no Modules", JSON.stringify({ [MARKER]: MARKER })],
    ["an entry that is not an object", file(MARKER)],
    ["a Key that is not a string", file({ ...entry, Key: [MARKER] })],
    ["a long Key", file({ ...entry, Key: MARKER.repeat(200) })],
    ["two entries for the root", file({ Key: "", Source: MARKER }, { Key: "", Source: MARKER })],
    ["two entries for a key", file(entry, entry)],
    ["a Source that is not a string", file({ ...entry, Source: [MARKER] })],
    ["a long Source", file({ ...entry, Source: MARKER.repeat(100_000) })],
    ["a Version that is not a string", file({ ...entry, Version: [MARKER] })],
    ["a long Version", file({ ...entry, Version: MARKER.repeat(100) })],
    ["too many entries", file(...Array.from({ length: 100_001 }, () => 0))],
    ["too large a file", MARKER.repeat(500_000)],
  ])("throws ModulesFileError for a modules file with %s, and quotes nothing", (_, text) => {
    const good = JSON.stringify({ Modules: [] });
    const results = renderAll([
      { plan: planWith({}), options: { modules: text } },
      { plan: planWith({}), options: { modules: good, baseModules: text } },
    ]);
    for (const [i, name] of ["modules", "baseModules"].entries()) {
      const result = results[i]!;
      expect(result).toMatchObject({ error: "ModulesFileError", name: "ModulesFileError" });
      expect(result.message!.startsWith(name)).toBe(true);
      expect(leaks(result.message!)).toEqual([]);
    }
  });

  it("names a modules entry by its position", () => {
    const { message } = render(planWith({}), { modules: file({ Key: "", Source: "" }, entry, entry) });
    expect(message).toContain("modules: entry 3 ");
  });

  it("throws TypeError naming an option of the wrong type", () => {
    const plan = read(fixture("plan-mixed.json"));
    const names = ["title", "label", "theme", "modules", "baseModules", "directory"] as const;
    const wrong = names.flatMap((name) => [5, {}, null].map((value) => ({ name, options: { [name]: value } as unknown as RenderPlanOptions })));
    const results = renderAll(wrong.map(({ options }) => ({ plan, options })));
    results.forEach((result, i) => {
      expect(result).toMatchObject({ error: "TypeError", message: `renderPlan: \`${wrong[i]!.name}\` must be a string.` });
    });
    const rest = renderAll([
      { plan: 5 as unknown as string },
      { plan, options: null as unknown as RenderPlanOptions },
      { plan, options: "aws" as unknown as RenderPlanOptions },
      { plan },
    ]);
    expect(rest.slice(0, 3).map(({ error, message }) => [error, message])).toEqual([
      ["TypeError", "renderPlan: `plan` must be a string, the text of `terraform show -json <plan>`."],
      ["TypeError", "renderPlan: `options` must be an object."],
      ["TypeError", "renderPlan: `options` must be an object."],
    ]);
    expect(rest[3]!.html).toContain("Terraform plan");
  });

  it("is the same bytes on every build, with the hash the script prints", () => {
    const again = join(work, "elsewhere", "again.mjs");
    const second = execFileSync(process.execPath, [join(ROOT, "scripts", "build-browser.mjs"), "--out", again], { cwd: work, encoding: "utf8" });
    const bytes = readFileSync(bundle);
    expect(readFileSync(again).equals(bytes)).toBe(true);
    // The name is padded to a column, so only what follows it can be compared.
    const afterName = (line: string): string => line.replace(/^\S+\s+/, "");
    expect(afterName(second)).toBe(afterName(printed));
    expect(second).toContain(createHash("sha256").update(bytes).digest("hex"));
  });

  it("has the version of package.json", () => {
    expect(VERSION).toBe((JSON.parse(read(join(ROOT, "package.json"))) as { version: string }).version);
  });
});
