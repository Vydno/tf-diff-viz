# Running it locally

The same renderer that produces the pull request report runs from your shell,
so you can look at a plan the way a reviewer will before you open the pull
request.

```bash
git clone https://github.com/Vydno/tf-diff-viz
cd tf-diff-viz && npm ci && npm run build
npm link            # optional: puts `tf-diff-viz` on your PATH
```

Without `npm link`, call it directly: `node /path/to/tf-diff-viz/bin/tf-diff-viz.mjs`.

## Plan and look at it in one step

```bash
cd infra
tf-diff-viz --run --open
```

That runs `terraform plan -input=false -out=<temp>`, converts the plan, writes
a self-contained HTML file and opens it in your browser. Nothing is uploaded
anywhere.

Arguments after `--` go to terraform:

```bash
tf-diff-viz --run --open -- -var-file=dev.tfvars -lock=false -target=module.api
```

`-lock=false` is worth knowing: it keeps a read-only plan from taking the state
lock, so you cannot block a colleague's apply while you browse a diff.

## Render a plan you already have

```bash
terraform plan -out=tfplan
tf-diff-viz tfplan --open
```

Both forms are accepted: a saved binary plan, which is converted by calling
`terraform show -json` for you, or JSON you produced earlier. A saved plan can
only be read from the directory it was created in, after `terraform init`.

## Several roots in one report

```bash
tf-diff-viz production=envs/production/tfplan staging=envs/staging/tfplan -o plan.html
```

Or let it plan each one:

```bash
tf-diff-viz --run -C envs/production -C envs/staging --open
```

You get one page with a workspace switcher, exactly like the aggregated report
in CI. Without a `label=` prefix, each workspace is named after the directory
containing its plan.

Next to the name the report shows that directory relative to the one you run the
command in, such as `envs/production`. It shows none for a plan in the current
directory or outside it, or for an absolute path that reaches the current
directory through a symbolic link. So neither the report nor the `--json` model
says where on your machine the plan was, with one exception: run from the root of
the file system (`/`), the relative directory is the whole path
([#58](https://github.com/Vydno/tf-diff-viz/issues/58)).

## OpenTofu

```bash
tf-diff-viz --run --bin tofu --open
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `-o, --out <path>` | `tf-diff-viz-report` | HTML file, or a directory to write `index.html` into |
| `--json <path>` | | Also write the normalised model |
| `--run` | off | Run `terraform plan -out=<temp>` first |
| `-C, --chdir <dir>` | `.` | Directory to plan in with `--run`; repeat for several roots |
| `--bin <name>` | `terraform` | Binary to call |
| `--open` | off | Open the report when it is written |
| `--data-sources` | off | Kept for compatibility. The HTML report always lists `data` source reads in their own tab; the flag only sets `dataReadsInMarkdown` in the `--json` model |
| `--no-drift` | off | Exclude changes made outside terraform |
| `--max-resources <n>` | `2000` | Cap on changed resources, and separately on data source reads |
| `--max-attributes <n>` | `500` | Cap on attribute rows per resource |
| `--modules <path>` | | The `.terraform/modules/modules.json` that `terraform init` wrote for the plan's root, relative to the current directory: adds the Modules tab. One plan only |
| `--base-modules <path>` | | The same file from a run on the base branch, to compare versions with. Needs `--modules` |
| `--repeat-threshold <n>` | `5` | An attribute change made identically to at least this many updated or replaced resources is listed once under Repeated changes and folded out of the cards of updates; `0` turns it off |
| `--title <text>` | `Terraform plan` | Report heading |
| `--theme <name>` | `github` | Colour theme the report opens with: `github`, `terraform` or `aws` |
| `--show-sensitive` | off | Show the values terraform marked sensitive in the HTML report; the `--json` model stays masked. Prints a warning to stderr, even with `--quiet` |
| `-q, --quiet` | off | Print only the output path, for scripting |

```bash
open "$(tf-diff-viz tfplan --quiet)"
```

With `--show-sensitive` the HTML file holds your secrets, and the page says
so in a banner. Keep it on your machine or somewhere only people who may see
them can read, never in a ticket, a chat or a public bucket. `--quiet` still
prints the warning, because it is about where the file may go, not about
progress. It goes to stderr, so stdout carries only the path, as scripts
expect. See [security.md](security.md#showing-sensitive-values-show-sensitive).

## The Modules tab

`--modules .terraform/modules/modules.json` adds a Modules tab for the one plan
it is given with; without it there is no tab, and the report and `--json` model
are exactly what they would be. `--base-modules` takes the same file from the
base branch: run `terraform init` there (or `terraform get`, which installs
only modules) and keep its `.terraform/modules/modules.json`.

```bash
tf-diff-viz tfplan --modules .terraform/modules/modules.json --base-modules base-modules.json
```

Both paths are relative to the current directory, also with `-C`. A file given
that cannot be used stops the run with a message naming it, before any plan is
read or made. A key alone never does: see *Left out* below.

One row per module, in module path order, as a tree (`eks` › `eks.kms`) or a
flat list:

- **Module** — a key of `modules.json`, shown as a module address
  (`module.eks.module.kms`). A call in the plan's configuration
  (`configuration.root_module.module_calls`, and the calls nested in each
  module) that `modules.json` has no key for is listed too, marked *not in
  modules.json*; with a base file, so is a key only the base has, as
  *removed*.
- **Left out** — `terraform init` also writes an entry for the module of each
  `run { module { … } }` block in a `terraform test` file, keyed
  `test.<test directory, with dots for slashes>.<file name>.<run name>`
  (`test.tests.01_basic.setup`): no module call, and not always call names.
  An entry whose key starts with `test.` is left out, unless the plan's
  configuration has a module call at that path (a root module call may be
  named `test`, and is then listed as any other). Without a configuration
  block in the plan, entries whose key starts with `test.` are left out:
  `terraform init` writes those for `terraform test` runs, and a call named
  `test` cannot be told from them. An entry whose key is not module call names
  joined by dots is left out too. A note above the table counts each kind:
  *N `modules.json` entries with `test.…` keys left out (written for
  `terraform test` runs).* and *M `modules.json` entries left out: their keys
  are not module call names joined by dots.* In the base file such entries
  are left out the same way, without a count, so none is ever *removed*.
- **Source** — as written in the configuration; for a module not in it,
  `modules.json`'s `Source`, which terraform may have written in another form.
  Its form is read from the syntax alone: *local* starts with `./` or `../`;
  *git* starts with `git::`, `git@`, `github.com/` or `bitbucket.org/`;
  *registry* is `<namespace>/<name>/<provider>`, optionally after a hostname and
  before `//<subdirectory>`; anything else is *other*. A git source's single
  `ref=` argument is shown as written, as a git reference: never read as a
  version.
- **Constraint** — the call's `version_constraint`, as written.
- **Version** — `modules.json`'s `Version`, as written, or *no version in
  modules.json* when its entry has none. Terraform writes one for a module
  installed from a registry; a local or git module has none, a git source's
  `ref=` included.
- **On base** (with a base file) — the base file's `Source` and `Version` for
  the same key, compared as text: *same*, *version changed*, *source changed*,
  *ref changed* (the sources differ only in their `ref=`), *added* (the base
  has no such key) or *removed* (only the base has it, and the configuration
  has no such call). A version change between two strict semver versions
  (`MAJOR.MINOR.PATCH`, optional leading `v`, pre-release and build) is classed
  *major*, *minor* or *patch* by the first number that differs, or *… down*
  when the new number is lower; any other version change has no class.
- **Resources changing** — the resources in the Changes tab whose module
  address is this module, one of its instances (`module.a[0]`,
  `module.a["k"]`) or a module nested in either, counted by action, with a link
  to the module's group in Changes.

With a base file, a banner names each module whose version changed by a major
number, with its resources changing, a link to it in Changes and its page on
`registry.terraform.io`, only when `modules.json`'s `Source` is on
`registry.terraform.io`: built from that entry's own `Source` and `Version`
alone, never from the configuration's source, for a `Source` of exactly
`registry.terraform.io/<namespace>/<name>/<provider>` (no subdirectory) and a
strict semver `Version`, as
`https://registry.terraform.io/modules/<namespace>/<name>/<provider>/<version>`
without a leading `v`. Any other host gets no link, OpenTofu's
`registry.opentofu.org` included. The word is *major version change*: nothing
is said about what changed in the module.

The tab's count, the heading and the summary count the plan's modules: the
rows with a `modules.json` entry or a configuration call. The rows only in the
base file are counted apart (*6 modules: 2 registry · 1 git · 3 local, and 1
only in base*); the *All* filter lists both, so it counts 7. A workspace whose
only rows are only in base still has the tab, counting 0; one with no row at
all (every entry left out, no call) has none.

Filters, as buttons with counts: *All*; with a base file, *Changed vs base*
(every status but *same*, *removed* included) and *Major* (a major version
change, up or down); and *No version* (the modules whose `modules.json` entry
has no `Version`, a git module pinned by `ref=` among them), when there is
one. *Tree* and *Flat* only change how the rows are drawn. The tab's footnote
states these definitions in the report itself.

## What you are looking at

Each workspace has a row of tabs: Changes, Outputs, Drift, Modules (only with
`--modules`, see [above](#the-modules-tab)), Data reads and Providers, each
with a count. A tab whose section is empty is left out; Changes
is always there. A link of the form `#<workspace>/<tab>` opens that tab.

With scripts off, or refused by the policy of wherever the report is opened, a
note says so and the whole plan is on one page: every workspace, each section
under a heading, cards opening and closing as usual. Tabs, filters, review marks
and links within the page need the script. A browser without the CSS selector
`:has()` shows the plan too, but not the note or the headings added for the
sections, and the controls stay although they do nothing.

**Changes** is the plan itself, folded by module, then resource type, then
resource. *Group by* regroups it by type, by action or not at all; *Expand to*
opens every fold down to modules, types, resources or attributes, and
*Modules* closes them all. The sidebar
outlines the workspace's modules and types, with counts of destroys and replaces
on those that have them; it is shown even when there is only one workspace. A
banner above the changes links the first three destroys and replaces by address
and has a *Show only these* button that filters the view down to them. Destroys
and replaces are open on arrival when there are at most 10 of them; with more,
their cards start closed. Search covers addresses and attribute values. The
counts under the workspace title (*2 to add*, *1 to destroy*, …) are the
action filters: a click shows only that action, more clicks add actions, and a
second click on one takes it out again; from another tab a click opens
*Changes* filtered to it. *N to read* opens *Data reads*, and a count of 0 does
nothing. Without the script the counts are plain text. Short values show inline; embedded JSON documents such
as IAM policies are pretty printed, and shell scripts keep their line breaks
instead of showing `\n`.

An open card lists *Forces replacement* first, then the other changed
attributes, with values known only after apply last. A replacement says why
(the raw `action_reason` code, with this tool's reading of a code it knows,
which says no more than the code's name) and in what order (create before
destroy, or destroy then create). Rows inside nested
blocks are grouped under the block's name and index or key (a name or index
with a single row stays a row); a block of at most 10 rows is open, a larger
one starts closed unless it is the only one or forces the replacement. Every
figure counts the rows it heads, and with *Fold repeated changes* on it says
how many of them are folded.
Unchanged attributes of an update or a replacement are listed by name at the
bottom (at most 50), never with their values; other cards keep the count line.

A string that has a line break, however short, is shown as a line diff with
line numbers and `-`/`+` marks. A string on one line is shown as a line diff
only when it is too long to show inline and is a JSON object or array; any
other long string on one line keeps its own row, cut at 400 characters, as
does a string of more than 2,000,000 characters. Runs of unchanged lines are
folded down to three lines of context, and *Expand all* opens them. When a
value parses as a JSON object or array, both sides are shown formatted with
**sorted keys**, so that key order and whitespace are not reported as changes,
and the header says so; the original text of the new value is kept under
*as in the plan*. An empty string next to a JSON document is shown as `""`,
and the document alone. Nothing else is rewritten: a value that cannot be
shown formatted is shown as the plan has it. *Copy after* (*Copy value* when
there is only one side) gives back that string from the plan, byte for byte,
whenever the page holds it whole. Each value draws at most 1,000 lines and
100,000 characters, each card at most 2,000 lines and 200,000 characters
across its long values, and the whole page at most 100,000 lines and
10,000,000 characters, taken in page order; the page says what it left out,
and a value past a card's or the page's budget keeps its plain row and says
why. Values known only after apply are never diffed or measured, nor are
sensitive ones, unless `--show-sensitive` shows them. Then they are drawn like
any other, without *Copy*, and one that keeps a plain row is not cut at 400
characters but only by the same limits, saying how much is missing. The
card's bar sets *Unified* or *Split* and *Wrap long lines* for the whole page.
The browser remembers that choice, and narrow screens always get Unified. It
also copies the address or a link to the card.

An attribute change made the same way to at least five updated or replaced
resources (`--repeat-threshold`) is listed once in a *Repeated changes* card
at the top of Changes, with how many resources and modules share it; *List*
filters the view down to those resources. *Fold repeated changes* is on by
default: the cards of updates leave those rows out and say what they left out,
and an update with nothing else to show is marked *only repeated changes*.
Turn the toggle off to unfold them. A search shows the rows again while the
box has text in it, and a printed report shows every row. The rows of a
replacement are never folded.

Review state is for keeping your place in a long plan. Each card has a
*Reviewed* box at the end of its row; each module has *Mark module reviewed*;
the line under the workspace title counts what is done and has *Mark plan
reviewed*. Marking a module or the plan asks to confirm when it would mark a
destroy or replace that is not reviewed yet. While a search, action count, *List* or
*Show only these* filter is on, both mark only the cards it shows, and the
button says so (*Mark 3 shown reviewed*); a module turns *✓ Reviewed* only
once all its cards are, and clicking that clears the whole module. A repeated
change's *Mark reviewed* covers the resources whose every change is that
repeated one. Groups, outline nodes and the sidebar's progress box count what
is reviewed, the box adds *Next unreviewed* and *Destructive first*, and *Hide
reviewed* in the toolbar takes reviewed cards, and groups with nothing else to
show, out of view. Keyboard: `j`/`k` next and previous card (in Outputs, next
and previous output; in Drift, next and previous row), `[`/`]` next and
previous group, `o` open or close, `v` mark the card, `Shift+V` mark the
module, `n` next unreviewed, `/` search; a switch in the shortcut legend at
the end of the page turns these off and is remembered. Marks are kept in the browser per repository,
commit and workspace (see [security.md](security.md#review-marks-stay-in-the-browser));
a mark lapses when the resource's change reads differently in a later run of
the same commit, so a card that changed comes back unreviewed.

**Outputs** is a table with the columns *Output*, *Change*, *Size (JSON)* and
*Summary*. Under each name is its type: terraform's own type, like
`map(string)`, set as code, when the plan states one, and otherwise plain text
that names what the JSON value is, like "JSON object · 3 keys", "JSON array · 2
items" or "JSON string". That wording describes the value; it is not a
terraform type. Size (JSON) is the value's length in UTF-8 bytes, written as
compact JSON: the value after the change, or before it for a removed output. A
sensitive output (unless `--show-sensitive` shows it), a value not known until
apply, wholly or in part, and a value nested deeper than 64 levels have no
size. The column headers sort the table:
by size, largest first with the rows without a size last (the order it opens
in); by name; or by change, removed outputs first, then updated, new and
unchanged ones. Where the plan leaves some outputs alone, *Changed* (the
default) and *All* choose between the changed outputs and every output; an
output left alone is listed with its type and size, without its value and
without a detail, and a sensitive one by name only (with its type and size too
under `--show-sensitive`). *Sensitive only* narrows
the list to the sensitive outputs; it counts those the *Changed* or *All*
choice lists, and cannot be pressed while that is none. A filter that hides the
selected output selects the first one still shown and says so.

Selecting a changed output shows its detail, beside the table when the panel
has room for both (1000 pixels) and under it otherwise; without the script,
every detail follows the table. *Structure* takes the value apart per top-level
key, or per position for a list, under a line that counts them ("18 keys · 3
changed · 1 added · 14 unchanged"); each key that differs is drawn with the
same rows as a resource card, and the unchanged ones are named on one line. A
value that is not an object or a list, or that changed kind, is a single row.
*Raw JSON* is a line diff of the whole value, formatted with sorted keys. Lists
are compared position by position: an item inserted at the front is not matched
with the items it moved along, so every position after it differs. `j`/`k` or
*Next output* and *Previous output* move the selection; following an output's
link moves focus to its detail's heading, and *Back to table* takes it back to
the row. A link of the form `#<workspace>/outputs/<id>` opens the tab with that
output selected, and the address follows the selection.

Outputs have budgets of their own, apart from the Changes tab's. One output's
detail draws at most 100 changed keys and 500 Structure rows, and 300 lines and
30,000 characters of long values (its Raw JSON and long strings together). All
the Outputs tabs of a page draw at most 20,000 Structure rows, 50,000 lines and
3,000,000 characters of long values, and 6,000,000 characters of markup, table
rows first and then the details; with several workspaces each tab is sure of an
even share of every budget, and what one leaves goes to the tabs after it. An
object or list over 20,000 bytes as JSON is described on its row rather than
printed, and a value over 2,000,000 bytes as JSON gets no line diff. A budget
that is reached says so where it cut: a Structure view notes the keys it left
out, Raw JSON says *No line diff* and why, a changed output with no room for a
detail keeps its row with *No detail* and the reason, and a banner counts the
outputs not drawn at all. A report keeps at most 2,000 outputs left alone, and
a banner says when there were more.

**Drift** lists the changes terraform found outside terraform during refresh
(`resource_drift`), one row per resource: its action, address, the drifted
top-level attributes, provider and type, and a badge that says what this
plan's own changes (`resource_changes`) do at the same address. The badge is
read off the plan's two lists and nothing else; it never says why a change is
or is not planned, because the plan does not say whether `ignore_changes`, a
provider default or anything else is behind it. The outcomes, in the words the
tab uses:

| Badge | When |
|---|---|
| *Planned change touches this* | The drift is an update, the plan has an update or replace for the address, and at least one drifted attribute path equals, contains or lies inside a path that planned change changes (paths compared segment by segment). The planned value may be a third one. |
| *Planned change does not touch these attributes* | The plan has an update or replace for the address, and no drifted path overlaps a path it changes. |
| *No change planned for this resource* | The drift is an update and the address is not in the plan's resource changes, or is a no-op there. |
| *Deleted outside terraform; create planned* | Refresh found the resource deleted, and the plan creates the same address. |
| *Deleted outside terraform; no change planned* | Refresh found the resource deleted, and the plan has no change for the address. |
| *Planned change: destroy* (or *create*, *replace*, …) | The plan has a change of another kind for the address. |
| *Drifted attributes not all in this report* | As *does not touch*, but the list of drifted attributes was cut, so the rest cannot be ruled out. |
| *Planned change not fully in this report (attributes cut)* | As *does not touch*, but the planned change's attribute list was cut. |
| *Drifted and planned attributes not all in this report* | As *does not touch*, but both attribute lists were cut. |
| *Overlap not known* | As *does not touch*, but an attribute row's path text does not match its path segments, so that row is not compared. |
| *Planned change not in this report (list cut at N)* | The resource list in this report was cut at N (`--max-resources`, or a report file holding more than the 20,000 resources the aggregate step keeps) and the address is not in what is left. |
| *Drift detected* | Anything else: a data source, drift of a deposed object, a planned change at the address that is for a deposed object, an address two planned changes claim, an address of 4,096 characters or more (a report file keeps no longer string, so such an address is never matched), an update with no attribute rows, or a report written before outcomes were kept. |

A row that the plan touches links to the planned change's card (*See planned
change in Changes*) and says how it touches the drift, in one of two ways.
Where a planned path is the drifted attribute or lies inside it, the row says
the planned change *also changes* that attribute. Where the plan lists a
whole value above the drifted attribute as one change (a sensitive value, or
one known only after apply, for example), the row names that planned path and
the drifted attributes it holds: *The planned update changes `rule`, which
holds the drifted `rule[0].x`*. It never says which part of that value
changes. Where the planned value of a drifted attribute is the value from
before the drift, the row says so, and *back to the value before the drift*
shows on the row when that holds for every drifted attribute; only values both
shown in full are compared, never a sensitive or unknown one. Because a cut
resource list or a cut attribute list can hide a planned change, those rows
say which list was cut rather than *No change planned*; the row's sentence
names every reason that holds.

Above the rows, *How each outcome is decided* gives the definition of each
outcome the tab has, and the filters (*All*, *Planned change touches this*, *No planned change
to the drifted attributes*, *Deleted outside terraform*, and *Other outcomes*
when there are any) each show their count. Opening a row shows the drift as a
card shows a change, line diffs and *Copy* included. In the Drift tab `j`/`k`
move between the rows shown and `o` opens or closes one. A link of the form
`#<workspace>/drift/<id>` opens the tab at that row, and links to the older
`#<workspace>-drift--<address>` ids still work. The Drift tabs of a page draw
at most 10,000,000 characters of markup, rows first and then their bodies,
and 50,000 lines and 3,000,000 characters of long values, apart from the other
tabs' budgets; with several workspaces each tab is sure of an even share,
what one leaves goes to the tabs after it, and what is left once every tab is
drawn goes back to them in page order for the rows and bodies they skipped.
A row whose body does not fit in what is left keeps its badge and says *No
detail drawn*, and a banner counts the rows not drawn at all. *Expand all*
opens every row the current filter shows and then reads *Collapse all*.
**Data reads** lists the data sources the plan will read; reading one changes
no infrastructure, so they stay out of Changes.

**Providers** is what the root actually talks to, read from the plan's provider
blocks: every `provider` block including each alias, its registry address and
version constraint, its literal settings, and how many resources it owns.
Values whose key name looks like a credential are withheld, since terraform
does not mark provider blocks as sensitive.

Without `--show-sensitive`, sensitive attribute values are redacted before
anything is written to disk. See [security.md](security.md).
