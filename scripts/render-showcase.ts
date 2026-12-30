/**
 * Renders a showcase plan for a release: bundled and called by
 * scripts/release-assets.mjs.
 *
 * The CLI stamps a report with the time it ran, and the assets of a release
 * have to come out the same each time they are built, so the time is an
 * argument here. Otherwise the page is the one the browser bundle returns.
 */
import { parseManifest } from "../src/core/modules";
import { parsePlan } from "../src/core/parse";
import { renderHtml } from "../src/core/render/html";
import { SKINS } from "../src/core/render/skins";
import { SCHEMA_VERSION } from "../src/core/types";

export interface ShowcasePlan {
  /** Workspace name shown in the report. */
  label: string;
  /** Text of `terraform show -json`. */
  plan: string;
  /** Text of the root's modules.json, and of the base branch's. */
  modules?: string;
  baseModules?: string;
}

/** One report per theme: the file differs only in the theme it opens with. */
export function renderShowcase(showcase: ShowcasePlan, version: string, date: Date): { theme: string; html: string }[] {
  const { label, plan, modules, baseModules } = showcase;
  const workspace = parsePlan(JSON.parse(plan), {
    label,
    now: () => date,
    ...(modules !== undefined
      ? {
          modules: {
            manifest: parseManifest(modules, "modules.json"),
            ...(baseModules !== undefined ? { base: parseManifest(baseModules, "base-modules.json") } : {}),
          },
        }
      : {}),
  });
  const report = {
    schema: SCHEMA_VERSION,
    generatedAt: date.toISOString(),
    workspaces: [workspace],
    counts: workspace.counts,
    meta: {},
  };
  return SKINS.map((theme) => ({
    theme,
    html: renderHtml(report, { title: "Terraform plan", theme, version: `v${version}` }),
  }));
}
