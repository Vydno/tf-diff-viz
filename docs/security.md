# Security notes

## Sensitive values are redacted before anything is written

Terraform marks sensitive attributes in the plan JSON with the
`before_sensitive` and `after_sensitive` trees. tf-diff-viz applies those marks
**during parsing**, in `diffAttributes`, not at render time.

The practical consequence: `tf-diff-viz.json` — the file uploaded as a build
artifact and passed between jobs — never contains the secret in the first
place. There is no "render safely" step that could be bypassed by a different
output format.

The value is still compared, so a secret that did not change is dropped from
the diff entirely rather than shown as
`(sensitive value) -> (sensitive value)`.

The sensitivity marks are a tree that mirrors the value, and terraform can mark
a single leaf deep inside a block. Whenever a value has to be emitted **without**
descending into it — because terraform marked the whole subtree
`(known after apply)`, because `max-attributes`/depth limits stopped the walk,
or because an object was replaced by a scalar — the entire shadow subtree is
scanned, and the value is redacted if anything anywhere under it is marked. The
result is deliberately conservative: you may occasionally see a whole block
rendered as `(sensitive value)` where only one field was secret. Over-redacting
costs a click; under-redacting publishes a password.

Two important limits:

- **Terraform must know the value is sensitive.** Mark variables and outputs
  with `sensitive = true`. A password sitting in a plain `string` attribute
  that no provider marks sensitive is not a secret as far as the plan JSON is
  concerned, and it will be rendered.
- **The plan file itself is not redacted.** `tfplan` and its JSON contain
  everything. Do not upload the raw plan as a public artifact.

## Outputs

An output is treated as sensitive if any of the plan's flags says so: a mark
anywhere in its `before_sensitive` or `after_sensitive` tree, or `sensitive` on
the output in `planned_values` or in `prior_state`, even when the others do not
mark it. A sensitive output keeps only its name, its action and whether it is
known. Its value, its type, its size and its shape (what kind of JSON value it
is, and how many keys or items it has) are withheld while parsing, so they are
not in `tf-diff-viz.json` either.

Besides the changed outputs, the model and the report carry the outputs the
plan leaves alone, at most 2,000 of them with a count of the rest: for each its
name and, unless it is sensitive, its type, the kind of JSON value, the number
of keys or items and its size as JSON, never the value itself. A sensitive one
is listed by name only, and one whose value is not known until apply, wholly or
in part, has no kind, count or size.

Output names are cut to 256 characters, and types to 512. When a model is
rebuilt (see below), an output it marks sensitive loses whatever value, type or
size the model gives it, and a value nested deeper than 64 levels is cut and
marked so that the report neither measures nor compares it. The Outputs tab
draws from page budgets of its own, apart from the Changes tab's, so a large or
hostile set of outputs cannot take the room the resources need; see
[cli.md](cli.md#what-you-are-looking-at) for the numbers.

## Repository permissions

Grant the narrowest set that does what you need.

| Job | Permission | Why |
| --- | --- | --- |
| plan | `contents: read` | check out the code |
| plan | `checks: write` | publish the per-workspace check run |
| plan | `id-token: write` | assume a cloud role via OIDC |
| aggregate | `pull-requests: write` | post and edit the sticky comment |
| aggregate | `checks: write` | publish the summary check run |
| aggregate | `actions: read` | only for the `workflow_run` recipe |

`contents: write` is never needed unless you publish to a `gh-pages` branch.

## Pull requests from forks

A `pull_request` run triggered from a fork receives a read-only
`GITHUB_TOKEN`. Commenting and check runs will fail with
`Resource not accessible by integration`; tf-diff-viz downgrades those to
warnings rather than failing the job.

Do **not** reach for `pull_request_target` to fix this. That event runs with
your repository's secrets while checking out the fork's code, which hands the
fork's authors your cloud credentials.

Use the two-workflow split in
[`examples/fork-safe.yml`](../examples/fork-safe.yml): an untrusted workflow
that only produces artifacts, and a trusted `workflow_run` workflow that
publishes them without ever checking out fork code.

## Blocking a merge on a destructive plan

Check runs published by tf-diff-viz can gate the merge, the same way Terraform
Cloud's plan check does:

1. set `fail-on: destroy` on the plan step;
2. in **Settings → Branches → Branch protection**, add the check run name
   (for example `terraform plan (prod / eu-west-1)`) to the required status
   checks.

The check turns red whenever the plan would destroy or replace anything, and
the pull request cannot be merged until the plan changes or the rule is
overridden by an administrator.

`fail-on` values:

| Value | Check fails when |
| --- | --- |
| `none` | never |
| `error` (default) | terraform reported an error while planning |
| `destroy` | anything would be destroyed or replaced, or the plan errored |
| `changes` | anything would change at all, or the plan errored |

## The report cannot run anything but its own script

`index.html` is one file with one stylesheet and one script, and it carries a
Content-Security-Policy that names both by SHA-256 hash:

```
default-src 'none'; script-src 'sha256-…'; style-src 'sha256-…';
img-src data:; base-uri 'none'; form-action 'none'
```

So the page makes no network requests at all (no fonts, no CDN, no analytics,
no beacons), and no other inline script, event handler or `style` attribute
can execute. Every plan value is HTML-escaped when the page is built; the
policy is the second line of defence if an escape is ever missed. Links in the
report are limited to absolute `http(s)` URLs and sent with
`rel="noopener noreferrer"` and a `no-referrer` policy, so the address of a
private report does not leak to whatever it links to.

In the pull request comment, the job summary and the check runs, plan values
sit inside code fences that are always longer than any backtick run in the
value, so a resource attribute cannot close the block and inject markdown,
mentions or links. The summary format a large plan gets does the same with
every address, attribute path, reason, value and module version it names; it
lists repeated changes, which never hold a sensitive or unknown value, and
nothing else of a resource's values. In the aggregate action it is built only
from the rebuilt model.

Text that cannot sit in a code block — a workspace label in the table, in a
workspace's fold and in its check run's heading, and the title — is written to
show exactly its text and nothing else. In markdown, each character that could
start markup (`` \ ` * [ ] ~ $ < > & ``, an `_` that could start emphasis, `#`
in a heading, `|` in a table cell) becomes a character reference or an escaped
pipe; in a fold's heading,
which is HTML where markdown is not read, `<`, `>` and `&` do. An invisible
word joiner (U+2060) then breaks what GitHub links even in plain text:
@mentions and e-mail addresses, `#123` and `GH-123`, commit SHAs, emoji
shortcodes and bare URLs. A label like `![x](https://…)` therefore shows as
that text, without loading an image, mentioning anyone or linking anything.
The directory, workspace, Terraform version, commit and the names of missing
workspaces are code spans whose backticks the text cannot close, and a `|` in
a report link is percent-encoded so the link stays in its table cell.

Every model string meant to be one line — addresses, attribute paths, reasons,
output names, module addresses and versions, labels and the rest — is written
on one line: a line break in it (CR, LF, CRLF, VT, FF, NEL, LS or PS) shows as
`⏎`, so it cannot forge a line in a diff block, such as a fake `- delete`, or
start a new paragraph. Values were already written as JSON on one line; only
the NEL, LS and PS that JSON leaves as they are become `⏎`.

Every markdown output stays within its limit for any model, cut only between
blocks, list entries or table rows, never inside a fold, code block or HTML
comment, with the comment's hidden marker whole and first.

## Review marks stay in the browser

The *Reviewed* boxes keep their state in the browser's `localStorage`, one key
per workspace: `tf-diff-viz:review:<repository>:<commit sha>:<workspace slug>`,
with digests standing in when the repository or commit is not known or a part
does not fit the key's alphabet. The value is the time of the last change and,
for each reviewed card, a 16-hex-digit digest of its address and of the change
as shown, with the whole values of its rows that are neither sensitive nor
known only after apply in the digest's input, so that a change past any cut
still counts; no attribute value is stored, and nothing is ever sent anywhere.
Values read back are checked and only ever compared with the page's own
digests, never put into markup.

Any page on the same origin can read and change these keys; on GitHub Pages
that is every site under one `<owner>.github.io`. So a mark is a personal aid
for keeping your place, not a record that anyone approved anything. Keys of
other reports are dropped after 90 days unused or beyond the 200 most recent,
and when storage is blocked or full the marks last only as long as the page,
which says so.

## Copy gives the plan's text as it is

The *Copy after* and *Copy value* buttons in a card put a value on the
clipboard exactly as the plan holds it, read from the page's text, never
rebuilt from markup. That includes characters a browser does not draw, so treat
a copied script or policy from an untrusted pull request like any other
untrusted text before running it. A value the page does not hold whole (cut,
over its budget, or not representable as text) has no Copy button. The
*Unified*/*Split* and *Wrap* choices are kept in `localStorage` like the theme;
they hold no plan data.

## Models are rebuilt, not trusted

The aggregate action reads `tf-diff-viz.json` files from artifacts. In the
fork-safe workflow those files were produced by the pull request's own code,
so they are treated as hostile input: each one is size-capped, parsed, and
rebuilt field by field (`src/core/validate.ts`). Unknown keys are dropped,
enumerations are checked, URLs that are not `http(s)` are removed, slugs are
regenerated, and symbolic links in the reports directory are not followed.
A model's change counts are raised to at least what its own resource lists
show, so its summary and risk banner agree with the resources it lists; this
is a consistency check, not a security boundary, since in the fork-safe
workflow the plan itself comes from the pull request's code.

Repeated changes are never read from a model: they are worked out again from
the rebuilt resources, using the repeat threshold the model carries, so a fork
can only change how its own report folds. Sensitive and unknown values never
join a repeated change, and the rows of a replacement are never folded.

What the plan does about each drifted resource (the Drift tab's outcome) is
not taken from a model either. It is decided again from the rebuilt drift
entries and the model's own planned changes, by the same code as for a fresh
plan, so a model cannot label drift *Planned change touches this* that its own
planned changes do not touch; whatever value it states, known or not, gives
way to the one worked out. The one place the stated outcome counts is an
address missing from a resource list that was cut (the model says so, or the
list holds more than a rebuild keeps), where nothing can be checked: there a
stated *No change planned* is kept, since it claims nothing is handled, and
anything else becomes *Planned change not in this report*. A model written
before outcomes were kept shows *Drift detected* and nothing more. Like the
change counts, this keeps the report consistent with itself; the plan behind a
fork's model is the fork's own.

The rebuild never shortens a list without saying so. A resource's attribute
list longer than the rebuild keeps (5,000 rows), or with a row it cannot read,
is marked cut, for changes, drift and data reads alike, so a card shows its
*attribute list truncated* note and a drift row says the list was cut rather
than *does not touch* or *back to the value before the drift*. A resource list
longer than the rebuild keeps (20,000) is marked cut too, with the larger of
the stated total and the list's length, so the report shows its truncation
banner and drift past the cut reads *Planned change not in this report*. A
model keeps no string longer than 4,096 characters, so two longer addresses
can read back the same: an address that long is never matched to a planned
change, in a fresh plan either, and its drift shows *Drift detected* with no
link.

The Modules tab's `modules.json` files come from the pull request's
workspace, so they are read as untrusted data too: only when given, at most
4 MiB and 100,000 entries, each entry checked (a string `Key` of at most 1,024
characters, a `Source` and `Version` of bounded length), duplicate keys
refused. An entry whose key is not module call names joined by dots, or starts
with `test.` with no configuration call at its path, is left out and only
counted: its key and source are never shown or kept. Terraform's `Dir`, a path
on the runner, is never kept. In a model, the tab's rows are rebuilt like
everything else: at most 2,000, keys that are not module call names dropped,
and so are `test.` keys without a configuration call; the source form, base
status, semver class, resource counts and the count of rows only in base worked
out again from the row's own sources and versions and the model's resources,
never taken as stated (only a list cut at 2,000 rows has its total, and how
many rows past the cut are only in base, read from the model, at most the rows
it only counts); the counts of entries left out read only as whole numbers up
to 100,000. A registry page link is built only from `modules.json`'s
own `Source` and `Version`, only when that `Source` is on
`registry.terraform.io`: exactly
`registry.terraform.io/<namespace>/<name>/<provider>` checked against the
registry's syntax, and a strict semver `Version`, each part percent-encoded, on
`https://registry.terraform.io`. No other host, OpenTofu's included, gets a
link.

Report links are never taken from a model. The aggregate action builds every
"open the report" link from its own `base-url` input, and omits the links when
`base-url` is not set, so a pull request cannot make the comment or the check
run point reviewers at a page of its choosing.

## Supply chain

**There are no runtime dependencies.** The bundles import only `node:`
built-ins: the GitHub API client is a small wrapper over `fetch`, and the
workflow-command, YAML-subset and glob code is in this repository
(`src/gh/`, `src/discover/`). The build refuses to bundle anything from
`node_modules`, so a dependency cannot slip in unnoticed. The [browser
bundle](browser.md) is held to more: it may not import `node:` built-ins either,
and the build fails if its code names Node's globals, `fetch` or the like. The four
development dependencies (`typescript`, `esbuild`, `vitest`, `@types/node`)
are used to build and test and never reach a runner.

The API client only talks to `GITHUB_API_URL` over HTTPS, refuses redirects,
and sends the token nowhere else. Terraform is started without a shell, with
arguments passed as an array.


The `dist/` bundles are generated from `src/` by `npm run build` and committed,
which is how JavaScript actions are distributed. CI rebuilds them on every pull
request and fails if the committed output differs from a fresh build, so the
shipped bundle always matches the reviewed source.

Pin the action to a tag or a commit sha in your workflows:

```yaml
- uses: Vydno/tf-diff-viz@v1
# or, to pin exactly:
- uses: Vydno/tf-diff-viz@0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b
```
