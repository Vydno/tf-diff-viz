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
