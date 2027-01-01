# Contributing

Bug reports and pull requests are welcome. For anything larger than a small fix,
open an [issue](https://github.com/Vydno/tf-diff-viz/issues) first, so that the
approach is agreed before you write it. Report a vulnerability as
[SECURITY.md](SECURITY.md) says, not in an issue.

**Never attach or commit a real plan, report or state file.** They can hold
secrets. Cut the case down to made-up values, as in `fixtures/` and
[`examples/plans/`](examples/plans).

## Set up

You need git and Node: 22 from 22.12 on, 24, or 26 and later, because the test
runner supports no other. CI uses Node 24. The wider `engines` range in
`package.json` is for running the CLI. Terraform is not needed for the tests.

```bash
npm ci
npm run typecheck
npm run build   # before the tests: some of them run the built bundles
npm test
```

`node bin/tf-diff-viz.mjs examples/plans/mixed/plan.json --open` shows a report.

| Path | What it is |
| --- | --- |
| `src/core/` | reading a plan and rendering it: HTML and markdown |
| `src/actions/`, `src/discover/`, `src/gh/` | the three actions, the workspace map, GitHub's API |
| `src/cli/`, `src/browser/` | the command line and the browser bundle |
| `dist/`, `aggregate/dist/`, `discover/dist/`, `bin/` | built from `src/` and committed |
| `__tests__/`, `fixtures/` | tests and their inputs |
| `cf-worker/` | the History Worker, a package of its own |
| `examples/` | workflows, Terraform templates and example plans to copy |

## What a pull request needs

- **The bundles rebuilt.** Run `npm run build` and commit what changes. CI builds
  again and fails on a difference.
- **A test** that fails without the change.
- **Docs in the same pull request.** An input or output goes into its `action.yml`
  and into [docs/configuration.md](docs/configuration.md), and a test fails when
  one is missing there. The same test checks the links between files, and that a
  YAML snippet with one of the actions gives every required input: one with only
  part of its `with:` fails on purpose, since readers copy it. Show the whole step.
- **No new runtime dependency**, and no request from the report to anywhere.
- **Nothing that breaks `v1`.** [docs/versioning.md](docs/versioning.md) lists what
  has to stay the same.
- **A line in [CHANGELOG.md](CHANGELOG.md)** under *Unreleased*, if users will
  notice the change.

Every pull request needs a review from the owners in
[`.github/CODEOWNERS`](.github/CODEOWNERS).

Some changes need more:

- **The look of the report:** run `npm run browser-check` and `npm run xss-check`,
  which need Chrome. If the pictures in the README change, make them again on
  macOS with `npm run media -- --screenshots --readme`, which needs no ffmpeg
  ([docs/media.md](docs/media.md)).
- **The Worker:** in `cf-worker/`, with Node 22.18 or later, run `npm ci`,
  `npm run typecheck` and `npm test`.
- **The Terraform templates:** CI runs `terraform fmt`, `validate` and `test` on
  them against mocked providers.

Releases are described in [docs/releasing.md](docs/releasing.md).

## Licence

What you contribute is published under the [MIT licence](LICENSE) of this
repository.
