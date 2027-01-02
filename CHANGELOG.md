# Changelog

Versions follow [semantic versioning](https://semver.org); `docs/versioning.md`
says what that covers here. The section of a version is published as the notes
of its release, so links in it have to be absolute.

## Unreleased

Nothing yet. What is on `main` and not in a release is listed here; the pull
request that makes a release moves the entries to its version.

## 1.0.0

The first release: terraform and OpenTofu plans as a readable diff, in the pull
request and as an HTML report, without a service to host or sign up for.

### Actions

- `Vydno/tf-diff-viz` turns one plan, binary or JSON, into an HTML report, a job
  summary and a check run. `fail-on` decides whether an error, a destroy or any
  change fails the check, so a branch rule can hold the merge.
- `has-changes` follows the exit code of `terraform plan -detailed-exitcode`, so it
  is `true` for a plan that only changes outputs, imports or moves too. The few
  exceptions are listed in
  [configuration.md](https://github.com/Vydno/tf-diff-viz/blob/v1.0.0/docs/configuration.md#has-changes).
  The counts are of resources alone.
- A plan that errored says so everywhere, with the changes terraform listed, if any.
- `Vydno/tf-diff-viz/aggregate` merges the reports of a matrix into one page, one
  pull request comment that is edited in place, and one check run. A workspace
  that should have reported and did not is named and fails the check.
  `expected-workspaces` takes the output of `discover` as it is.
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
- With scripts off, or refused by a policy, the page shows the whole plan and a
  note.
- Review marks per resource and module, with progress and keyboard shortcuts, kept
  in the reader's browser.

### Private hosting

- `site-dir` writes a tree ready to sync to a bucket, one path per run and
  workspace, and `workspace-url` links each workspace to its own page.
- Terraform templates for a private bucket, on Cloudflare R2 behind Access or on
  S3, with example workflows.
- The History Worker, an optional, read-only Cloudflare Worker that browses the
  reports in an R2 bucket by run, pull request and workspace, on a hostname of its
  own or under a path of another site. Its `/workspace/<slug>/latest` always opens a
  workspace's newest report.
- `show-sensitive` shows sensitive values in the HTML report, for reports behind
  an access policy. It is off unless set.

### Command line and browser

- `tf-diff-viz` renders the same report locally, from saved plans or by running
  `terraform plan` itself. It names the plan's directory relative to the one it runs
  in, so a report does not hold a path of your machine, unless it runs in `/`.
- The renderer as one ES module for a page or a Web Worker, attached to the
  release.
- Example plans to try the report on, attached to the release together with their
  reports. The terraform configurations they come from are in the repository.
- Screenshots of every tab in each theme, and a demo clip, attached to the release.

### Security

- Values terraform marks as sensitive are dropped while the plan is parsed, so
  they reach no file or comment this tool writes, except the HTML report when
  `show-sensitive` is turned on.
- No runtime dependencies. The committed bundles are rebuilt from source and
  compared on every pull request.
