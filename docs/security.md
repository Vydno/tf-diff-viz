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

The one exception is the HTML report of a run with `show-sensitive` turned on;
see [Showing sensitive values](#showing-sensitive-values-show-sensitive). The
model file and every other output stay redacted even then.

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

## Showing sensitive values (`show-sensitive`)

The report action's `show-sensitive` input (`--show-sensitive` on the CLI) is
off by default. Leave it off unless the HTML report will only ever be stored
where everyone who can open it may see your secrets, such as a private bucket
behind an identity-aware proxy:
[R2 behind Cloudflare Access](hosting.md#showing-sensitive-values).

**What it unmasks.** With the flag on, the plan is parsed twice. The usual,
redacted parse feeds everything that exists without the flag. A second parse
keeps the values terraform marked sensitive and is used for the HTML report
alone, in `out-dir`, in `site-dir` and in the CLI's output file. In that page,
sensitive attributes, including ones nested in maps, lists and blocks, drifted
ones among them, and sensitive outputs show their values: value, type, size and
shape. A long secret is drawn like any other long value, and where another
value would be cut at 400 characters a secret is not, so two keys that differ
only at the end read apart. The limits on what one value, one card and the
page may draw still hold ([cli.md](cli.md#what-you-are-looking-at)), and a
value cut by one says how much is missing. Only values
the plan JSON holds can be shown. A value terraform does not know until apply
still reads `(known after apply)`, and a secret that did not change is still
dropped from the diff. Every value terraform marked carries a `sensitive`
badge, so a reader knows which ones are secrets.

The page also says what it is. A banner at the top, in every skin and theme,
reads "This report shows sensitive values unmasked". The footer repeats it,
and the root element carries `data-sensitive="unmasked"` for tools. On a wide
screen the banner sits in the pinned top bar. Below 620px the top bar scrolls
away as it always does, and the badges remain. No shown secret gets a Copy
button, in an attribute or an output. Like every other plan string they are
escaped, and the page runs under the same Content-Security-Policy.

Shown secrets never go into what the browser stores. The review marks and the
key they are kept under are those of the masked page: the page is first drawn
masked, every digest is taken from that drawing, and the drawing with the
values only takes them over. So the marks are the same with the flag on and
off, two plans that differ only in a secret have the same ones, and a mark
does not lapse when only a secret changed. No id, link or search text on the
page holds a secret or a digest of one either. What the page does show of a
sensitive output includes its size, and the Outputs table is sorted by it.

**What stays masked, whatever the flag says:**

- `tf-diff-viz.json` (the CLI's `--json`)
- the pull request comment, the job summary and the check run
- the action's outputs and its log lines
- `run.json` and the `index/` entries in `site-dir`, which hold metadata only
- the aggregate action's page

That last one holds because a model is
[rebuilt, not trusted](#models-are-rebuilt-not-trusted): the rebuild drops any
value a model marks sensitive, and the unmasked flag with it. So even a
hand-edited artifact cannot make the aggregate page or comment show a secret.

When the flag is on, the action logs a warning naming the directories that
hold unmasked HTML. The CLI prints a warning to stderr, even with `--quiet`:
stdout still carries only the path, and the warning concerns where the file
may go.

**What it cannot protect against.** Once the HTML holds secrets, anyone who
can read it can read them:

- **Everyone with access to the storage:** read access to the bucket, a token
  or presigned URL for it, the right to change the Access policy, and
  administrators of the account that holds it. Treat those rights exactly like
  read access to the secrets themselves.
- **Anyone a copy reaches.** A downloaded or forwarded HTML file sits outside
  any access control, and so does a screenshot.
- **Workflow artifacts.** They can be read by everyone with read access to
  the repository (on a public repository, by everyone) for as long as they are
  kept. With the flag on, **never upload `out-dir` or `site-dir` as an
  artifact**, and never publish them to GitHub Pages or any public host. Upload
  `tf-diff-viz.json` on its own; it is masked.
- **Whatever else is in `site-dir`.** The whole directory is published. The
  action walks all of it and refuses anything that is not this run's own tree,
  symbolic links above all
  ([site-layout.md](site-layout.md#what-may-be-in-site-dir)). A pull request
  cannot commit files that pass, since their path would hold the hash of the
  commit they are in. Two things remain:
  - **Code that runs in the same job.** An earlier step, a terraform provider
    or a process either left running can write a page with a matching record,
    replace the HTML of a page already written, or swap a file or directory for
    a link after the action looked and before it or the sync uses it. The
    action looks again right before it writes, and creates each page only
    where no file or link is, but that narrows the gap and does not close it.
    Do not run code you do not trust in the job that publishes, or before the
    sync.
  - **What is added after the last call.** The action does not see it. Keep
    the sync right after the report step, with `--no-follow-symlinks`, and keep
    the directory out of the checkout.
- **Pull requests from forks.** Never turn the flag on for a run that plans a
  fork's code. That code decides what the plan contains, and the artifacts of
  the untrusted run are exactly what the
  [fork-safe split](#pull-requests-from-forks) hands to a trusted workflow.
  Gate the step, for example with
  `show-sensitive: ${{ github.event.pull_request.head.repo.full_name == github.repository }}`.
  That guards against a mistake, not against a fork that edits the workflow. What
  does is that its run has no credentials: [keep two settings
  off](#keep-two-settings-off).

The flag cannot show more than terraform hands over: a value that no provider
or variable marks sensitive was never masked in the first place.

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

By default, a `pull_request` run triggered from a fork receives a read-only
`GITHUB_TOKEN` and no secrets. Commenting and check runs will fail with
`Resource not accessible by integration`; tf-diff-viz downgrades those to
warnings rather than failing the job.

Do **not** reach for `pull_request_target` to fix this. That event runs with
your repository's secrets while checking out the fork's code, which hands the
fork's authors your cloud credentials.

Use the two-workflow split in
[`examples/fork-safe.yml`](../examples/fork-safe.yml): an untrusted workflow
that only produces artifacts, and a trusted `workflow_run` workflow that
publishes them without ever checking out fork code.

A fork controls every byte of its artifact, so the trusted workflow reads the
plan from it and nothing else. Do not pass a pull request number or a commit
through the artifact: the fork could name another pull request. The example takes
the commit from `github.event.workflow_run.head_sha`. The event's own
`pull_requests` list is empty for a fork, so the example asks the API for the open
pull request whose head repository, branch and commit are the ones in the event,
and stops unless exactly one matches.

When it stops, the run of the trusted workflow fails and the pull request gets no
new comment. There are three causes to look for:

- the pull request was closed or merged after the plan ran;
- a newer commit was pushed, which gets a plan and a run of its own;
- the same branch is open as a pull request against two base branches, so it is
  unclear which one to comment on. Close one of them and run the plan again.

The download is by name, which fails only when the artifact is missing. An
artifact without a model ends green, with "No terraform plans were found" in the
comment. Set `expected-workspaces` on the aggregate step to the labels you expect
to turn that red.

What the plan says is still the fork's word. Its code can produce any plan, a
harmless one included, and the check turns green on it, so do not let that check
alone decide a merge.

### Keep two settings off

A private repository has two settings that lift that default, under
[**Settings → Actions → General → Fork pull request workflows**](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#enabling-workflows-for-forks-of-private-repositories).
Keep both off in a repository that publishes reports:

- **Send secrets to workflows from pull requests** makes all secrets available
  to a fork's run, the keys of the report bucket among them.
- **Send write tokens to workflows from pull requests** lets a fork's run have
  [write permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions).
  GitHub does not say whether that includes `id-token: write`. If it does, the
  run may get an OIDC token, and with it any cloud role that trusts the
  repository's pull requests.

An `if:` in the workflow does not replace them: a `pull_request` run takes the
workflow file
[from the pull request](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target),
so a fork can delete the line. Nor does the role's trust policy. The subject of
the token is `repo:<owner>/<repo>:pull_request` for
[every pull request](https://docs.github.com/en/actions/reference/security/oidc),
and does not say whether it came from a branch or a fork.

If you must turn one on, an
[environment with required reviewers](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers)
is a real barrier: keep the keys in it as environment secrets, or let the role
trust only `repo:<owner>/<repo>:environment:<name>`, and no job gets them before
someone approves it. Every pull request then waits for that approval, and in a
private repository it takes GitHub Enterprise.

## Blocking a merge on a destructive plan

Check runs published by tf-diff-viz can gate the merge, the same way Terraform
Cloud's plan check does:

1. set `fail-on: destroy` and `fail-step: false` on the report step, so the check
   run fails and the job still goes on to upload the report and post the comment.
   Or set `fail-on: destroy` on the aggregate step, which comes after both, and
   use its check run, `terraform plan`, below;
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
| `destroy` | a resource would be destroyed or replaced, or the plan errored. Forgetting a resource (`removed` with `destroy = false`) or removing an output does not count |
| `changes` | [`has-changes`](configuration.md#has-changes) is `true`, for a plan that changes only outputs too, or the plan errored |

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
as shown on a masked page, with the whole values of its rows that are neither sensitive nor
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
run point reviewers at a page of its choosing. Its `workspace-url` input, a
template for each workspace's own page, is held to the same rule. It must be
an `http(s)` URL without credentials, and `{slug}` is its only placeholder,
never in the host, and present in the path or query once any `..` is resolved. The slug that
fills it is the rebuilt one, percent-encoded, so even a slug of `../../x` or
`a/b?c#d` stays one path segment on your host. A template that breaks any of
this is ignored with a warning, and the links fall back to `base-url`.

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
