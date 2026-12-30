/**
 * Runs the browser bundle for browser.test.ts in a process stripped of what a
 * Web Worker lacks (Node's globals) and of every way to reach the network, so
 * a bundle that needs either fails here, without a browser.
 *
 * Reads `{ bundle, jobs: [{ plan, options }] }` from the file named and writes one
 * `{ html }` or `{ error, name, message }` per job: the class of the error, by
 * `instanceof`, and what its `name` says, which is all a worker can pass on.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { stdout, argv } = process;
const { bundle, jobs } = JSON.parse(readFileSync(argv[2], "utf8"));
const { href } = pathToFileURL(bundle);

for (const name of ["process", "Buffer", "global", "require", "setImmediate", "fetch", "WebSocket", "EventSource", "XMLHttpRequest"]) {
  delete globalThis[name];
  if (name in globalThis) throw new Error(`cannot remove ${name}`);
}

const { renderPlan, PlanParseError, ModulesFileError } = await import(href);
// Written out: the bundle is minified, so the classes' own names are not these.
const names = new Map([[PlanParseError, "PlanParseError"], [ModulesFileError, "ModulesFileError"], [TypeError, "TypeError"], [RangeError, "RangeError"], [Error, "Error"]]);
const results = jobs.map(({ plan, options }) => {
  try {
    return { html: renderPlan(plan, options) };
  } catch (error) {
    const kind = [PlanParseError, ModulesFileError, TypeError, RangeError].find((type) => error instanceof type) ?? Error;
    return { error: names.get(kind), name: error.name, message: error.message };
  }
});
stdout.write(JSON.stringify(results));
