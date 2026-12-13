/** Bundle scripts/xss-check.ts with esbuild (as preview.mjs does) and run it. */
import { build } from "esbuild";
import { pathToFileURL } from "node:url";

await build({
  entryPoints: ["scripts/xss-check.ts"],
  outfile: ".preview/xss-check.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});

await import(pathToFileURL(".preview/xss-check.mjs").href);
