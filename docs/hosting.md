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

Point `plans.example.com` at the bucket with a custom domain, then add a
Cloudflare Access policy for that hostname. Reviewers authenticate with your
existing SSO; anyone else gets a login page.

> [!NOTE]
> This recipe is for opening reports by link. The run browser in
> [`cf-worker/`](../cf-worker/README.md) does not list its `pr-<n>/<run_id>/`
> keys. For run history, upload the report action's `site-dir` tree instead, as
> in [step 2 of its README](../cf-worker/README.md#2-give-the-workflow-a-token-that-can-write).
> History does not need `show-sensitive`.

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
