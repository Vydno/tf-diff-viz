# Configuration reference

Three actions, used together or separately:

| Action | Purpose |
| --- | --- |
| `Vydno/tf-diff-viz@v1` | one plan → HTML report, model file, job summary, check run |
| `Vydno/tf-diff-viz/aggregate@v1` | many models → one report, one comment, one summary check |
| `Vydno/tf-diff-viz/discover@v1` | repository → matrix of the workspaces a pull request touches |

## `tf-diff-viz` (report)

### Inputs

| Input | Default | Description |
| --- | --- | --- |
| `plan` | *required* | Path to a plan. Accepts `terraform show -json` output, or a binary plan file, which is converted by calling terraform. |
| `label` | `workspace`, then `working-directory` | Display name in reports, checks and comments. |
| `slug` | derived from `label` | Filename and anchor safe id. |
| `working-directory` | | Terraform root, recorded in the report and used when calling terraform. |
| `workspace` | | `terraform workspace` name. |
| `terraform-bin` | `terraform` | Set to `tofu` for OpenTofu. |
| `out-dir` | `tf-diff-viz-report` | Where `index.html` and `tf-diff-viz.json` are written. |
| `report-url` | | Public URL of this report, used as the check run target. |
| `title` | `Terraform plan` | Report and job summary heading. |
| `theme` | `terraform` | Colour theme the HTML report opens with: `terraform`, `github` or `aws`. The reader can switch in the page. |
| `check` | `true` | Publish a check run. Needs `checks: write`. |
| `check-name` | `terraform plan (<label>)` | Check run name. Use this in branch protection rules. |
| `fail-on` | `error` | `none`, `error`, `destroy` or `changes`. See [security.md](security.md). |
| `fail-step` | `true` | Also fail the workflow step when `fail-on` matches. |
| `job-summary` | `true` | Write the diff to the job summary (1 MB budget). |
| `include-data-sources` | `false` | Also list `data` source reads in the PR comment, job summary and check run. The HTML report always shows them in its Data reads tab. |
| `include-drift` | `true` | Include changes terraform found outside terraform. |
| `max-resources` | `2000` | Cap on changed resources kept in the report, applied separately to data source reads. |
| `max-attributes` | `500` | Cap on attribute rows per resource. |
| `modules-json` | | Path to the `.terraform/modules/modules.json` that `terraform init` wrote for this root, relative to the step's directory like `plan`. Adds the Modules tab; see [below](#the-modules-tab). Empty for none. |
| `base-modules-json` | | The same file from the base branch, to compare module versions with. Needs `modules-json`. |
| `repeat-threshold` | `5` | An attribute change made identically to at least this many updated or replaced resources is listed once under Repeated changes in the HTML report, and folded out of the cards of updates. `0` turns this off. |
| `pr-number` | from the event | Required on `workflow_run`. |
| `head-sha` | pull request head | Commit the check attaches to. |
| `github-token` | `github.token` | Token used for the check run. |

### Outputs

`slug`, `label`, `out-dir`, `report-file`, `model-file`, `summary`, `create`,
`update`, `delete`, `replace`, `read`, `total`, `destructive`, `has-changes`,
`errored`, `check-url`.

```yaml
- uses: Vydno/tf-diff-viz@v1
  id: diff
  with:
    plan: infra/tfplan

- if: steps.diff.outputs.destructive != '0'
  run: echo "::notice::${{ steps.diff.outputs.summary }}"
```

## `tf-diff-viz/aggregate`

| Input | Default | Description |
| --- | --- | --- |
| `reports-dir` | `tf-diff-viz-reports` | Every `**/tf-diff-viz.json` beneath it is merged. |
| `out-dir` | `tf-diff-viz-site` | Where the combined report is written. |
| `base-url` | | Public URL of the published directory. |
| `title` | `Terraform plan` | Heading. |
| `theme` | `terraform` | Colour theme the HTML report opens with: `terraform`, `github` or `aws`. |
| `comment` | `upsert` | `upsert` edits one sticky comment, `recreate` re-posts it at the bottom, `new` always adds one, `none` disables it. |
| `marker` | `tf-diff-viz` | Hidden marker identifying the sticky comment. Change it to run two independent reports on one pull request. |
| `expected-workspaces` | | Newline or comma separated names that must report. Missing ones are called out and fail the check. |
| `check` / `check-name` | `true` / `terraform plan` | Summary check run. |
| `fail-on` / `fail-step` | `error` / `true` | Same semantics as the report action. |
| `job-summary` | `true` | Write the combined diff to the job summary. |
| `pr-number` / `head-sha` | from the event | Required on `workflow_run`. |
| `github-token` | `github.token` | Needs `pull-requests: write` and `checks: write`. |

Outputs: `workspaces`, `summary`, `create`, `update`, `delete`, `replace`,
`total`, `destructive`, `has-changes`, `missing`, `comment-url`, `check-url`,
`out-dir`, `report-file`.

## `tf-diff-viz/discover`

| Input | Default | Description |
| --- | --- | --- |
| `config` | `.tf-diff-viz.yml` | Workspace map. |
| `mode` | `changed` | `changed` selects only affected workspaces, `all` selects everything. |
| `base-ref` / `head-ref` | pull request base / head | Refs to compare. |
| `summary` | `true` | Write the selection table to the job summary. |
| `github-token` | `github.token` | Lets the action use the API, which works with `fetch-depth: 1`. |

Outputs: `matrix` (feed to `strategy.matrix`), `include`, `workspaces`,
`all-workspaces`, `count`, `has-changes`.

> [!IMPORTANT]
> Guard the plan job with `if: needs.discover.outputs.has-changes == 'true'`.
> A matrix with an empty `include` is a workflow error, not a skipped job.

### `.tf-diff-viz.yml`

```yaml
defaults:
  watch:
    - modules/**

workspaces:
  - name: dev / eu-west-1     # optional, defaults to `dir`
    dir: envs/dev/eu-west-1   # required
    workspace: dev            # optional `terraform workspace` name
    watch:                    # optional, merged with defaults.watch
      - shared/dev/**
    region: eu-west-1         # unknown keys pass through to the matrix leg
    role_arn: arn:aws:iam::111111111111:role/terraform-plan
```

A workspace is selected when a changed file is inside `dir`, or matches one of
its `watch` globs. That is how an edit to `modules/network` fans out to every
environment that consumes it.

Renames count as changes to both the old and the new path. If the change set is
too large for the API to enumerate, or the comparison fails, every workspace is
selected rather than silently skipping one.

See [`.tf-diff-viz.example.yml`](../.tf-diff-viz.example.yml) for a fuller
example.

## The Providers tab

The Providers tab of the report is built from `configuration.provider_config` in the
plan, so it describes what the root really uses rather than what a directory
name suggests. One entry per `provider` block: the default and every alias are
listed separately, each with its registry address, version constraint, literal
settings and how many resources it owns.

This matters because a terraform root has no single cloud or region. It can hold
`aws` in one region, `aws.us` in another, `cloudflare` and a SaaS provider, plus
providers declared inside modules — all at once. Those are properties of the
provider blocks, never of the workspace.

Terraform does not mark provider blocks as sensitive, so any setting whose key
name looks like a credential (`token`, `secret`, `password`, `api_key`,
`access_key`, `client_secret`, `private*`, `auth`, `certificate`, …) is withheld
regardless of its value. Values that come from variables show their source
(`from var.region`) rather than a resolved value, because the plan does not
contain one.

If a plan carries no `configuration` block, the list is reconstructed from the
providers named on the resources and marked `inferred`; aliases and settings are
unavailable in that case.

## The Modules tab

The Modules tab lists the root's module calls and which version of each one
`terraform init` installed. The plan alone cannot say that: it records the
`source` and `version_constraint` each call is written with, never the version
that was resolved. That is in `.terraform/modules/modules.json`, so the tab
exists only when the report is given that file (`modules-json`, or `--modules`
locally), and only for that one root. Without it there is no tab, and the
report, its model and every markdown output are exactly what they were.

```yaml
  - run: terraform init -input=false
    working-directory: infra

  # The base branch's modules.json, so module versions can be compared:
  # run `terraform init` on the base branch and keep its modules.json.
  - uses: actions/checkout@v7
    with:
      ref: ${{ github.base_ref }}
      path: base
  - run: terraform init -backend=false -input=false
    working-directory: base/infra

  - uses: Vydno/tf-diff-viz@v1
    with:
      plan: infra/tfplan
      working-directory: infra
      modules-json: infra/.terraform/modules/modules.json
      base-modules-json: base/infra/.terraform/modules/modules.json
```

The tab's columns, statuses and filters, and the rules behind each, are
defined in [cli.md](cli.md#the-modules-tab); the tab's footnote states them in
the report itself.

A file given that is missing, unreadable, larger than 4 MiB, not JSON, without
a `Modules` array, with more than 100,000 entries, or with an entry that does
not look like terraform's (not an object, a `Key` that is not a string or is
over 1,024 characters, a duplicate key, a missing `Source`, a `Source` over
4,096 characters, a `Version` that is not a string or is over 256) fails the
step with a message that names the file. A key alone never fails it: an entry
whose key starts with `test.` (which `terraform init` writes for the modules of
`terraform test` runs) is left out unless the plan's configuration has a module
call at that path, and so is an entry whose key is not module call names joined
by dots; the tab says how many of each it left out (the base file's are left
out without a count). The tab lists at most 2,000 rows and says how many it
left out. `Dir`, a path on the runner, is never read into the report. The aggregate action takes the tab from each report's model and has
no input of its own.

## Comment size

GitHub rejects comments longer than 65,536 characters. The comment renderer
degrades in three steps rather than failing:

1. **full** — every changed attribute of every resource;
2. **resources** — resource headers only, no attribute rows;
3. **summary** — the workspace table and totals, pointing at the report.

The job summary uses the same renderer with a 1 MB budget, so it usually stays
at full detail even when the comment does not. Publishing the HTML report
removes the limit entirely.
