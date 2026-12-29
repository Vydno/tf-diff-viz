# The `site-dir` layout

When the report action is given `site-dir`, it writes, besides `out-dir`, a
tree ready for one `aws s3 sync <site-dir> s3://<bucket>/`. Every workspace of
every run gets a path of its own, so matrix legs and reruns can sync into the
same bucket without overwriting each other, and nothing is ever rewritten in
place.

This layout is a contract: anything that reads the bucket, such as the
Cloudflare Worker in [`cf-worker/`](../cf-worker/README.md), depends on it.
The action's side is `src/core/site.ts`, the Worker's is
`cf-worker/src/layout.ts` and `meta.ts`. `cf-worker/test/action.test.ts` runs
the action and reads its tree with the Worker, so a change on one side alone
fails CI.

```
runs/<scope>/<sha>/<run>/<slug>/index.html
runs/<scope>/<sha>/<run>/<slug>/run.json
index/workspaces/<slug>/<inv>-<run>.json
```

The file under `index/` holds the same bytes as that run's `run.json`. It is
there so that the history of one workspace is a single prefix listing, newest
first, with no need to walk `runs/`.

## Path segments

| Segment | Value |
| --- | --- |
| `<scope>` | `pr-<number>` when the run has a pull request number (the `pr-number` input, or else the triggering pull request), otherwise `manual` |
| `<sha>` | the full 40-character commit the plan is for, in lowercase: the `head-sha` input if given, or else the pull request's head commit (never the ephemeral merge commit), or else `GITHUB_SHA` |
| `<run>` | `<GITHUB_RUN_ID>-<GITHUB_RUN_ATTEMPT>`, the attempt `1` when the runner does not say |
| `<slug>` | the workspace slug in the form the aggregate action gives it: the `slug` input, or the label, through the same `slugify` |
| `<inv>` | `9999999999999 - Date.parse(createdAt)`, left-padded with zeros to 13 digits, so a plain lexicographic listing is newest first |

Each segment has one grammar. The action fails the step rather than write a
key outside it, and the Worker ignores such a key in a listing and answers
404 for it. The edges are in `fixtures/site-layout-grammar.json`, which the
tests of both sides run.

| Segment | Grammar |
| --- | --- |
| `<scope>` | `manual` or `pr-[1-9][0-9]{0,9}` |
| `<sha>` | `[0-9a-f]{40}` |
| `<run>` | `[1-9][0-9]{0,19}-[1-9][0-9]{0,3}` |
| `<slug>` | `[a-z0-9][a-z0-9-]{0,79}` |
| `<inv>` | `[0-9]{13}`, so `createdAt` lies between 1970-01-01T00:00:00.000Z and 2286-11-20T17:46:39.999Z |

If the commit or the run id cannot be found, or is malformed, `site-dir`
fails the step with an error rather than write to a path the run does not
own. That happens outside a workflow, unless `head-sha` is given and
`GITHUB_RUN_ID` is set. The check is made before the plan is read, so a
misconfigured run fails before terraform does.

## Written once

A key is written once and its content never changes: a new run, or a new
attempt of a run, gets keys of its own. Readers may rely on it. The Worker
keeps parsed records in memory and lets the browser keep a masked report for a
day without asking again.

The one way to break this is two workspaces of one run with the same slug.
They share a path, and the one uploaded last replaces the other. The aggregate
action keeps its own anchors apart by suffixing `-2`, but it cannot tell which
page in the bucket is which, so give every matrix leg its own label or `slug`,
different within its first 80 characters. When both are reported into the same
`site-dir`, in one job, the action sees it and fails the step before reading
the second plan. It cannot see legs in separate jobs: it has no access to the
bucket.

## One run, several times

`createdAt`, and `<inv>` with it, is taken by each call of the action.
Workspaces of one run therefore have different times, minutes or hours apart
in a matrix, and other runs may lie between them in the index. What the
workspaces of a run share is `<scope>/<sha>/<run>`. A reader must group by
that and never by time. The Worker's home page puts a run where its newest
workspace is, shows it whole, and cuts pages only between runs.

## Re-run attempts

"Re-run failed jobs" raises the attempt for the whole run but runs only the
jobs that failed. The others write nothing, so their pages stay under the
earlier attempt, and a link built from the new attempt misses them. The action
does not copy or alias them: it runs in the jobs that are re-run and knows
nothing of the others.

The Worker closes the gap when it reads, because attempts of one run differ
only after the `-` in `<run>`. A run page links to the other attempts, and to
the workspaces only they have. A `/view/` link to an attempt with no page for
the workspace answers 404 with links to the attempts that have one. It does
not redirect: the bucket does not say whether the job was left out of the
re-run or failed before its report, and an older plan should not pass for the
new one. Without the Worker, re-run all jobs instead.

## Expiry

`runs/` and `index/` must expire together: give both prefixes a lifecycle rule
with the same number of days, as the [hosting templates](../examples/hosting)
do. The objects of one run are uploaded in one sync,
so they then go at about the same time.

If `index/` outlives `runs/`, its entries point at pages that are gone. The
Worker leaves such entries out without a note, so the history gets shorter
rather than full of dead links, but it still pays for reading them. If `runs/`
outlives `index/`, the pages still open and pull request pages still list
them, but the home and workspace pages do not.

## `index.html`

`index.html` is the same HTML the action writes to `out-dir`, byte for byte.
It shows sensitive values unmasked if, and only if, the run had
`show-sensitive` on, and the page then says so: a banner, and
`data-sensitive="unmasked"` on its root element. See
[security.md](security.md#showing-sensitive-values-show-sensitive).

## `run.json`

Metadata only: never a plan value, masked or not. JSON, pretty-printed with
two spaces, with a final newline. Keys in this order:

```json
{
  "schema": 1,
  "version": "0.1.0",
  "workspace": "prod / eu-west-1",
  "slug": "prod-eu-west-1",
  "scope": "pr-12",
  "pr": 12,
  "sha": "0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
  "ref": "feature/x",
  "actor": "octocat",
  "repository": "acme/infra",
  "run": "9001-3",
  "runUrl": "https://github.com/acme/infra/actions/runs/9001",
  "createdAt": "2026-12-17T09:30:00.000Z",
  "counts": { "create": 2, "update": 1, "delete": 1, "replace": 1, "total": 5 },
  "hasChanges": true,
  "destructive": true,
  "sensitive": false,
  "path": "runs/pr-12/0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b/9001-3/prod-eu-west-1/index.html"
}
```

| Key | Meaning |
| --- | --- |
| `schema` | `1`. Raised only if a reader of an older layout would misread the record. A new key does not raise it: readers ignore keys they do not know |
| `version` | the version of tf-diff-viz that wrote the record and the page |
| `workspace` | the display label, as in the report, at most 120 characters |
| `slug`, `scope`, `sha`, `run` | the path segments above |
| `pr` | the pull request number, `null` when `scope` is `manual` |
| `ref` | the branch: the pull request's head branch, or the pushed branch without `refs/heads/`, at most 200 characters; `""` for a tag or any other ref |
| `actor` | `GITHUB_ACTOR`, `""` when unset |
| `repository` | `owner/repo` |
| `runUrl` | the workflow run's page, `""` when it cannot be built |
| `createdAt` | when the report was made, ISO 8601 in UTC, the same instant `<inv>` is taken from |
| `counts` | the same numbers as the action's `create`, `update`, `delete`, `replace` and `total` outputs |
| `hasChanges` | `total` is above 0, like the `has-changes` output |
| `destructive` | something is deleted or replaced, like the `destructive` output above 0 |
| `sensitive` | whether `index.html` shows sensitive values unmasked |
| `path` | `index.html` of this run, relative to the root of the tree |

A longer `workspace` or `ref` is cut and ends in `…`. They are labels only.
The Worker does not read a record over 16 KiB; these limits keep every record
far below that.

The action sets two outputs when `site-dir` is given: `site-dir`, the
directory as an absolute path, and `site-path`, this workspace's prefix
`runs/<scope>/<sha>/<run>/<slug>/` with its trailing slash.

## Linking to it

The aggregate action's `workspace-url` input links each workspace in the pull
request comment, the job summary and the check run to its own page in this
tree:

```yaml
workspace-url: https://plans.example.com/runs/pr-${{ github.event.pull_request.number }}/${{ github.event.pull_request.head.sha }}/${{ github.run_id }}-${{ github.run_attempt }}/{slug}/index.html
```

With the Worker in front of the bucket, use `/view/` in place of `/runs/` and
drop `/index.html`, so that links also survive
[a partial re-run](#re-run-attempts):

```yaml
workspace-url: https://plans.example.com/view/pr-${{ github.event.pull_request.number }}/${{ github.event.pull_request.head.sha }}/${{ github.run_id }}-${{ github.run_attempt }}/{slug}
```

`{slug}` is filled in with each workspace's slug. See
[`examples/workflows/`](../examples/workflows) for complete workflows.
