// Runs the committed report action (dist/index.mjs, no dependencies) the way
// a workflow would, and gives back the site-dir tree it wrote. Plain
// JavaScript with its types beside it, so the tests can use Node here while
// the worker is still typechecked without Node's globals.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");

export function actionTree(legs) {
  const workdir = mkdtempSync(join(tmpdir(), "tfdv-worker-"));
  try {
    const event = join(workdir, "event.json");
    // Every job starts with an empty runner.temp, and the action refuses a
    // site-dir that holds another run or attempt.
    const sites = new Set();
    for (const [i, leg] of legs.entries()) {
      const site = join(workdir, "temp", leg.job ?? `leg-${i}`, "site");
      sites.add(site);
      writeFileSync(event, JSON.stringify(leg.pull ? { pull_request: { number: leg.pull.number, head: { sha: leg.sha, ref: leg.pull.ref } } } : {}));
      const env = {
        PATH: process.env.PATH,
        GITHUB_OUTPUT: join(workdir, "outputs.txt"),
        GITHUB_STEP_SUMMARY: join(workdir, "summary.md"),
        GITHUB_EVENT_PATH: event,
        GITHUB_REPOSITORY: "acme/infra",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_SHA: leg.sha,
        GITHUB_REF: leg.ref ?? "refs/heads/main",
        GITHUB_RUN_ID: leg.runId,
        GITHUB_RUN_ATTEMPT: leg.attempt ?? "1",
        GITHUB_ACTOR: leg.actor ?? "",
        INPUT_PLAN: join(ROOT, "fixtures", leg.plan),
        INPUT_LABEL: leg.label,
        INPUT_SLUG: leg.slug ?? "",
        INPUT_CHECK: "false",
        "INPUT_OUT-DIR": "out",
        "INPUT_SITE-DIR": site,
        "INPUT_SHOW-SENSITIVE": String(leg.showSensitive ?? false),
      };
      writeFileSync(env.GITHUB_OUTPUT, "");
      writeFileSync(env.GITHUB_STEP_SUMMARY, "");
      execFileSync(process.execPath, [join(ROOT, "dist", "index.mjs")], { cwd: workdir, env, stdio: "pipe" });
    }
    return new Map(
      [...sites].flatMap((site) =>
        readdirSync(site, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => join(entry.parentPath, entry.name))
          .map((path) => [relative(site, path).split(sep).join("/"), readFileSync(path, "utf8")]),
      ),
    );
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}
