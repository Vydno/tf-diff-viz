/** Bundle scripts/media/media.ts with esbuild (as preview.mjs does) and run it. */
import { build } from "esbuild";
import { pathToFileURL } from "node:url";

await build({
  entryPoints: ["scripts/media/media.ts"],
  outfile: ".preview/media.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  logLevel: "warning",
});

await import(pathToFileURL(".preview/media.mjs").href);
