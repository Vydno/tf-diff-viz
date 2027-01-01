# The `site-dir` layout

When the report action is given `site-dir`, it writes, besides `out-dir`, a
tree ready for one `aws s3 sync <site-dir> s3://<bucket>/`. Every workspace of
every run gets a path of its own, so matrix legs and reruns can sync into the
same bucket without overwriting each other, as long as the workspaces of a run
have [different slugs](#one-slug-per-workspace).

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
| `<sha>` | the full 40-character commit the plan is for, in lowercase: the `head-sha` input if given, or else the pull request's head commit from the event (never the ephemeral merge commit), or else, for a run without a pull request, `GITHUB_SHA` |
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

It also fails, at the same point, when the pull request's number is known but
its commit is not: the event is not about that pull request's code
(`issue_comment`, or `workflow_run` and `workflow_dispatch` with `pr-number`)
and there is no `head-sha`. `GITHUB_SHA` is then a commit of the default
branch, not the one planned. Pass `head-sha`. A `pr-number` that is not a
pull request's in plain digits, such as `0`, `1.5` or `1e3`, fails too, rather
than file the run under `manual` or another number. An empty one counts as not
given.

## One slug per workspace

Two workspaces of one run that share a slug share a path. Labels that differ
only in case or punctuation do: `Prod_EU` and `prod-eu` are both `prod-eu`.
Give every workspace its own label or `slug`, different within the first 80
characters of the slug.

- In one job, where several calls of the action write to the same `site-dir`,
  the second workspace fails the step before its plan is read.
- In separate matrix legs neither sees the other, and the one synced last
  replaces the other in the bucket. The aggregate action keeps its own anchors
  apart by suffixing `-2`, and no page has that name; with `workspace-url` it
  warns and names both labels.

The same workspace, by its label, reported again in the same job and run
attempt replaces its own page and its index entry, with a warning. A re-run
is a new attempt, so it has a new `<run>` and replaces nothing.

## When a key is written again

A new run, or a new attempt of a run, gets keys of its own, so most keys are
written once. A page and its `run.json` can still be replaced in the bucket:

- by a matrix leg whose workspace has the same slug, as above;
- by a job that reports a workspace twice and syncs after each call. The first
  call's index entry then stays in the bucket too, and the history lists the
  run twice, as the Worker's home page can when the two entries are far apart.
  Sync once, after the last call.

So a reader must not keep a page or a record for good. The Worker keeps a
parsed record for at most a minute, and lets the browser store no report and
no `run.json`.

## What may be in `site-dir`

Everything in the directory is uploaded, not only what the action wrote, and
the action says so in its log. Before the plan is read, and again before it
writes, it looks at every file and directory in `site-dir`, following no link.
It fails the step, naming the path, when there is:

- a symbolic link, a named pipe or any other special file, anywhere;
- anything that is not in the layout above for this scope, commit and run,
  whatever its slug: another pull request's directory, an earlier run or
  attempt, a file beside `index.html`;
- a page that does not come with the `run.json` the action would have written
  there, or a record without its page, or without an index entry of the same
  content, or an index entry without its record;
- more than 10,000 files and directories, where it stops looking. A workspace
  adds five, so that is about 2,000 workspaces in one job.

So several calls in one job can share a `site-dir` if they are for the same
pull request, commit and run, one after another, and use one version of the
action: a record another version wrote with other fields is refused. A call that failed halfway
through writing leaves a tree the next one refuses. Start from a directory that
is empty or missing, such as one under `${{ runner.temp }}`: on a self-hosted
runner, one that outlives the job still holds the last run, and is refused.

It also looks at the way to the directory:

- `site-dir` itself must not be a symbolic link, wherever it is.
- No directory above it may be a symbolic link that lies in the workspace
  (`GITHUB_WORKSPACE`, or the working directory when that is not set), since
  the pull request may have committed it. Links outside the workspace are
  followed: `/tmp` or a runner's work directory is often one.
- `out-dir`, and the two files the action writes there, must not lead to
  `site-dir` or into it, through links or without. `site-dir` inside `out-dir`
  is allowed, as nothing else in `out-dir` is published by that.

What it cannot tell is listed in
[security.md](security.md#showing-sensitive-values-show-sensitive).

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
| `ref` | the branch, at most 200 characters: the pull request's head branch, or, for a run without a pull request, the workflow's branch without `refs/heads/`; `""` for a tag or any other ref, and when the event does not carry the pull request (`pr-number`, `issue_comment`), as its branch is not known then |
| `actor` | `GITHUB_ACTOR`, `""` when unset |
| `repository` | `owner/repo` |
| `runUrl` | the workflow run's page, `""` when it cannot be built |
| `createdAt` | when the report was made, ISO 8601 in UTC, the same instant `<inv>` is taken from |
| `counts` | the same numbers as the action's `create`, `update`, `delete`, `replace` and `total` outputs |
| `hasChanges` | the [`has-changes`](configuration.md#has-changes) output. It can be `true` with a `total` of 0, for a plan that changes only outputs, and is `false` for an errored plan |
| `destructive` | something is deleted or replaced, like the `destructive` output above 0 |
| `sensitive` | whether `index.html` shows sensitive values unmasked |
| `path` | `index.html` of this run, relative to the root of the tree |

A longer `workspace` or `ref` is cut and ends in `…`. After it, a cut
`workspace` has a space and the first 16 hex digits of the SHA-256 of the whole
label, so two long labels that start alike stay different. They are labels only.
The Worker does not read a record over 16 KiB; these limits keep every record
far below that.

The action sets two outputs when `site-dir` is given: `site-dir`, the
directory as an absolute path, and `site-path`, this workspace's prefix
`runs/<scope>/<sha>/<run>/<slug>/` with its trailing slash. `site-dir` is the
path as it was given, made absolute, with links outside the workspace left in
it. Sync that output rather than the input written out again, so both steps
mean the same directory.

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

A Worker [under a path](../cf-worker/README.md#under-a-path) has that path before
`/view/`. The keys in the bucket do not change.

`{slug}` is filled in with each workspace's slug, and must be in the path or
the query. See [`examples/workflows/`](../examples/workflows) for complete
workflows.
