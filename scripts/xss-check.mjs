/**
 * Bundle scripts/xss-check.ts with esbuild (as preview.mjs does) and run it,
 * with the browser bundle beside it: it renders the same hostile plan.
 */
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import { buildBrowser } from "./build-browser.mjs";

await build({
  entryPoints: ["scripts/xss-check.ts"],
  outfile: ".preview/xss-check.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});

await buildBrowser({ outfile: ".preview/tf-diff-viz-browser.mjs" });
await import(pathToFileURL(".preview/xss-check.mjs").href);
