/**
 * Bundle the renderer for browsers into one ES module without imports, and
 * print its size and SHA-256.
 *
 * The output is not committed. The action bundles are, because GitHub runs an
 * action from the repository as it is; nothing runs this one from there, it is
 * published with a release. The same source and lockfile give the same bytes,
 * so anyone can rebuild a tag and compare the hash printed here.
 *
 *   node scripts/build-browser.mjs                  # browser/dist/tf-diff-viz-browser.mjs
 *   node scripts/build-browser.mjs --out <file>
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const BROWSER_BUNDLE = join(ROOT, "browser", "dist", "tf-diff-viz-browser.mjs");

/** Only this repository's own files: no packages, and no node built-ins either. */
const ownCodeOnly = {
  name: "own-code-only",
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.kind === "entry-point") return undefined;
      return { errors: [{ text: `"${args.path}" cannot be used in the browser bundle (imported from ${args.importer}).` }] };
    });
  },
};

/** src/core/hash.ts is `node:crypto`; its stand-in for browsers has the same exports. */
const browserHash = {
  name: "browser-hash",
  setup(build) {
    build.onResolve({ filter: /^\.{1,2}\/(.*\/)?hash$/ }, (args) =>
      join(args.resolveDir, args.path) === join(ROOT, "src", "core", "hash") ? { path: join(ROOT, "src", "core", "sha256.ts") } : undefined,
    );
  },
};

export async function buildBrowser({ outfile = BROWSER_BUNDLE, minify = true } = {}) {
  await mkdir(dirname(outfile), { recursive: true });
  await build({
    absWorkingDir: ROOT,
    entryPoints: ["src/browser/main.ts"],
    outfile,
    bundle: true,
    platform: "neutral",
    format: "esm",
    target: "es2022",
    minify,
    sourcemap: minify ? false : "inline",
    legalComments: "none",
    // One order of names whatever the visitor's language: src/core/collate.ts.
    define: { TF_DIFF_VIZ_LOCALE: '"en-US"' },
    plugins: [browserHash, ownCodeOnly],
    logLevel: "warning",
  });

  const bytes = await readFile(outfile);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const name = relative(process.cwd(), outfile);
  console.log(`${name.padEnd(28)} ${(bytes.length / 1024).toFixed(0)} kB  sha256 ${sha256}`);
  return { outfile, sha256 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { out: { type: "string" }, "no-minify": { type: "boolean", default: false } } });
  await buildBrowser({ minify: !values["no-minify"], ...(values.out ? { outfile: resolve(values.out) } : {}) });
}
