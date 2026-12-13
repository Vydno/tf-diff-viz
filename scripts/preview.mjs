/** Dev helper: render the fixtures into a browsable report at .preview/. */
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

await build({
  entryPoints: ["scripts/preview-entry.ts"],
  outfile: ".preview/entry.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});

await import(pathToFileURL(".preview/entry.mjs").href);
void readFileSync, writeFileSync, mkdirSync;
