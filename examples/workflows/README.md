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

The R2 workflows serve both R2 templates. With the History Worker, switch
`workspace-url` (and `report-url`, where there is one) to the `/view/` form in
the comment next to it.

For S3 with several roots, take an R2 workflow and replace its publish step and
`workspace-url` with the ones from `s3-single-workspace.yml`. Use the console
link there. A presigned link differs for every page, so it does not fit the one
template that `workspace-url` is, and GitHub drops a job output that holds a
credential.

What to change: the paths and names of your roots, the step that gets the
credentials for planning, and nothing in the publish step.

- **Forks.** The first job runs only if
  `github.event.pull_request.head.repo.full_name == github.repository`, and
  the others depend on it or repeat the condition. For pull requests from
  forks, use [fork-safe.yml](../fork-safe.yml), which publishes nothing.
- **Dependabot.** Its pull requests pass that condition but see only Dependabot
  secrets, so the upload fails until the two R2 keys are stored there too.
- **Write access is enough to reach the keys.** Someone who can push a branch
  can change the workflow and use the upload credentials.
- **Other events.** The links and the two actions take the pull request's number
  and commit from the `pull_request` event. On any other, give both actions
  `pr-number` and `head-sha` ([why](../../docs/hosting.md#templates)), and put the
  same two values into `workspace-url` and `report-url`.
- **Blocking a destroy.** Put `fail-on: destroy` on the aggregate step. On the
  report step it would fail the job before the upload.
