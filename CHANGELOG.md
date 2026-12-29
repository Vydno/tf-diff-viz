# Changelog

Versions follow [semantic versioning](https://semver.org); `docs/versioning.md`
says what that covers here. The section of a version is published as the notes
of its release, so links in it have to be absolute.

## Unreleased

Pending merge. Each entry moves to the version it ships in once its pull
request is merged.

- **Private hosting** (#18): `show-sensitive` shows sensitive values in the HTML
  report only, for reports behind an access policy; `site-dir` writes a tree
  ready to sync to a bucket, one path per run and workspace; `workspace-url`
  links each workspace to its own page.
- **History Worker** (#17): an optional, read-only Cloudflare Worker that browses
  the reports in an R2 bucket by run, pull request and workspace.
- **Browser bundle** (#32): the renderer as one ES module for a page or a Web
  Worker, attached to each release.
- **Storage templates** (#23): Terraform for a private bucket to keep reports in,
  on Cloudflare R2 behind Access or on S3, with example workflows.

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

### Command line

- `tf-diff-viz` renders the same report locally, from saved plans or by running
  `terraform plan` itself.

### Security

- Values terraform marks as sensitive are dropped while the plan is parsed, so
  they reach no file or comment this tool writes.
- No runtime dependencies. The committed bundles are rebuilt from source and
  compared on every pull request.
