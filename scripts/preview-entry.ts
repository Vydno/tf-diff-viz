import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseSkin } from "../src/core/render/skins";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { addCounts, emptyCounts, type AggregateReport, type JsonValue } from "../src/core/types";
import { pathToString } from "../src/core/util";
import { parseManifest } from "../src/core/modules";
import { generateLargePlan, largePlanModules } from "./gen-large-plan";

const load = (file: string) => JSON.parse(readFileSync(`fixtures/${file}`, "utf8"));
// A modules.json and its base copy, read as the CLI reads them.
const manifest = (file: string) => parseManifest(readFileSync(`fixtures/${file}`, "utf8"), file);
const largeModules = largePlanModules();

const workspaces = [
  // Generated here rather than committed: about 300 resources across six modules.
  // With a Modules tab, as is platform below; the other workspaces have none.
  parsePlan(generateLargePlan(), {
    label: "platform-large",
    directory: "envs/platform-large",
    modules: {
      manifest: parseManifest(JSON.stringify(largeModules.manifest), "large"),
      base: parseManifest(JSON.stringify(largeModules.base), "large base"),
    },
  }),
  parsePlan(load("plan-mixed.json"), { label: "prod", directory: "envs/prod" }),
  parsePlan(load("plan-multi-provider.json"), {
    label: "platform",
    directory: "envs/platform",
    modules: { manifest: manifest("modules-multi-provider.json"), base: manifest("modules-multi-provider-base.json") },
  }),
  parsePlan(load("plan-long-values.json"), { label: "long values", directory: "envs/edge" }),
  parsePlan(load("plan-no-changes.json"), { label: "dev", directory: "envs/dev" }),
];

const report: AggregateReport = {
  schema: 1,
  generatedAt: new Date().toISOString(),
  workspaces,
  counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
  meta: { repo: "acme/infrastructure", prNumber: 482, sha: "88f26c6d4e1a9b2c" },
};

mkdirSync(".preview", { recursive: true });
writeFileSync(".preview/index.html", renderHtml(report, { title: "Terraform plan", version: "v1.0.0", theme: parseSkin(process.env["THEME"]) }));
console.log("wrote .preview/index.html");

// The same commit planned again with two resources changed: an update that now
// destroys, and one whose new value differs. browser-check marks cards on
// index.html, then opens this: only the marks of those two must lapse.
const large = workspaces[0]!;
const updates = large.resources.filter((r) => r.action === "update" && r.attrs.some((a) => typeof a.after === "string"));
const [destroyed, edited] = [updates[0]!, updates[updates.length - 1]!];
const rerun: AggregateReport = {
  ...report,
  workspaces: [
    {
      ...large,
      resources: large.resources.map((r) => {
        if (r === destroyed) return { ...r, action: "delete" };
        if (r !== edited) return r;
        const at = r.attrs.findIndex((a) => typeof a.after === "string");
        return { ...r, attrs: r.attrs.map((a, i) => (i === at ? { ...a, after: `${String(a.after)}-2` } : a)) };
      }),
    },
    ...workspaces.slice(1),
  ],
};
writeFileSync(".preview/rerun.html", renderHtml(rerun, { title: "Terraform plan", version: "v1.0.0", theme: parseSkin(process.env["THEME"]) }));
writeFileSync(".preview/rerun.json", JSON.stringify([destroyed.address, edited.address]));

// A long Outputs table for browser-check's keyboard checks: 120 changed
// outputs, and one left alone that is sensitive, so Sensitive only has
// nothing to show under Changed.
const outputChange = (before: JsonValue, after: JsonValue, sensitive = false) => ({
  actions: [before === after ? "no-op" : "update"],
  before,
  after,
  after_unknown: false,
  before_sensitive: sensitive,
  after_sensitive: sensitive,
});
const many = parsePlan(
  {
    format_version: "1.2",
    terraform_version: "1.9.8",
    resource_changes: [],
    output_changes: {
      ...Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`out_${String(i).padStart(3, "0")}`, outputChange({ v: i }, { v: i + 1 })])),
      token: outputChange("x", "x", true),
    },
  },
  { label: "many outputs", directory: "envs/many" },
);
writeFileSync(
  ".preview/outputs.html",
  renderHtml({ ...report, workspaces: [many], counts: many.counts }, { title: "Terraform plan", version: "v1.0.0", theme: parseSkin(process.env["THEME"]) }),
);

// The Drift tab with the plan's resource list cut short (`maxResources`), so
// drift for an address past the cut says so: browser-check's `cut` row.
const cut = parsePlan(generateLargePlan(), { label: "cut short", directory: "envs/cut", maxResources: 40 });
writeFileSync(
  ".preview/drift.html",
  renderHtml({ ...report, workspaces: [cut], counts: cut.counts }, { title: "Terraform plan", version: "v1.0.0", theme: parseSkin(process.env["THEME"]) }),
);

// A plan parsed with its sensitive values shown (`showSensitive`), so
// browser-check sees the banner and the marks in every skin.
const shown = parsePlan(load("plan-sensitive.json"), { label: "prod", directory: "envs/prod", showSensitive: true });
writeFileSync(
  ".preview/unmasked.html",
  renderHtml({ ...report, workspaces: [shown], counts: shown.counts }, { title: "Terraform plan", version: "v1.0.0", theme: parseSkin(process.env["THEME"]) }),
);

// What a value's Copy button must give back: the string as the plan has it,
// the after side when there is one. browser-check compares the clipboard
// with this, keyed by workspace, address and attribute path.
const copies: Record<string, string> = {};
for (const ws of workspaces) {
  for (const r of ws.resources) {
    for (const a of r.attrs) {
      const value = typeof a.after === "string" ? a.after : a.before;
      if (typeof value === "string" && (value.length > 110 || value.includes("\n"))) copies[`${ws.slug} ${r.address} ${a.path}`] = value;
    }
  }
  // The same for the bodies of the Drift tab's rows.
  for (const r of ws.drift) {
    for (const a of r.attrs) {
      const value = typeof a.after === "string" ? a.after : a.before;
      if (typeof value === "string" && (value.length > 110 || value.includes("\n"))) copies[`${ws.slug} drift ${r.address} ${a.path}`] = value;
    }
  }
  // Outputs: a Structure row gives back the string at its path in the output,
  // after apply or else before; Raw JSON gives the whole value as JSON, which
  // browser-check parses and compares with this.
  for (const o of ws.outputs) {
    const strings = (value: JsonValue | undefined, segments: (string | number)[]): void => {
      if (typeof value === "string") {
        const key = `${ws.slug} output ${o.name} ${segments.length === 0 ? o.name : pathToString(segments)}`;
        if (!(key in copies)) copies[key] = value;
      } else if (Array.isArray(value)) value.forEach((item, i) => strings(item, [...segments, i]));
      else if (value !== null && typeof value === "object") for (const [k, v] of Object.entries(value)) strings(v, [...segments, k]);
    };
    strings(o.after, []);
    strings(o.before, []);
    const whole = o.after !== undefined && o.after !== null ? o.after : o.before;
    if (whole !== undefined) copies[`${ws.slug} output ${o.name} raw`] = JSON.stringify(whole);
  }
}
writeFileSync(".preview/copy.json", JSON.stringify(copies));
