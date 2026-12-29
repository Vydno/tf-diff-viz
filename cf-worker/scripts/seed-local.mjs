#!/usr/bin/env node
// Fill the local R2 bucket that `wrangler dev` uses with a few runs laid out
// as docs/site-layout.md describes, so the worker can be tried without
// Cloudflare. Writes only to the local simulator under .wrangler/state.
//
//   npm run seed                       placeholder reports
//   npm run seed -- report.html        use a real tf-diff-viz report for every run
//
// Make a real report from the repository root with:
//   node bin/tf-diff-viz.mjs fixtures/plan-mixed.json -o /tmp/report.html

import { readFile } from "node:fs/promises";
import { getPlatformProxy } from "wrangler";

const reportPath = process.argv[2];
const realReport = reportPath ? await readFile(reportPath, "utf8") : undefined;

const SHAS = ["0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b", "1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c", "2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d"];
const start = Date.parse("2026-12-01T09:00:00.000Z");

/** [scope, sha index, run, minutes after start, workspaces with their counts] */
const RUNS = [
  ["pr-41", 0, "8800001-1", 0, { prod: [3, 1, 0, 0], staging: [3, 1, 0, 0] }],
  ["pr-41", 1, "8800002-1", 25, { prod: [3, 2, 1, 0], staging: [0, 0, 0, 0] }],
  ["pr-41", 1, "8800002-2", 31, { prod: [3, 2, 0, 1], staging: [0, 0, 0, 0] }],
  ["pr-42", 2, "8800010-1", 60, { network: [12, 0, 0, 0] }],
  ["manual", 0, "8800020-1", 90, { prod: [0, 0, 0, 0], network: [0, 1, 0, 0] }],
];

function placeholder(label, run) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${label}</title></head><body><p>Placeholder report for ${label}, run ${run}. Pass a real report to <code>npm run seed</code>.</p></body></html>`;
}

const { env, dispose } = await getPlatformProxy({ persist: true });
try {
  let objects = 0;
  for (const [scope, shaIndex, run, minutes, workspaces] of RUNS) {
    const sha = SHAS[shaIndex];
    const createdMs = start + minutes * 60_000;
    const inv = String(9_999_999_999_999 - createdMs).padStart(13, "0");
    const pr = scope === "manual" ? null : Number(scope.slice(3));
    for (const [slug, [create, update, del, replace]] of Object.entries(workspaces)) {
      const label = `infra/${slug}`;
      const dir = `runs/${scope}/${sha}/${run}/${slug}/`;
      const meta = {
        schema: 1,
        version: "0.1.0",
        workspace: label,
        slug,
        scope,
        pr,
        sha,
        ref: pr === null ? "main" : `feature/change-${pr}`,
        actor: "octocat",
        repository: "acme/infra",
        run,
        runUrl: `https://github.com/acme/infra/actions/runs/${run.split("-")[0]}/attempts/${run.split("-")[1]}`,
        createdAt: new Date(createdMs).toISOString(),
        counts: { create, update, delete: del, replace, total: create + update + del + replace },
        hasChanges: create + update + del + replace > 0,
        destructive: del + replace > 0,
        sensitive: false,
        path: `${dir}index.html`,
      };
      const json = JSON.stringify(meta, null, 2);
      await env.BUCKET.put(`${dir}index.html`, realReport ?? placeholder(label, run), { httpMetadata: { contentType: "text/html; charset=utf-8" } });
      await env.BUCKET.put(`${dir}run.json`, json, { httpMetadata: { contentType: "application/json" } });
      await env.BUCKET.put(`index/workspaces/${slug}/${inv}-${run}.json`, json, { httpMetadata: { contentType: "application/json" } });
      objects += 3;
    }
  }
  console.log(`Wrote ${objects} objects to the local bucket. Start the worker with: npm run dev`);
} finally {
  await dispose();
}
