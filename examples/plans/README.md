# Example plans

Plans of a small invented platform, made to show what a report looks like: for
the demo, the screenshots and the docs. The files in `fixtures/` are test inputs
made to break things; these are not.

| Plan | What it shows |
| --- | --- |
| [`mixed`](mixed) | Create, update, replace and destroy in one plan. A new `CostCenter` default tag is a *repeated change* on 30 resources. Two replacements with the attribute that forces them, a moved bucket, a rotated password (sensitive), and line diffs of an IAM policy, a container definition and a start-up script. |
| [`modules`](modules) | AWS in two regions, Cloudflare and Datadog. Registry, git and local modules, some nested, with `modules.json` and `base-modules.json` for the *Modules* tab: a major version change, a changed git ref, a module added and one removed. |
| [`drift`](drift) | Eight objects changed outside terraform. The plan puts some back (an SSH rule, a widened IAM policy, a queue timeout), sets one to a third value, leaves two alone and creates a deleted parameter again. |
| [`outputs`](outputs) | Outputs that change, appear and go away: sensitive ones, one known only after apply, two known in part, a large object and lists. |
| [`large`](large) | 1,890 resources in 126 instances of one module, 1,776 of them changing. Kept as `plan.json.gz`: 7 MB of JSON packs to about 200 KB. |
| [`no-changes`](no-changes) | Six resources and nothing to do. |

Render one, from the root of the repository:

```bash
node bin/tf-diff-viz.mjs examples/plans/mixed/plan.json --open

node bin/tf-diff-viz.mjs examples/plans/modules/plan.json --open \
  --modules examples/plans/modules/modules.json \
  --base-modules examples/plans/modules/base-modules.json

gunzip -c examples/plans/large/plan.json.gz > /tmp/large.json
node bin/tf-diff-viz.mjs large=/tmp/large.json --open
```

## What is in a directory

- `config/`: the terraform configuration that was planned, with its
  `.terraform.lock.hcl`.
- `base/`: the files that differ on the base branch, over a copy of `config/`.
  The prior state comes from it.
- `plan.json`: `terraform show -json` of the plan.
- `drift/cloud.json`: the edits made outside terraform.
- `modules/module-sources/`: the modules that example downloads, one directory
  per version.

## How they are made

```bash
node scripts/example-plans/generate.mjs              # every plan
node scripts/example-plans/generate.mjs drift mixed  # only these
node scripts/example-plans/generate.mjs --check      # write nothing, fail on a difference
```

It needs git, terraform 1.17.2 (`TERRAFORM=/path/to/terraform` names another
binary than the one on the `PATH`) and the public provider registry. Provider
versions are pinned by the lock files: aws 6.75.0, cloudflare 5.30.0, datadog
4.35.0. To move to newer ones, delete the lock files and run the script.

There is no cloud account behind any of this, nothing is ever applied, and no
credentials are used. Terraform runs with an environment built from nothing, an
empty `HOME` and made-up keys, and the providers' calls go to a server the
script starts on 127.0.0.1. The configurations have no `skip_*` settings for
that reason, so do not run terraform in them by hand with real credentials.

**The changes are terraform's.** Every plan is a real `terraform plan` with the
real providers. What is made up is the state it compares with:

1. The base configuration is planned on an empty state.
2. The script writes the state that plan would have left, filling in what only
   the cloud knows (ids, ARNs, a few defaults) with values made from each
   resource's address (`scripts/example-plans/state.mjs`).
3. It plans the base again on that state, and repeats until terraform finds
   nothing to change. Then it plans `config/` on it, with `-refresh=false`.

**The drift is terraform's too.** For `drift` alone the plan refreshes. The
script's server answers the AWS provider's read calls from the state, first as
it is, until a refresh finds no drift, then with the edits of `cloud.json`. The
`resource_drift` in the plan is what the provider then found.

**Three things are changed in the printed JSON**, because they differ from run
to run: `timestamp` is set to a fixed time, and two lists that terraform prints
in any order are sorted, `relevant_attributes` and the `child_modules` of nested
modules. The rest is byte for byte what terraform printed, so a second run gives
the same files. Another terraform or provider version may not: new attributes
appear in the plan.

## Names and values

All invented. Hosts are under `.example`, `example.com` and `example.net`, public
addresses come from the documentation ranges (192.0.2.0/24, 198.51.100.0/24,
203.0.113.0/24), the account is `123456789012`, the one in AWS's own
documentation, and every password is some form of `not-a-real-secret`.
`__tests__/example-plans.test.ts` checks the plans for this and for what each
one is meant to show.

## Licence

MIT, the same as the repository: see [LICENSE](../../LICENSE). This covers the
plans, the configurations and the module sources.
