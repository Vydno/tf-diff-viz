/**
 * Bundle the renderer for browsers into one ES module without imports, and
 * print its size, its SHA-256 and the CSP sources a page that frames its
 * reports has to allow (docs/browser.md).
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
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { forbiddenReferences } from "./portable-code.mjs";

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
  const forbidden = forbiddenReferences(bytes.toString("utf8"));
  if (forbidden.length > 0) {
    throw new Error(`The browser bundle uses what a Web Worker lacks or this one must not have: ${forbidden.join(", ")}. Build with --no-minify to find it.`);
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const name = relative(process.cwd(), outfile);
  console.log(`${name.padEnd(28)} ${(bytes.length / 1024).toFixed(0)} kB  sha256 ${sha256}`);
  // By the hash, so a second build in one process is not answered with the first.
  const { cspSources } = await import(`${pathToFileURL(outfile).href}?${sha256}`);
  for (const [kind, sources] of Object.entries(cspSources())) console.log(`  ${kind}-src ${sources.join(" ")}`);
  return { outfile, sha256 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { out: { type: "string" }, "no-minify": { type: "boolean", default: false } } });
  await buildBrowser({ minify: !values["no-minify"], ...(values.out ? { outfile: resolve(values.out) } : {}) });
}
