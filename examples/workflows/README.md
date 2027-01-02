# Workflows that publish the report

Copy one to `.github/workflows/`, after applying one of the
[storage templates](../hosting). Each plans, renders the report with
[`site-dir`](../../docs/site-layout.md), uploads the tree from the job itself,
and posts one comment that links to the pages.

| Workflow | Plans | Storage |
| --- | --- | --- |
| [r2-single-workspace.yml](r2-single-workspace.yml) | one root | R2 behind Access |
| [r2-matrix.yml](r2-matrix.yml) | a fixed list of roots, always all of them | R2 behind Access |
| [r2-monorepo.yml](r2-monorepo.yml) | the roots a pull request touches, from `.tf-diff-viz.yml` | R2 behind Access |
| [s3-single-workspace.yml](s3-single-workspace.yml) | one root | private S3 |

The R2 workflows serve both R2 templates. Lines that are optional are commented
out below a line that starts with `# OPTION` and says what to uncomment and what
to delete. With the History Worker, do that for every `# OPTION history-worker`.

What to change: the paths and names of your roots, the step that gets the
credentials for planning, and nothing in the publish step.

## S3 with several roots

Take `r2-matrix.yml` or `r2-monorepo.yml`, and these parts of
`s3-single-workspace.yml`:

1. In the `plan` job, put **two** steps in place of *Publish to R2*, in this
   order and right after the report step: the second
   `aws-actions/configure-aws-credentials` step, the one with
   `PLANS_UPLOAD_ROLE`, and *Publish to S3*. The publish step has no credentials
   of its own: without the step before it, it would upload with your planning
   role. Take the comments above each step too, in place of the R2 ones.
2. Keep `id-token: write` on the `plan` job, even if your roots do not need it to
   plan: the upload role does.
3. In the `report` job, replace `workspace-url` with the AWS console link.
4. Set the three `PLANS_*` variables from the
   [s3-private README](../hosting/s3-private/README.md#apply). Nothing uses
   `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ACCOUNT_ID` and
   `PLANS_URL` any more: delete them from the repository if you had set them.

Leave out the presigned lines. A presigned link differs for every page, so it
does not fit the one template that `workspace-url` is, and GitHub drops a job
output that holds a credential. Leave out `show-sensitive` too, as the S3
workflow does.

## Before you rely on it

- **Forks.** In a private repository, keep **Send write tokens to workflows from
  pull requests** and **Send secrets to workflows from pull requests** off:
  with either on, a fork's pull request may be able to upload to your storage or
  read it ([why](../../docs/security.md#keep-two-settings-off)). The condition
  `github.event.pull_request.head.repo.full_name == github.repository` on the
  first job, which the others depend on or repeat, only saves a run that would
  fail. A fork can delete it. For pull requests from forks, use
  [fork-safe.yml](../fork-safe.yml), which publishes nothing.
- **Dependabot.** Its pull requests pass that condition but see only Dependabot
  secrets, so the upload fails until the two R2 keys are stored there too.
- **Write access is enough to reach the keys.** Someone who can push a branch
  can change the workflow and use the upload credentials.
- **Other events.** The links and the two actions take the pull request's number
  and commit from the `pull_request` event. On any other, give both actions
  `pr-number` and `head-sha` ([why](../../docs/hosting.md#templates)), and put the
  same two values into `workspace-url` and `report-url`.
- **Two workflows on one pull request.** Both would write to the same comment, so
  one overwrites the other. Give the aggregate step of each its own
  [`marker`](../../docs/configuration.md), for example `marker: plans-network`.
- **Blocking a destroy.** Put `fail-on: destroy` on the aggregate step, and make
  its check required: a failed check that is not required blocks nothing. On the
  report step it would fail the job before the upload, unless you also set
  `fail-step: false` there.
