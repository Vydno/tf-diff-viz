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
| Cloudflare R2 + Access | 10 GB free, no egress fees | SSO gated | needs a Cloudflare account |
| Private S3 + presigned URL | cents | link-holder | the link is a bearer token, and it expires |
| S3 + CloudFront signed cookies | cents | proper auth | the most setup |
| GitHub Pages | free | **public, always** | fine for public repos, unusable for private infra |
| Azure Blob `$web` / GCS bucket | cents | IAM or link | same shape as the S3 recipe |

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

## Cloudflare R2

Cheapest option with real privacy: R2 charges nothing for egress, and
Cloudflare Access puts your identity provider in front of the bucket. The free
Access tier covers up to 50 users.

```yaml
- name: Publish to R2
  id: publish
  env:
    AWS_ACCESS_KEY_ID: ${{ secrets.R2_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.R2_SECRET_ACCESS_KEY }}
    AWS_DEFAULT_REGION: auto
    ENDPOINT: https://${{ secrets.R2_ACCOUNT_ID }}.r2.cloudflarestorage.com
  run: |
    KEY="pr-${{ github.event.pull_request.number }}/${{ github.run_id }}"
    aws s3 sync tf-diff-viz-site "s3://${{ vars.R2_BUCKET }}/$KEY" \
      --endpoint-url "$ENDPOINT" --only-show-errors
    echo "url=https://plans.example.com/$KEY" >> "$GITHUB_OUTPUT"

- uses: Vydno/tf-diff-viz/aggregate@v1
  with:
    base-url: ${{ steps.publish.outputs.url }}
```

> [!NOTE]
> This recipe is for opening reports by link. The run browser in
> [`cf-worker/`](../cf-worker/README.md) does not list its `pr-<n>/<run_id>/`
> keys. For run history, upload the report action's `site-dir` tree instead, as
> in [step 2 of its README](../cf-worker/README.md#2-give-the-workflow-a-token-that-can-write).
> History does not need `show-sensitive`.

Point `plans.example.com` at the bucket with a custom domain, then add a
Cloudflare Access policy for that hostname. Reviewers authenticate with your
existing SSO; anyone else gets a login page.

## Cloudflare R2 behind Access, with sensitive values shown

If the bucket can be read only by people who may see your secrets anyway, say
a DevOps group behind Cloudflare Access, the report can show the values
terraform marks sensitive. Read
[security.md](security.md#showing-sensitive-values-show-sensitive) before you
turn it on.

The workflow keeps unmasked HTML out of GitHub entirely:

- Each matrix leg runs the report action with `show-sensitive: true` and
  `site-dir`, then syncs that tree straight from the runner to the bucket.
- The only thing a leg uploads as an artifact is its masked
  `tf-diff-viz.json`, never `out-dir` or `site-dir`.
- The last job downloads those models and runs the aggregate action with
  `workspace-url`. It posts one pull request comment with a link per
  workspace to its own page in the bucket.

```yaml
name: terraform plan

on:
  pull_request:

permissions:
  contents: read

jobs:
  discover:
    # Never show a fork's secrets, nor give its code your cloud and R2 keys.
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    outputs:
      matrix: ${{ steps.discover.outputs.matrix }}
      has-changes: ${{ steps.discover.outputs.has-changes }}
      selected: ${{ steps.discover.outputs.workspaces }}
    steps:
      - uses: actions/checkout@v7
      - id: discover
        uses: Vydno/tf-diff-viz/discover@v1

  plan:
    name: plan ${{ matrix.name }}
    needs: discover
    if: needs.discover.outputs.has-changes == 'true'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      checks: write
      id-token: write
    strategy:
      fail-fast: false
      matrix: ${{ fromJSON(needs.discover.outputs.matrix) }}
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: ${{ matrix.aws_role }}
          aws-region: ${{ matrix.aws_region }}
      - uses: hashicorp/setup-terraform@v4
        with:
          terraform_wrapper: false
      - run: terraform init -input=false && terraform plan -input=false -lock=false -out=tfplan
        working-directory: ${{ matrix.dir }}

      - id: report
        uses: Vydno/tf-diff-viz@v1
        with:
          plan: ${{ matrix.dir }}/tfplan
          working-directory: ${{ matrix.dir }}
          label: ${{ matrix.name }}
          slug: ${{ matrix.slug }}
          show-sensitive: true
          # Not in the checkout: everything in this directory is published.
          site-dir: ${{ runner.temp }}/tf-diff-viz-bucket

      # The R2 keys come after terraform, so the plan never runs with them.
      # The role's session token and region are still in the environment and
      # would be sent to R2 with its keys, so this step blanks them.
      - name: Publish to R2
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.R2_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.R2_SECRET_ACCESS_KEY }}
          AWS_SESSION_TOKEN: ""
          AWS_REGION: auto
          AWS_DEFAULT_REGION: auto
          ENDPOINT: https://${{ secrets.R2_ACCOUNT_ID }}.r2.cloudflarestorage.com
          SITE_DIR: ${{ steps.report.outputs.site-dir }}
        run: |
          aws s3 sync "$SITE_DIR" "s3://${{ vars.R2_BUCKET }}/" \
            --no-follow-symlinks --endpoint-url "$ENDPOINT" --only-show-errors

      # The masked model only. Never upload out-dir or site-dir here.
      - uses: actions/upload-artifact@v7
        with:
          name: tf-diff-viz-${{ matrix.slug }}
          path: ${{ steps.report.outputs.model-file }}
          retention-days: 7
          if-no-files-found: error

  report:
    name: comment
    needs: [discover, plan]
    if: always() && needs.discover.outputs.has-changes == 'true'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
      checks: write
    steps:
      - uses: actions/download-artifact@v8
        with:
          path: tf-diff-viz-reports
          pattern: tf-diff-viz-*
      - uses: Vydno/tf-diff-viz/aggregate@v1
        with:
          reports-dir: tf-diff-viz-reports
          expected-workspaces: ${{ join(fromJSON(needs.discover.outputs.selected), ',') }}
          workspace-url: https://plans.example.com/runs/pr-${{ github.event.pull_request.number }}/${{ github.event.pull_request.head.sha }}/${{ github.run_id }}-${{ github.run_attempt }}/{slug}/index.html
```

The tree each leg syncs is laid out in [site-layout.md](site-layout.md): one
path per pull request, commit, run attempt and workspace. So no run overwrites
another, and `index/workspaces/<slug>/` lists every run of a workspace, newest
first. Two workspaces of one run do overwrite each other if their labels make
the same slug (`Prod_EU` and `prod-eu`), so keep the slugs apart; the
aggregate action warns when they are not
([details](site-layout.md#one-slug-per-workspace)). The Cloudflare Worker in
[`cf-worker/`](../cf-worker/README.md)
can serve this layout and browse the run history behind the same Access
policy.

The step uploads everything in `site-dir`, whoever put it there. Keep it under
`runner.temp`, which is empty when a job starts. A directory in the checkout
can hold files the pull request committed. The action walks the whole
directory and refuses it if it holds anything but this run's own pages, or any
symbolic link ([details](site-layout.md#what-may-be-in-site-dir)). It cannot see
what is added after it, so keep this step right behind it, and keep
`--no-follow-symlinks`.

On an event that does not carry the pull request (`issue_comment`,
`workflow_run`, `workflow_dispatch`), give the report action `head-sha`, and
`pr-number` where the event has no number. Without the commit it fails.

Set up Cloudflare like this:

- **Keep the bucket private.** Leave its public `r2.dev` URL disabled, and
  reach it only through a custom domain (`plans.example.com` above) that a
  Cloudflare Access application covers. A public `r2.dev` URL would bypass
  Access.
- **Let only the right group in.** The Access policy is what keeps the
  secrets in the pages private. Allow only the group that may see them, and
  treat the right to edit the policy as access to the secrets.
- **Give CI one key for one bucket.** Make the R2 API token for this workflow
  Object Read & Write on this bucket alone. Anyone who holds it can read every
  page.
- **Expire old runs.** An R2 lifecycle rule on `runs/` and `index/`, for
  example 30 days, stops old secrets piling up. Shorter is safer. Use the
  same number of days for both: they
  [expire together](site-layout.md#expiry).

One caveat about reruns. "Re-run failed jobs" raises `github.run_attempt` for
the whole run but leaves the legs that passed alone, so their pages stay under
the previous attempt and the comment's links to them break. Re-run all jobs
instead, or point `workspace-url` at the Worker's `/view/` pages, which link to
the attempt that has the page. See
[site-layout.md](site-layout.md#re-run-attempts).

## Private S3 with a presigned URL

Simplest thing that stays out of the public internet, with two real caveats.

```yaml
- name: Publish to S3
  id: publish
  run: |
    KEY="pr-${{ github.event.pull_request.number }}/${{ github.run_id }}"
    aws s3 sync tf-diff-viz-site "s3://$BUCKET/$KEY" --only-show-errors
    URL=$(aws s3 presign "s3://$BUCKET/$KEY/index.html" --expires-in 43200)
    echo "url=$URL" >> "$GITHUB_OUTPUT"
  env:
    BUCKET: ${{ vars.PLAN_REPORTS_BUCKET }}
```

> [!IMPORTANT]
> A presigned URL is a bearer token. Posting it in a comment on a public
> repository grants the report to anyone who reads that comment. Use this only
> on private repositories, or use R2 + Access instead.

> [!NOTE]
> When the job assumes a role through OIDC, the presigned URL dies with the
> credentials that signed it — typically one hour, and never longer than the
> role's `max-session-duration`. `--expires-in 604800` will silently produce a
> URL that stops working after the session ends. For durable links, use
> CloudFront with signed cookies, or a long-lived IAM user restricted to
> `s3:GetObject` on that one prefix.

Lifecycle rule to keep the bucket from growing forever:

```json
{
  "Rules": [
    {
      "ID": "expire-plan-reports",
      "Status": "Enabled",
      "Filter": { "Prefix": "pr-" },
      "Expiration": { "Days": 30 }
    }
  ]
}
```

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

Whatever you choose, hand the public URL to the aggregate action:

```yaml
- uses: Vydno/tf-diff-viz/aggregate@v1
  with:
    base-url: https://plans.example.com/pr-123/456789
```

The comment table then links each workspace to
`<base-url>/index.html#<slug>`, and the check run's "Details" button opens the
report directly.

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
