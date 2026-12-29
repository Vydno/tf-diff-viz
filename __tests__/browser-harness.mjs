/**
 * Runs the browser bundle for browser.test.ts in a process stripped of what a
 * Web Worker lacks (Node's globals) and of every way to reach the network, so
 * a bundle that needs either fails here, without a browser.
 *
 * Reads `{ bundle, jobs: [{ plan, options }] }` on stdin and writes one
 * `{ html }` or `{ error, message }` per job.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { stdout } = process;
const { bundle, jobs } = JSON.parse(readFileSync(0, "utf8"));
const { href } = pathToFileURL(bundle);

for (const name of ["process", "Buffer", "global", "require", "setImmediate", "fetch", "WebSocket", "EventSource", "XMLHttpRequest"]) {
  delete globalThis[name];
  if (name in globalThis) throw new Error(`cannot remove ${name}`);
}

const { renderPlan, PlanParseError, ModulesFileError } = await import(href);
const results = jobs.map(({ plan, options }) => {
  try {
    return { html: renderPlan(plan, options) };
  } catch (error) {
    const kind = error instanceof PlanParseError ? "PlanParseError" : error instanceof ModulesFileError ? "ModulesFileError" : "Error";
    return { error: kind, message: error.message };
  }
});
stdout.write(JSON.stringify(results));
