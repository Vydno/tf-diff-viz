import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseSkin } from "../src/core/render/skins";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { addCounts, emptyCounts, type AggregateReport } from "../src/core/types";
import { generateLargePlan } from "./gen-large-plan";

const load = (file: string) => JSON.parse(readFileSync(`fixtures/${file}`, "utf8"));

const workspaces = [
  // Generated here rather than committed: about 300 resources across six modules.
  parsePlan(generateLargePlan(), { label: "platform-large", directory: "envs/platform-large" }),
  parsePlan(load("plan-mixed.json"), { label: "prod", directory: "envs/prod" }),
  parsePlan(load("plan-multi-provider.json"), { label: "platform", directory: "envs/platform" }),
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
}
writeFileSync(".preview/copy.json", JSON.stringify(copies));
