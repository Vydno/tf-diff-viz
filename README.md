# tf-diff-viz

Visual terraform plan diffs for GitHub Actions. Turns `terraform plan` output
into a readable HTML report, one sticky pull request comment, and check runs
that can block a merge.

## Quick start

```yaml
# .github/workflows/terraform-plan.yml
on: pull_request

permissions:
  contents: read
  pull-requests: write # the comment
  checks: write # the check runs

jobs:
  plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
        with:
          terraform_wrapper: false # required: the wrapper rewrites stdout

      # Your step that signs in to the cloud goes here.
      - run: terraform init -input=false
        working-directory: infra
      - run: terraform plan -input=false -lock=false -out=tfplan
        working-directory: infra

      # Reads the binary plan and calls `terraform show -json` for you.
      - uses: Vydno/tf-diff-viz@v1
        id: diff
        with:
          plan: infra/tfplan # from the repository root, not from working-directory
          working-directory: infra
          label: production
      - uses: Vydno/tf-diff-viz/aggregate@v1
        with:
          reports-dir: ${{ steps.diff.outputs.out-dir }}
```

That is the whole setup: no hosting, no storage bucket, no external service. The
diff is in the comment and the job summary. To keep the HTML report too, upload
it as an artifact, as
[`examples/single-workspace.yml`](examples/single-workspace.yml) does. There are
also examples for [several roots](#multiple-environments) and for
[pull requests from forks](examples/fork-safe.yml).

## What it looks like

<p align="center">
  <img src="docs/images/screenshot-mixed-changes-github-light-readme.png" alt="The Changes tab of a tf-diff-viz report" width="880">
</p>

The report has three themes, each light and dark. `theme` sets the one it opens
with, and the reader can switch in the page. Click a picture to enlarge it.

| GitHub (default) | Terraform | AWS |
| --- | --- | --- |
| <a href="docs/images/screenshot-mixed-changes-github-light-readme.png"><img src="docs/images/screenshot-mixed-changes-github-light-readme.png" alt="The same report in the GitHub theme" width="280"></a> | <a href="docs/images/screenshot-mixed-changes-terraform-light-readme.png"><img src="docs/images/screenshot-mixed-changes-terraform-light-readme.png" alt="The same report in the Terraform theme" width="280"></a> | <a href="docs/images/screenshot-mixed-changes-aws-light-readme.png"><img src="docs/images/screenshot-mixed-changes-aws-light-readme.png" alt="The same report in the AWS theme" width="280"></a> |

<details>
<summary><b>Providers tab</b> — what the root actually talks to, read from the plan</summary>
<p align="center">
  <img src="docs/images/screenshot-modules-providers-github-light-readme.png" alt="The Providers tab, listing aws, cloudflare, datadog and the alias aws.us_east_1" width="880">
</p>
</details>

## Why

A `terraform plan` in a CI log is 900 lines of monospace text where the three
lines that matter — the ones that destroy a database — look exactly like the
897 that do not.

tf-diff-viz reads the plan JSON directly, so it understands the things a naive
renderer misses:

- **`after_unknown`** — `(known after apply)` is not a removed attribute;
- **`before_sensitive` / `after_sensitive`** — values terraform marks sensitive
  are redacted *while parsing*, so they reach no file this action writes, unless
  you turn on [`show-sensitive`](docs/security.md#showing-sensitive-values-show-sensitive)
  for the HTML report;
- **`replace_paths`** — the exact attribute that forces a replacement is
  flagged inline;
- **`action_reason`** — the code terraform sends ("tainted", "cannot update",
  "no resource config") is read out in a sentence that says no more than the
  code does, never guessed from the diff;
- nested blocks, lists and maps, diffed recursively down to the leaf.

## What you get

**One sticky comment**, edited in place on every push rather than piling up.
It uses GitHub's `diff` syntax highlighting, so the change lines are coloured
without any HTML:

````markdown
### ◈ Terraform plan

**2 to add, 2 to change, 1 to replace, 1 to destroy.**

> [!WARNING]
> 2 resources will be destroyed or replaced.

```diff
@@ - delete  aws_s3_bucket.legacy_logs @@
# no configuration exists for this resource instance
- bucket = "legacy-logs-2019"

@@ ± replace  aws_launch_template.api  (destroy then create) @@
# the provider cannot update this resource in place
! image_id = "ami-old111" -> "ami-new222"  # forces replacement
+ arn = (known after apply)

@@ ~ update  module.database.aws_db_instance.primary @@
! allocated_storage = 20 -> 100
! password = (sensitive value) -> (sensitive value)
# (1 unchanged attribute hidden)
```
````

**Check runs that gate the merge.** Each workspace publishes its own check run,
so they group into a single block in the pull request. Set `fail-on: destroy`
on the aggregate step and make its check required in your branch protection
rules, and a plan that would destroy or replace something cannot be merged until
the plan changes or an administrator overrides the rule
([details](docs/security.md#blocking-a-merge-on-a-destructive-plan)).

**A self-contained HTML report** with a tab per section. *Changes* holds the plan itself,
folded by module, then resource type, then resource. *Group by* regroups it by
type, by action or not at all, and *Expand to* opens every fold down to modules,
types, resources or attributes (*Modules* closes them all). A sidebar lists the workspaces and outlines the
current one's modules and types, marking those that destroy or replace; the
outline is there even for a single workspace. A banner links the first three
destroys and replaces by address, and *Show only these* narrows the view to them.
Destroys and replaces are open on arrival when there are at most 10 of them.
Live search covers addresses and attribute values, and the counts under the
workspace title (*2 to add*, *1 to destroy*, …) filter *Changes* by action from
any tab; *1 to read* opens *Data reads*. There are deep links, three colour
themes (GitHub, the default, Terraform and AWS) and a light/dark mode. Inside a card, the rows that force
a replacement come first and values known only after apply come last. A
replacement states why and in what order, with terraform's reason code and
this tool's reading of it, and nested blocks fold under their own names. A long value (a
policy, a chart's values, a script) is shown as a line diff with numbered
lines, and unchanged runs are folded down to three lines of context. A value
that is JSON is shown formatted with its keys sorted, and the card says so;
*Copy after* gives back the original string from the plan. The card's bar switches
the page between *Unified* and *Split*, wraps long lines, and copies the
address or a link. Sensitive and unknown values are never diffed, and
unchanged attributes are listed by name only. An attribute change made the
same way to many resources, a tag added everywhere say, is listed once in a
*Repeated changes* card with a *List* button that filters to those resources,
and folded out of the cards of updates by default; an update with nothing else
to show is marked *only repeated changes*. The toggle unfolds them, and search
and print always show them. Outputs, drift and data source reads each get a
tab of their own.

*Review state* keeps track of what you have read. Every card in *Changes* has a
*Reviewed* box, each module a *Mark module reviewed* button, and the workspace
a *Mark plan reviewed* one, which asks first while a destroy or replace is still
unreviewed, as the module button does. With a search, action or *List* filter on,
these mark only the cards it shows and say how many (*Mark 3 shown
reviewed*). A repeated change's *Mark reviewed* covers the resources whose
every change is that repeated one. Counts show per group, in the outline and in
the sidebar's progress box with *Next unreviewed* and *Destructive first*, and
*Hide reviewed* drops reviewed cards from view. On the keyboard, `j`/`k` move
between cards, `[`/`]` between groups, `o` folds, `v` marks, `Shift+V` marks
the module, `n` jumps to the next unreviewed card and `/` searches; a switch in
the shortcut legend turns them off. Marks stay in the browser for that commit and
workspace, and a mark lapses when the resource's change reads differently in a
later run.

*Outputs* is a table of the root's outputs, one row each with its type,
change, size as JSON and a one-line summary, sorted largest first, by name or
by change. A changed output opens a detail that takes the value apart per
top-level key or list position, drawn with a card's rows, or shows the whole
value as a line diff of formatted JSON. The type is terraform's own when the
plan states one, and lists are compared position by position. *All* adds the
outputs the plan leaves alone, without their values, and a sensitive output
shows no type, size or value.

*Drift* lists what terraform's refresh found changed outside terraform, one
row per resource with the attributes that drifted, and says what this plan's
own changes do at the same address: *Planned change touches this* (with *See
planned change in Changes* and, where it can be shown, *back to the value
before the drift*), *Planned change does not touch these attributes*, *No
change planned for this resource*, or *Deleted outside terraform*, with or
without a create planned. A touched row says either that the planned change
also changes the drifted attribute, or, where the plan lists a whole value
above it as one change, which planned path holds it, never which part of that
value changes. It never says why a change is or is not planned: the plan does
not say, and a lifecycle setting or a provider default looks the same as a
plan that simply leaves the address alone. When `max-resources` or
`max-attributes` cut the plan short, or the aggregate step cuts a report file
past what it keeps, the row says which list was cut instead of claiming
nothing is planned. Filters by outcome, *Expand all*, `j`/`k` and `o` work as
in the other tabs, and an open row shows the drift as a card does, line diffs
included.

*Modules*, when the report is given the `.terraform/modules/modules.json`
that `terraform init` writes (`modules-json`), lists every module call with
its source, constraint and the version terraform installed, as a tree or a
flat list, with the resources changing under each. Given the same file from
the base branch too (`base-modules-json`), it says which modules changed
version or source, and a banner names major version changes. The plan alone
cannot show this: it records constraints, not resolved versions. To get the
base file, run `terraform init` on the base branch and keep its
`.terraform/modules/modules.json`:

```yaml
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

Every column and status is defined in [docs/cli.md](docs/cli.md#the-modules-tab).

*Providers* answers a question the directory name cannot: what does this root
actually talk to? A terraform root is not bound to a cloud or a region — it can
configure several providers at once, aliased or not, across different clouds and
SaaS APIs. The tab reads every `provider` block out of the plan with its
aliases, version constraints, literal settings and resource counts, so
`aws`, `aws.us` and `cloudflare` in one root show up as three distinct entries.
Settings whose key name looks like a credential are withheld.

One file, zero external requests — it works from a bucket, from an artifact, or
straight off disk. Where scripts are off or refused, it shows the whole plan on
one page with a note that says so; tabs, search, filters and review marks need the
script.

**A job summary** carrying the full diff. GitHub allows 1 MB there versus
64 KB in a comment, so the detail survives even for large plans. If a plan is
too big for a comment, the comment switches to a summary rather than failing to
post: the totals and warnings first, then what is destroyed or replaced, the
repeated changes, the major module bumps and, room allowing, every change on one
line, with a link to the full report. It says that it is a summary, and how many
entries each cut list leaves out.

## Run it locally

The same renderer works from your shell, so you can read a plan the way a
reviewer will before opening the pull request:

```bash
cd infra
tf-diff-viz --run --open
```

That plans, renders and opens a self-contained HTML file. tf-diff-viz uploads
nothing; terraform talks to your providers and state as it always does. Or render
a plan you already have:

```bash
tf-diff-viz tfplan --open
tf-diff-viz production=envs/production/tfplan staging=envs/staging/tfplan -o plan.html
```

See [docs/cli.md](docs/cli.md) for installation and the full option list.

## Multiple environments

Most repositories have more than one terraform root. The `discover` action
reads a workspace map and emits a matrix of only the environments a pull
request actually touches:

```yaml
# .tf-diff-viz.yml
defaults:
  watch:
    - modules/** # a shared module change plans every consumer

workspaces:
  - name: production
    dir: envs/production
    # Unknown keys pass through to the matrix leg, for your own credential step.
    aws_role: arn:aws:iam::222222222222:role/terraform-plan
  - name: staging
    dir: envs/staging
```

```yaml
jobs:
  discover:
    outputs:
      matrix: ${{ steps.d.outputs.matrix }}
      has-changes: ${{ steps.d.outputs.has-changes }}
    steps:
      - uses: actions/checkout@v7
      - id: d
        uses: Vydno/tf-diff-viz/discover@v1

  plan:
    needs: discover
    if: needs.discover.outputs.has-changes == 'true'
    strategy:
      fail-fast: false
      matrix: ${{ fromJSON(needs.discover.outputs.matrix) }}
    # ... plan, then run tf-diff-viz and upload the artifact

  report:
    needs: [discover, plan]
    if: always()
    # ... download artifacts, then run tf-diff-viz/aggregate
```

The full workflow is in [`examples/matrix.yml`](examples/matrix.yml). To sign in
to a cloud through OIDC, as it does, the plan job needs `id-token: write`. A
workspace that was selected but never reported — because its job failed — is
called out in the comment and fails the summary check, so a red matrix leg
cannot disappear. That takes `expected-workspaces` on the aggregate step: pass it
the `workspaces` output of `discover` as it is, a JSON array
([both forms](docs/configuration.md#expected-workspaces)).

## Hosting the report

Optional. The job summary and a build artifact already cover most teams. When
you do want a link, the action writes a directory of static files and you
publish it however you like:

| Option | Cost | Privacy |
| --- | --- | --- |
| Job summary + artifact | free | repository permissions |
| Cloudflare R2 + Access | 10 GB free, no egress fees | SSO gated |
| Private S3 | cents | AWS sign-in, or a link that expires |
| GitHub Pages | free | **public, even for private repos** |

[docs/hosting.md](docs/hosting.md) compares them. For private storage, copy a
Terraform template and a [workflow](examples/workflows) that publishes to it:

| Template | What it sets up |
| --- | --- |
| [`r2-access`](examples/hosting/r2-access) | an R2 bucket on your hostname, behind Cloudflare Access |
| [`s3-private`](examples/hosting/s3-private) | a private S3 bucket, with uploads through GitHub OIDC |
| [`r2-access-history`](examples/hosting/r2-access-history) | `r2-access` with the History Worker in front |

The [History Worker](cf-worker/README.md) is an optional add-on: a read-only
Cloudflare Worker to browse past runs by pull request and workspace. Every report
works without it, and you can add it later and keep the bucket.

For hosting of your own, tell the aggregate action where its page will be:

```yaml
- uses: Vydno/tf-diff-viz/aggregate@v1
  with:
    base-url: https://plans.example.com/pr-123
```

For a private bucket, the report action's `site-dir` writes a tree ready for
one `aws s3 sync`: a page and a metadata-only `run.json` per workspace and
run, laid out in [docs/site-layout.md](docs/site-layout.md). The aggregate
action's `workspace-url` then links each workspace to its own page. Where
only people who may see your secrets can read the pages, `show-sensitive`
unmasks sensitive values in the HTML report, and only there. The model,
comment, summary and check run stay masked. Read
[the security notes](docs/security.md#showing-sensitive-values-show-sensitive)
and the
[steps to take first](docs/hosting.md#showing-sensitive-values).

## Documentation

- [Running it locally](docs/cli.md) — the CLI, for looking at a plan before you
  push it
- [Rendering in a browser](docs/browser.md) — the renderer as an ES module for a
  page or a Web Worker
- [Configuration reference](docs/configuration.md) — every input and output of
  all three actions, plus the `.tf-diff-viz.yml` format
- [Hosting](docs/hosting.md) — R2, S3, Pages, artifact-only
- [Site layout](docs/site-layout.md) — the `site-dir` tree and its `run.json`
- [Security](docs/security.md) — sensitive value handling, permissions, fork
  pull requests, blocking merges. To report a vulnerability, see
  [SECURITY.md](SECURITY.md)
- [Versions](docs/versioning.md) — what stays the same within `v1`, and the
  [changelog](CHANGELOG.md)
- [`examples/`](examples) — runnable workflows, including the fork-safe
  `workflow_run` split, and Terraform for private report storage
- [`examples/plans/`](examples/plans) — example plans to try the report on,
  with the terraform configurations they come from
- [Screenshots and the demo clip](docs/media.md) — how they are made

## Compatibility

Terraform 0.12+ and OpenTofu (set `terraform-bin: tofu`), plan JSON format
versions 0.1 through 1.2. Runs on the `node24` action runtime.

## Development

```bash
npm ci
npm run typecheck
npm test          # unit tests plus end-to-end runs of the built bundles and CLI
npm run build     # esbuild -> dist/, aggregate/dist/, discover/dist/, bin/, browser/dist/
node scripts/preview.mjs   # render the fixtures to .preview/index.html
npm run media     # screenshots and the demo clip, into media/ (docs/media.md)
```

[CONTRIBUTING.md](CONTRIBUTING.md) says what a pull request needs.

`dist/` is generated and committed, which is how JavaScript actions are
distributed. CI rebuilds it on every pull request and fails if the committed
bundle differs from a fresh build, so the shipped code always matches the
reviewed source. `browser/dist/` is not committed; see
[docs/browser.md](docs/browser.md). How a release is made is in
[docs/releasing.md](docs/releasing.md).

## License

MIT
