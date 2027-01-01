# Hosting the HTML report

The report is a **single self-contained HTML file**: no external CSS, no CDN
script, no network calls. It opens from `file://`, from a bucket, or from
behind a proxy without any change.

You do not need hosting at all to use tf-diff-viz. Pick the cheapest option
that satisfies your privacy requirements.

| Option | Cost | Privacy | Trade-off |
| --- | --- | --- | --- |
| Job summary | free | repo permissions | 1 MB budget instead of a comment's 64 KB, but no deep links |
| Workflow artifact | free within quota | repo permissions | reviewers download a zip and open it locally |
| [Cloudflare R2 + Access](#cloudflare-r2-behind-access) | 10 GB free, no egress fees | SSO gated | needs a Cloudflare account |
| [The same, with run history](#cloudflare-r2-behind-access) | the same | SSO gated | also a Worker to deploy |
| [Private S3](#private-s3) | cents | AWS sign-in, or link-holder | a link without a sign-in lasts 12 hours at most |
| S3 + CloudFront signed cookies | cents | proper auth | the most setup, no template |
| [GitHub Pages](#github-pages) | free | **public, always** | fine for public repos, unusable for private infra |
| Azure Blob `$web` / GCS bucket | cents | IAM or link | same shape as S3, no template |

## No hosting

The default already covers most teams:

- the job summary carries the full diff (1 MB), and it is private;
- `actions/upload-artifact` keeps the HTML for as long as you configure.

```yaml
- uses: actions/upload-artifact@v7
  with:
    name: terraform-plan-report
    path: tf-diff-viz-site
    retention-days: 14
```

## Templates

For private storage, copy two things instead of following a guide:

1. a Terraform template from [`examples/hosting/`](../examples/hosting): the
   bucket, who may read it, when reports expire, and the credentials to upload
   with;
2. a workflow from [`examples/workflows/`](../examples/workflows): one root, a
   matrix, or a monorepo.

The workflows upload the tree that the report action's `site-dir` writes: one
path per pull request, commit, run attempt and workspace, laid out in
[site-layout.md](site-layout.md). No run overwrites another. Within a run, two
workspaces must not share a [slug](site-layout.md#one-slug-per-workspace).

In a workflow of your own, keep three things from them:

- **`site-dir` under `runner.temp`,** a new one in every job. Everything in it is
  published, so the action refuses a directory that holds
  [anything but this run's own pages](site-layout.md#what-may-be-in-site-dir).
- **The upload right after the report step,** from that step's `site-dir` output
  and with `--no-follow-symlinks`. The action cannot see what is added after it
  ([security.md](security.md#showing-sensitive-values-show-sensitive)).
- **The commit.** For a pull request that the event does not carry
  (`issue_comment`, `workflow_run`, `workflow_dispatch`), give the report action
  `head-sha`, and `pr-number` where the event has no number. With a number and
  no commit it fails.

Private storage hides the HTML pages, not the plan. The workflows also put the
masked plan in the pull request comment, the job summary and the check runs, a
matrix keeps it as an artifact, and `terraform plan` prints its own output to the
job log. In a public repository everyone can read those, with the ARNs, account
IDs and resource names in them, however private the bucket is.

## Cloudflare R2 behind Access

The cheapest option with real privacy. R2 charges nothing for egress, and
Cloudflare Access puts your identity provider in front of the pages: reviewers
sign in with your existing SSO, anyone else gets a login page. The free Access
tier covers up to 50 users.

- [`r2-access`](../examples/hosting/r2-access) serves the bucket on your
  hostname. Every link in the comment opens one report.
- [`r2-access-history`](../examples/hosting/r2-access-history) puts the
  read-only [History Worker](../cf-worker/README.md) in front instead, to browse
  past runs. Its links also survive a
  [partial re-run](site-layout.md#re-run-attempts). You can move to it later and
  keep the bucket. The template gives the Worker a hostname of its own; it can
  also live [under a path](../cf-worker/README.md#under-a-path) of another site.

## Showing sensitive values

If the bucket can be read only by people who may see your secrets anyway, say a
DevOps group behind Cloudflare Access, the report can show the values terraform
marks sensitive. No template turns this on. Read
[security.md](security.md#showing-sensitive-values-show-sensitive), then go in
this order:

1. Apply one of the R2 templates, and check that a stranger is refused.
2. Treat the right to edit the Access policy, and the upload token, as access to
   the secrets: the token can read every page.
3. Consider fewer `retention_days`, so old secrets do not pile up.
4. With the History Worker, leave `REPORT_SANDBOX` at `strict`
   ([why](../cf-worker/README.md#review-marks-and-the-report-frame)).
5. Uncomment `show-sensitive` in the workflow.

The R2 workflows already keep unmasked HTML out of GitHub: each job sends its
pages straight from the runner to the bucket, and a matrix leg's only artifact is
its masked `tf-diff-viz.json`. Never add `out-dir` or `site-dir` to it. A run from
a fork gets no keys by default. In a private repository, two settings can change
that: [keep them off](security.md#keep-two-settings-off).

## Private S3

[`s3-private`](../examples/hosting/s3-private) is for teams without Cloudflare.
The bucket has no public access, and the workflow uploads through GitHub OIDC
with no stored key. The comment links to the object in the AWS console, for
people who can sign in to the account.

A presigned link needs no sign-in, but it is a bearer token, and one signed by a
role dies with the role's session, 12 hours at most. The template's README
[compares the two](../examples/hosting/s3-private/README.md#which-link-to-put-in-the-comment).

## GitHub Pages

> [!WARNING]
> GitHub Pages sites are **public even when the repository is private**, unless
> you are on GitHub Enterprise Cloud with private Pages enabled. A terraform
> plan contains ARNs, account ids, security group rules, bucket names and user
> data scripts. Do not publish infrastructure plans to Pages from a private
> repository.

For public repositories, or demo repositories, publish each pull request under
its own prefix:

```yaml
- uses: actions/checkout@v7
  with:
    ref: gh-pages
    path: pages

- name: Publish
  id: publish
  run: |
    DIR="pr-${{ github.event.pull_request.number }}"
    rm -rf "pages/$DIR"
    mkdir -p "pages/$DIR"
    cp -r tf-diff-viz-site/. "pages/$DIR/"
    cd pages
    git config user.name  "github-actions[bot]"
    git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
    git add -A
    git commit -m "plan report for PR #${{ github.event.pull_request.number }}" || exit 0
    git push
    echo "url=https://${{ github.repository_owner }}.github.io/${{ github.event.repository.name }}/$DIR" >> "$GITHUB_OUTPUT"
```

Add a cleanup workflow so closed pull requests do not accumulate:

```yaml
on:
  pull_request:
    types: [closed]

jobs:
  cleanup:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v7
        with:
          ref: gh-pages
      - run: |
          git rm -r --ignore-unmatch "pr-${{ github.event.pull_request.number }}"
          git config user.name  "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git commit -m "clean up PR #${{ github.event.pull_request.number }}" || exit 0
          git push
```

Every Pages site of one owner shares the origin `<owner>.github.io`, and with it
the browser storage that holds review marks, so any of them can read or change
those marks; see [security.md](security.md#review-marks-stay-in-the-browser).

## Linking it up

The templates' workflows already do this. For hosting of your own, tell the
aggregate action the URL its `out-dir` will have, and publish it there after:

```yaml
- uses: Vydno/tf-diff-viz/aggregate@v1
  with:
    base-url: https://plans.example.com/pr-123/456789
```

The comment table then links each workspace to
`<base-url>/index.html#<slug>`, and the check run's "Details" button opens the
report directly. A query string is dropped from `base-url`, so a presigned URL
does not work there.

If every workspace has a page of its own, such as the report action's
`site-dir` tree, give `workspace-url` instead or as well. It is a template with
`{slug}` as its only placeholder. Per-workspace links in the comment, the
summary and the check run then use it, and `base-url` still names the combined
page:

```yaml
- uses: Vydno/tf-diff-viz/aggregate@v1
  with:
    workspace-url: https://plans.example.com/runs/pr-123/<sha>/<run>/{slug}/index.html
```

`{slug}` must be in the path or the query, and still be there once the browser
has resolved any `..`. One in the fragment alone is not enough: every
workspace would get the same page. A template that breaks this is ignored with
a warning, and so is one that is not an `http(s)` URL without credentials or
that holds any other `{...}`.
