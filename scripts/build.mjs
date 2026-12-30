/**
 * Bundle each action entrypoint into a single ESM file.
 *
 * There are no runtime dependencies: everything bundled here is this
 * repository's own source plus node built-ins, and the build fails if anything
 * from node_modules would end up in the output. The `.mjs` extension makes
 * node treat the file as ESM regardless of any package.json next to it.
 */
import { build } from "esbuild";
import { buildBrowser } from "./build-browser.mjs";
import { rm, mkdir, chmod } from "node:fs/promises";
import { statSync } from "node:fs";

const TARGETS = [
  { entry: "src/actions/report.ts", outdir: "dist" },
  { entry: "src/actions/aggregate.ts", outdir: "aggregate/dist" },
  { entry: "src/actions/discover.ts", outdir: "discover/dist" },
  { entry: "src/cli/main.ts", outdir: "bin", name: "tf-diff-viz", executable: true },
];

/** Fail the build the moment an import resolves to a third-party package. */
const noThirdPartyCode = {
  name: "no-third-party-code",
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.kind === "entry-point") return undefined;
      if (args.path.startsWith("node:")) return { path: args.path, external: true };
      return {
        errors: [
          {
            text:
              `"${args.path}" is not a node built-in (imported from ${args.importer}). ` +
              'Runtime dependencies are not allowed; use the "node:" prefix for built-ins.',
          },
        ],
      };
    });
  },
};

// Minified by default: the bundles are committed, and CI reproduces them from
// source on every pull request, so readability of the artifact buys nothing.
// Pass --no-minify when you need to debug a stack trace from a runner.
const minify = !process.argv.includes("--no-minify");

for (const { entry, outdir, name, executable } of TARGETS) {
  await rm(outdir, { recursive: true, force: true });
  await mkdir(outdir, { recursive: true });
  const outfile = `${outdir}/${name ?? "index"}.mjs`;

  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    minify,
    sourcemap: minify ? false : "inline",
    legalComments: "none",
    plugins: [noThirdPartyCode],
    ...(executable ? { banner: { js: "#!/usr/bin/env node" } } : {}),
    logLevel: "warning",
  });

  if (executable) await chmod(outfile, 0o755);

  const size = (statSync(outfile).size / 1024).toFixed(0);
  console.log(`${outfile.padEnd(28)} ${size} kB`);
}

// Not committed, unlike the bundles above; built here too, so that a change
// that ties the renderer to Node fails this build and not a later release.
await buildBrowser({ minify });
