# The `site-dir` layout

When the report action is given `site-dir`, it writes, besides `out-dir`, a
tree ready for one `aws s3 sync <site-dir> s3://<bucket>/`. Every workspace of
every run gets a path of its own, so matrix legs and reruns can sync into the
same bucket without overwriting each other, as long as the workspaces of a run
have [different slugs](#one-slug-per-workspace).

This layout is a contract: anything that reads the bucket, such as the
Cloudflare Worker in `cf-worker/`, depends on it. The code is
`src/core/site.ts`.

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
| `<slug>` | the workspace slug in the form the aggregate action gives it: the `slug` input, or the label, through the same `slugify` (`[a-z0-9-]`, at most 80 characters) |
| `<inv>` | `9999999999999 - Date.parse(createdAt)`, left-padded with zeros to 13 digits, so a plain lexicographic listing is newest first |

Every segment must be 1 to 128 of `A-Z a-z 0-9 . _ -`, start with a letter
or digit, and hold no `..`. A slug always meets that once slugified.

If the commit or the run id cannot be found, or is malformed, `site-dir`
fails the step with an error rather than write to a path the run does not
own. That happens outside a workflow, unless `head-sha` is given and
`GITHUB_RUN_ID` is set. The check is made before the plan is read, so a
misconfigured run fails before terraform does.

It also fails, at the same point, when the pull request's number is known but
its commit is not: the event is not about that pull request's code
(`issue_comment`, or `workflow_run` and `workflow_dispatch` with `pr-number`)
and there is no `head-sha`. `GITHUB_SHA` is then a commit of the default
branch, not the one planned. Pass `head-sha`.

## One slug per workspace

Two workspaces of one run that share a slug share a path. Labels that differ
only in case or punctuation do: `Prod_EU` and `prod-eu` are both `prod-eu`.
Give every workspace its own label or `slug`.

- In one job, where several calls of the action write to the same `site-dir`,
  the second workspace fails the step before its plan is read.
- In separate matrix legs neither sees the other, and the one synced last
  replaces the other in the bucket. The aggregate action keeps its own anchors
  apart by suffixing `-2`, and no page has that name; with `workspace-url` it
  warns and names both labels.

The same workspace, by its label, reported again in the same job and run
attempt replaces its own page and its index entry, with a warning. A re-run
is a new attempt, so it has a new `<run>` and replaces nothing.

## What may be in `site-dir`

Everything in the directory is uploaded, not only what the action wrote, and
the action says so in its log. It fails the step rather than write when:

- the directory holds anything beside `runs/` and `index/`, or `out-dir` is
  the same directory or inside it;
- the directory itself, or anything on the way from it to a file it writes, is
  a symbolic link.

It does not look at files that are already inside `runs/` or `index/`, since
an earlier call in the job may have put them there. Use a directory that starts
empty, such as one under `${{ runner.temp }}`, not one in the checkout.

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
| `schema` | `1`. Raised only if a reader of an older layout would misread the record |
| `workspace` | the display label, as in the report |
| `slug`, `scope`, `sha`, `run` | the path segments above |
| `pr` | the pull request number, `null` when `scope` is `manual` |
| `ref` | the branch: the pull request's head branch, or, for a run without a pull request, the workflow's branch without `refs/heads/`; `""` for a tag or any other ref, and when the event does not carry the pull request (`pr-number`, `issue_comment`), as its branch is not known then |
| `actor` | `GITHUB_ACTOR`, `""` when unset |
| `repository` | `owner/repo` |
| `runUrl` | the workflow run's page, `""` when it cannot be built |
| `createdAt` | when the report was made, ISO 8601 in UTC, the same instant `<inv>` is taken from |
| `counts` | the same numbers as the action's `create`, `update`, `delete`, `replace` and `total` outputs |
| `hasChanges` | `total` is above 0, like the `has-changes` output |
| `destructive` | something is deleted or replaced, like the `destructive` output above 0 |
| `sensitive` | whether `index.html` shows sensitive values unmasked |
| `path` | `index.html` of this run, relative to the root of the tree |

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

`{slug}` is filled in with each workspace's slug, and must be in the path or
the query. See
[hosting.md](hosting.md#cloudflare-r2-behind-access-with-sensitive-values-shown)
for a complete workflow.
