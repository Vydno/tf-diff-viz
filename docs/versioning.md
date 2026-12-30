# Versions

`v1` is a tag that moves to every new `1.x.y` release. `v1.2.3` never moves. Use
`@v1` to get fixes without editing workflows, `@v1.2.3` to choose when to update,
or the full commit SHA if your policy asks for one.

Use the same version for all three actions in a workflow. The aggregate action
skips a report written with a newer model than it knows.

## What stays the same within `v1`

A workflow or a program that relies only on these keeps working with every
`1.x.y`. New inputs, outputs, flags, fields and themes can appear; existing ones
are not removed or renamed and do not change meaning.

- **The three actions**, `Vydno/tf-diff-viz`, `/aggregate` and `/discover`: the
  inputs with their accepted values and defaults, and the outputs, as in
  [configuration.md](configuration.md) and each `action.yml`.
- **The workspace map** (`.tf-diff-viz.yml`): its keys, and that unknown ones pass
  through to the matrix.
- **The command line**: the flags in [cli.md](cli.md), and an exit code of 0 for
  a report written and not 0 for an error.
- **The report model** (`tf-diff-viz.json`): its `schema` number, now 2. Fields
  can be added under the same number; anything that breaks a reader raises it,
  and that waits for a new major version.
- **[The site layout](site-layout.md)**: the paths `site-dir` writes, and `run.json`
  with its `schema` number. This holds from the release that adds `site-dir`.
- **The browser bundle**: its file name and its exports, `renderPlan` with its
  options, `PlanParseError`, `ModulesFileError`, `THEMES`, `VERSION` and
  `cspSources` ([browser.md](browser.md)). Of `cspSources()` the shape is promised,
  `style` and `script` with a list of CSP sources each. The hashes in it change with
  the report, so read them from the version you use and do not copy them. This holds
  from the release that adds the bundle.
- **The release manifest**: its name, its `schema` number and the fields in
  [releasing.md](releasing.md#the-manifest).

## What can change in any release

- The HTML of a report: markup, class names, ids, stored settings and look. Link
  to a report; do not parse one. The model is there for programs.
- The wording and layout of the comment, the job summary, the check runs, the
  `summary` output and the messages. What identifies the comment, the `marker`
  input, is an input like the others.
- The bytes of the bundles in `dist/`, `aggregate/dist/`, `discover/dist/` and
  `bin/`, and anything imported from `src/`.
- The Node version the actions run on, when GitHub retires one.
- Which showcase plans, screenshots and clips a release carries.

A fix that stops a sensitive value from being shown is made at once, in every
part of this list, even where it changes something above.
