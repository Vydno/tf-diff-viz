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
| `plan` | *required* | Path to a plan, relative to the step's directory (the workspace root), not to `working-directory`. Accepts `terraform show -json` output, or a binary plan file, which is converted by calling terraform. |
| `label` | `workspace`, then `working-directory` | Display name in reports, checks and comments. |
| `slug` | derived from `label` | Filename and anchor safe id. |
| `working-directory` | | Terraform root, recorded in the report and used when calling terraform. Give it relative to the workspace root: it is recorded as written, so an absolute path puts the runner's path in the report. |
| `workspace` | | `terraform workspace` name. |
| `terraform-bin` | `terraform` | Set to `tofu` for OpenTofu. |
| `out-dir` | `tf-diff-viz-report` | Where `index.html` and `tf-diff-viz.json` are written. |
| `report-url` | | Public URL of this report, used as the check run target. |
| `site-dir` | | Also write a ready-to-sync tree here: this run's `index.html` and a metadata-only `run.json` under `runs/<scope>/<sha>/<run>/<slug>/`, plus an `index/workspaces/<slug>/` entry. See [site-layout.md](site-layout.md). Needs the commit and run id, so it fails outside a workflow, and for a pull request the event does not carry (`issue_comment`, `workflow_run`) unless `head-sha` is given. Everything in the directory gets published: it may hold only what this run wrote there and no symbolic links, or the step fails, so use a new one under `${{ runner.temp }}`. |
| `show-sensitive` | `false` | Show the values terraform marked sensitive, secrets among them, in the HTML report only (`out-dir` and `site-dir`). The model file, comment, job summary, check run, outputs and logs stay masked. Never with fork pull requests, never upload the HTML as an artifact; see [security.md](security.md#showing-sensitive-values-show-sensitive). |
| `title` | `Terraform plan` | Report and job summary heading. |
| `theme` | `github` | Colour theme the HTML report opens with: `github`, `terraform` or `aws`. The reader can switch in the page. |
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
| `pr-number` | from the event | Required on `workflow_run`. With `site-dir`, anything but a pull request number in plain digits fails the step; empty counts as not given. |
| `head-sha` | pull request head | Commit the check attaches to, and the one `site-dir` files the page under. |
| `github-token` | `github.token` | Token used for the check run. |

### Outputs

| Output | Description |
| --- | --- |
| `slug` | Filename safe id of this workspace. |
| `label` | Display name of this workspace. |
| `out-dir` | Absolute path to the report directory. |
| `report-file` | Absolute path to its `index.html`. |
| `model-file` | Absolute path to its `tf-diff-viz.json`, which the aggregate action reads. |
| `site-dir` | With `site-dir` only: that directory as an absolute path, links outside the workspace not resolved. |
| `site-path` | With `site-dir` only: this workspace's prefix in the tree, `runs/<scope>/<sha>/<run>/<slug>/`. |
| `summary` | A sentence such as `2 to add, 1 to destroy`, or `outputs only: 2` for a plan that changes no resource. Starts with `plan errored` when `errored` is `true`; see [below](#has-changes). |
| `create` | Number of resources to create. |
| `update` | Number of resources to update in place. |
| `delete` | Number of resources to destroy. |
| `replace` | Number of resources to replace. |
| `read` | Number of data sources to read. |
| `total` | Number of resources to create, update, replace, destroy or forget. Nothing else is included; see [below](#has-changes). |
| `destructive` | Number of resources to destroy or replace. |
| `has-changes` | `true` when `terraform plan -detailed-exitcode` would exit 2, also for a plan that changes only outputs; see [below](#has-changes) for the rule and its limits. |
| `errored` | `true` when terraform reported an error while planning. |
| `check-url` | URL of the check run. |

```yaml
- uses: Vydno/tf-diff-viz@v1
  id: diff
  with:
    plan: infra/tfplan

- if: steps.diff.outputs.destructive != '0'
  run: echo "::notice::${{ steps.diff.outputs.summary }}"
```

### `has-changes`

`has-changes` follows terraform's exit code, with the limits listed below: it is
`true` when `terraform plan -detailed-exitcode` would exit 2 for the plan, so an
apply can be skipped when it is `false`. `total` and the other counts are of
resources alone, so `has-changes` can be `true` with a `total` of `0`. These make
it `true`:

- a resource to create, update, replace, destroy or forget (`removed` with
  `destroy = false`);
- an output to add, change or remove, also when only its `sensitive` mark changes;
- a resource to import or to move to a new address, with nothing else to change;
- a data source that is read during apply;
- an action to invoke, and drift that a `-refresh-only` plan records in the state.

Drift that the plan does nothing about and a failing `check` do not, with one
exception for drift in the limits below.

`fail-on: changes` fails the check when `has-changes` is `true` or the plan
errored. Terraform reads a data source inside a `check` block during every apply,
so an ordinary plan of a configuration with one has changes, and
`fail-on: changes` fails it, unless `-target` (or `-exclude` on OpenTofu) leaves
the check out of the plan.
With `-refresh-only`, whether there are changes depends on the version of
terraform, and `has-changes` follows its exit code there too.

`summary`, the comment, the check run and the job summary name such a change when
no resource changes, for example `1 to import, 2 outputs to change`. A change that
the plan does not explain is called `changes outside resources`.

An errored plan gives `false`, whatever it lists: terraform exits 1 and will not
apply it. `errored` is `true`, and `summary` is `plan errored`, followed by the
changes that terraform listed, if any, as in `plan errored — 1 to change`. It
never says `no changes`.

Terraform 1.8 and later states the verdict in the plan (`applyable`), and the
action takes it from there. For an older one and for OpenTofu, which do not, it is
worked out from the list above. The limits:

- **`plan -destroy` with only data sources in the state** and no outputs:
  terraform exits 2, although it prints "No changes". On OpenTofu and terraform
  before 1.8 the plan's JSON is the same as that of a plan with nothing to do, so
  `has-changes` is `false`. From 1.8 on it is `true`, as `changes outside resources`.
- **An errored plan of terraform before 1.6** is not marked as errored in its
  JSON, so `errored` is `false`, and `has-changes` and `summary` are those of the
  changes it lists.
- **`plan -refresh-only` with an output change on terraform 1.8** gives `false`:
  terraform 1.8.5 exits 0 there, where the other versions tested exit 2.
- **An ordinary plan that holds only drift, and no `resource_changes`**: it
  covers no managed resource any more. The last ones had already been deleted
  outside terraform, and the configuration no longer creates them: they were
  removed from it, for example, or have `count = 0` or an empty `for_each`.
  Others can be left, when `-target` (or `-exclude` on OpenTofu) keeps them out
  of the plan. Terraform prints "No changes" and exits 0. On OpenTofu and
  terraform before 1.8 the plan's JSON is the same as that of a `-refresh-only`
  plan, which exits 2, apart from the timestamp. So `has-changes` is `true`,
  `fail-on: changes` fails, and `summary` names the drift, as in
  `1 drifted resource to record in the state`. From 1.8 on it is `false`, and
  `summary` is `no changes`.

## `tf-diff-viz/aggregate`

### Inputs

| Input | Default | Description |
| --- | --- | --- |
| `reports-dir` | `tf-diff-viz-reports` | Every `**/tf-diff-viz.json` beneath it is merged. |
| `out-dir` | `tf-diff-viz-site` | Where the combined report is written. |
| `base-url` | | Public URL of the published directory. |
| `workspace-url` | | Template for each workspace's own page, with `{slug}` as its only placeholder, in the path or query, e.g. `https://plans.example.com/runs/pr-12/<sha>/<run>/{slug}/index.html`. Per-workspace links in the comment, summary and check run use it; `base-url` still names the combined page. An unusable template is ignored with a warning, and two workspaces with one slug get a warning too; see [hosting.md](hosting.md#linking-it-up). |
| `title` | `Terraform plan` | Heading. |
| `theme` | `github` | Colour theme the HTML report opens with: `github`, `terraform` or `aws`. |
| `comment` | `upsert` | `upsert` edits one sticky comment, `recreate` re-posts it at the bottom, `new` always adds one, `none` disables it. |
| `marker` | `tf-diff-viz` | Hidden marker identifying the sticky comment. Two workflows with the same marker on one pull request overwrite each other's comment, so give each its own. |
| `expected-workspaces` | | Names that must report, as a JSON array or a list; see [below](#expected-workspaces). Missing ones are called out and fail the check. |
| `check` / `check-name` | `true` / `terraform plan` | Summary check run. |
| `fail-on` / `fail-step` | `error` / `true` | Same semantics as the report action. |
| `job-summary` | `true` | Write the combined diff to the job summary. |
| `pr-number` / `head-sha` | from the event | Required on `workflow_run`. Never read them from an artifact of the triggering run, see [security.md](security.md#pull-requests-from-forks). |
| `github-token` | `github.token` | Needs `pull-requests: write` and `checks: write`. |

### Outputs

| Output | Description |
| --- | --- |
| `workspaces` | Number of reports merged. |
| `summary` | A sentence such as `2 to add, 1 to destroy`, or `outputs only: 2` when no workspace changes a resource. Starts with `plan errored` when a plan errored. |
| `create` | Resources to create, over all workspaces. |
| `update` | Resources to update in place, over all workspaces. |
| `delete` | Resources to destroy, over all workspaces. |
| `replace` | Resources to replace, over all workspaces. |
| `total` | Resources to create, update, replace, destroy or forget, over all workspaces. Nothing else is included. |
| `destructive` | Resources to destroy or replace, over all workspaces. |
| `has-changes` | `true` when it is for any workspace, by [the rule of the report action](#has-changes). |
| `missing` | Names from `expected-workspaces` that did not report, joined with commas. |
| `comment-url` | URL of the pull request comment. |
| `check-url` | URL of the summary check run. |
| `out-dir` | Absolute path to the combined report directory. |
| `report-file` | Absolute path to the combined `index.html`. |

### `expected-workspaces`

Takes either form:

```yaml
# A JSON array of strings: pass the output of discover as it is.
expected-workspaces: ${{ needs.discover.outputs.selected }}

# A list separated by commas or newlines, to write by hand.
expected-workspaces: staging, production
```

`selected` is the job output that [`examples/matrix.yml`](../examples/matrix.yml)
sets from the `workspaces` output of the discover action.

A value that starts with `[` is read as JSON, and the step fails when it is not
an array of strings. Use that form for a name with a comma in it, or for a list
whose first name starts with `[`: the other form splits at every comma. Blank
strings in the array are skipped, like blank entries in a list.

The `missing` output joins the names with commas, so a name that contains one
cannot be told apart from two names there.

## `tf-diff-viz/discover`

### Inputs

| Input | Default | Description |
| --- | --- | --- |
| `config` | `.tf-diff-viz.yml` | Workspace map. |
| `mode` | `changed` | `changed` selects only affected workspaces, `all` selects everything. |
| `base-ref` / `head-ref` | pull request base / head | Refs to compare. |
| `summary` | `true` | Write the selection table to the job summary. |
| `github-token` | `github.token` | Lets the action use the API, which works with `fetch-depth: 1`. |

### Outputs

| Output | Description |
| --- | --- |
| `matrix` | For `strategy.matrix`: `{"include": [...]}`. |
| `include` | The `include` array alone, to compose a matrix of your own. |
| `workspaces` | JSON array of the selected names, for `expected-workspaces`. |
| `all-workspaces` | JSON array of every configured name, for `expected-workspaces`. |
| `count` | Number of selected workspaces. |
| `has-changes` | `true` when at least one workspace is selected. |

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
    slug: dev-eu-west-1       # optional and unique, derived from the name
    workspace: dev            # optional `terraform workspace` name
    watch:                    # optional, merged with defaults.watch
      - shared/dev/**
    region: eu-west-1         # unknown keys pass through to the matrix leg
    role_arn: arn:aws:iam::111111111111:role/terraform-plan
```

`name` may hold commas, but no line breaks or other control characters, and it
cannot be empty: leave it out to use `dir`. A `dir` that serves as the name
follows the same rule, so one with a control character is refused. A workspace at
the repository root (`dir: .`, `./` or `/`) needs a `name`.

With a `name`, the root is accepted but does not yet work with the example
workflows: `./` and `/` leave `matrix.dir` empty, and with `.` a changed file in
the root does not select it unless a `watch` glob matches
([#57](https://github.com/Vydno/tf-diff-viz/issues/57)). A repository whose only
root is at the top does not need `discover`.

Keep names to 200 characters. The aggregate action cuts longer ones, and then
lists the workspace as missing although it reported.

A workspace is selected when a changed file is inside `dir`, or matches one of
its `watch` globs. That is how an edit to `modules/network` fans out to every
environment that consumes it.

Renames count as changes to both the old and the new path. If the change set is
too large for the API to enumerate, or the comparison fails, every workspace is
selected rather than silently skipping one.

`workspace` only reaches the matrix leg as `matrix.workspace`; no action selects
it. Run `terraform workspace select` between `init` and `plan`, as
[`examples/matrix.yml`](../examples/matrix.yml) does, or the `default` workspace is
planned under that name.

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

Each output has its own limit, counted in its own unit:

| Output | GitHub's limit | Budget | Counted in |
|---|---|---|---|
| Pull request comment | 65,536 characters | 63,536 | UTF-16 code units (JavaScript string length), never fewer than the characters GitHub counts |
| Job summary | 1 MiB per step | 1,044,480 | UTF-8 bytes |
| Aggregate check run summary | 65,535 characters | 65,023 | UTF-8 bytes |
| Per-workspace check run | 65,535 characters | 65,535 summary, 65,035 text | UTF-8 bytes |

A UTF-8 byte count is never smaller than the number of characters, so a check
run fits whether GitHub counts characters or bytes.

The comment holds the full diff — every changed attribute of every resource —
when the whole comment fits: every workspace, the marker and the footer. A
larger plan gets the **summary** format. It always starts with the hidden
marker, the title, the totals, the warnings (resources destroyed or replaced,
an errored plan, workspaces that reported no plan), a sentence saying it is a
summary, and, with several workspaces, the workspace table; it ends with the
footer. In between, per workspace (errored and destroying workspaces first),
it lists what is destroyed or replaced (with the attributes that force a
replacement and Terraform's reason), the repeated changes (one line each, with
how many resources and modules share it) and the major module version changes
(old and new version, a downgrade marked as one). The first of these steps that
fits is used:

1. every list complete, and in a collapsed *All N resources* fold every change
   on one line (action and address), as many lines as fit, the same number in
   every workspace;
2. every destroyed-or-replaced list complete, the other lists as long as fits;
3. every list cut to the same length, as long as fits, down to one entry;
4. workspaces left out from the end, whole, with a line saying how many more
   have something to list, down to the totals, warnings and table alone;
5. the table cut at a row, errored and destroying workspaces first, with a line
   saying how many workspaces it leaves out and how many of those destroy or
   replace something;
6. as many whole blocks as fit, in order: only when a title, marker or list of
   missing workspaces is about as long as the limit itself.

A cut list says how many entries it leaves out. A workspace with nothing to
list gets no fold: its table row, with its report link, is enough. Every step
cuts between blocks, list entries or table rows, so no fold, code block or HTML
comment is ever left open, and the hidden marker is always whole and first (a
marker longer than the limit is refused with an error). Addresses, paths,
reasons and versions longer than 300 characters are cut, never inside a
character.

The aggregate check run's summary is the comment without its marker. The job
summary tries the full diff, then one line per change without attributes, then
the summary format, so it usually keeps the full diff even when the comment
does not. A per-workspace check run holds the workspace's full diff, else one
line per change, else as many changes as fit and how many more there are. Below
the full diff, every output says so in its own words, for example *The full
diff is too large for a comment, so this is a summary. Open the full report or
the job summary for the rest.* Publishing the HTML report removes the limits
entirely.
