# Changelog

Versions follow [semantic versioning](https://semver.org); `docs/versioning.md`
says what that covers here. The section of a version is published as the notes
of its release, so links in it have to be absolute.

## Unreleased

On `main`, and not in a release yet. The pull request that makes a release moves
these entries to its version.

- **History Worker** (#17): an optional, read-only Cloudflare Worker that browses
  the reports in an R2 bucket by run, pull request and workspace. With `BASE_PATH`
  (#66) it can be under a path of another site, such as `/live`, and
  `/workspace/<slug>/latest` (#67) always opens a workspace's newest report.
  `HOME_URL` (#77) adds a link back to that other site to the header.
- **Binary plans with `working-directory`** (#51): `plan` is relative to the
  step's directory, as documented. Terraform looked for it below
  `working-directory`, so the documented workflows failed.
- **Screenshots and a demo clip** (#35): every tab of the example plans in each
  theme, light and dark, attached to each release.
- **Workspace names with a comma** (#53): `expected-workspaces` also takes a JSON
  array, so the output of `discover` is passed as it is, and the examples do so.
  A list written by hand whose first name starts with `[` now has to be JSON.
  `discover` refuses a name that is empty or holds a control character: `name: ""`
  used to fall back to `dir` and is now an error, and a workspace at the
  repository root (`dir: .`, `./` or `/`) needs a `name`.
- **Storage templates** (#23): Terraform for a private bucket to keep reports in,
  on Cloudflare R2 behind Access or on S3, with example workflows.
- **Reports without scripts** (#39): with scripts off, or refused by a policy, a
  report shows the whole plan and a note. It showed an empty page before.
- **No local paths in CLI reports** (#38): the report and the `--json` model name
  the plan's directory relative to the one the CLI runs in, or not at all. They
  held its absolute path before, and still do, without the first slash, when the
  CLI runs in `/`.
- **`has-changes` follows terraform's exit code** (#61), with the limits that
  `docs/configuration.md` lists: it is `true` when
  `terraform plan -detailed-exitcode` exits 2, and so is what `fail-on: changes`
  fails on. Plans that only change outputs, import, move, read a data source
  during apply, invoke an action or record drift (`-refresh-only`) gave `false`
  and `no changes`; the summary, comment, check run and report now say what they
  do. An errored plan gives `false`. `total` and the other counts are still of
  resources alone, and `fail-on: destroy` is unchanged.
- **Errored plans say so** (#61): `summary`, the comment, the job summary, the
  check run, the log, the report and the CLI say `plan errored`, with the changes
  that terraform listed, if any. They said `no changes` when it listed none.
- **Plans without resources** (#61): a plan with only outputs, or a
  `-refresh-only` one, is read. It was refused for having no `resource_changes`.
- **Shorter pages in the History Worker** (#80): 20 runs on a workspace's page
  instead of 25, and 40 workspace reports on a pull request's instead of 50. Every
  page but `/` now makes fewer than 50 subrequests.
- **R2 templates** (#74): the lifecycle rules are in the order R2 returns, so a
  plan after the first apply shows no change, and nothing says any more that
  Terraform switches a public `r2.dev` address off again. Check it in the dashboard.

## 1.0.0

The first release: terraform and OpenTofu plans as a readable diff, in the pull
request and as an HTML report, without a service to host or sign up for.

### Actions

- `Vydno/tf-diff-viz` turns one plan, binary or JSON, into an HTML report, a job
  summary and a check run. `fail-on` decides whether an error, a destroy or any
  change fails the check, so a branch rule can hold the merge.
- `Vydno/tf-diff-viz/aggregate` merges the reports of a matrix into one page, one
  pull request comment that is edited in place, and one check run. A workspace
  that should have reported and did not is named and fails the check.
- `Vydno/tf-diff-viz/discover` reads a workspace map and gives a matrix of the
  workspaces a pull request touches.
- A plan too large for a comment is summarised, destroys and replaces first, and
  the comment says what it leaves out.

### Report

- One self-contained HTML file that makes no requests, with GitHub, Terraform and
  AWS themes, each light and dark.
- *Changes*, folded by module, type and resource, with search, filters by action,
  the attribute that forces a replacement and terraform's reason for it, line
  diffs of long values, and a change made the same way to many resources listed
  once.
- *Outputs*, compared key by key; *Drift*, with what the plan does about each
  drifted resource; *Data reads*; *Providers*, with aliases and version
  constraints.
- *Modules*, when given the `modules.json` of `terraform init`: sources and
  installed versions, compared with the base branch's, major changes marked.
- Review marks per resource and module, with progress and keyboard shortcuts, kept
  in the reader's browser.

### Private hosting

- `site-dir` writes a tree ready to sync to a bucket, one path per run and
  workspace, and `workspace-url` links each workspace to its own page.
- `show-sensitive` shows sensitive values in the HTML report, for reports behind
  an access policy. It is off unless set.

### Command line and browser

- `tf-diff-viz` renders the same report locally, from saved plans or by running
  `terraform plan` itself.
- The renderer as one ES module for a page or a Web Worker, attached to the
  release.
- Example plans to try the report on, attached to the release together with their
  reports. The terraform configurations they come from are in the repository.

### Security

- Values terraform marks as sensitive are dropped while the plan is parsed, so
  they reach no file or comment this tool writes, except the HTML report when
  `show-sensitive` is turned on.
- No runtime dependencies. The committed bundles are rebuilt from source and
  compared on every pull request.
