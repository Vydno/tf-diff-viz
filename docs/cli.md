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
| `--repeat-threshold <n>` | `5` | An attribute change made identically to at least this many updated or replaced resources is listed once under Repeated changes and folded out of the cards of updates; `0` turns it off |
| `--title <text>` | `Terraform plan` | Report heading |
| `--theme <name>` | `terraform` | Colour theme the report opens with: `terraform`, `github` or `aws` |
| `-q, --quiet` | off | Print only the output path, for scripting |

```bash
open "$(tf-diff-viz tfplan --quiet)"
```

## What you are looking at

Each workspace has a row of tabs: Changes, Outputs, Drift, Data reads and
Providers, each with a count. A tab whose section is empty is left out; Changes
is always there. A link of the form `#<workspace>/<tab>` opens that tab.

**Changes** is the plan itself, folded by module, then resource type, then
resource. *Group by* regroups it by type, by action or not at all; *Expand to*
opens every fold down to modules, types, resources or attributes. The sidebar
outlines the workspace's modules and types, with counts of destroys and replaces
on those that have them; it is shown even when there is only one workspace. A
banner above the changes links the first three destroys and replaces by address
and has a *Show only these* button that filters the view down to them. Destroys
and replaces are open on arrival when there are at most 10 of them; with more,
their cards start closed. Search covers addresses and attribute values, and
filters work per action. Short values show inline; embedded JSON documents such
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
why. Sensitive
values and values known only after apply are never diffed or measured. The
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
destroy or replace that is not reviewed yet. While a search, pill, *List* or
*Show only these* filter is on, both mark only the cards it shows, and the
button says so (*Mark 3 shown reviewed*); a module turns *✓ Reviewed* only
once all its cards are, and clicking that clears the whole module. A repeated
change's *Mark reviewed* covers the resources whose every change is that
repeated one. Groups, outline nodes and the sidebar's progress box count what
is reviewed, the box adds *Next unreviewed* and *Destructive first*, and *Hide
reviewed* in the toolbar takes reviewed cards, and groups with nothing else to
show, out of view. Keyboard: `j`/`k` next and previous card, `[`/`]` next and
previous group, `o` open or close, `v` mark the card, `Shift+V` mark the
module, `n` next unreviewed, `/` search; a switch in the shortcut legend at
the end of the page turns these off and is remembered. Marks are kept in the browser per repository,
commit and workspace (see [security.md](security.md#review-marks-stay-in-the-browser));
a mark lapses when the resource's change reads differently in a later run of
the same commit, so a card that changed comes back unreviewed.

**Outputs** and **Drift** list changed outputs and the changes terraform found
outside terraform during refresh. **Data reads** lists the data sources the plan
will read; reading one changes no infrastructure, so they stay out of Changes.

**Providers** is what the root actually talks to, read from the plan's provider
blocks: every `provider` block including each alias, its registry address and
version constraint, its literal settings, and how many resources it owns.
Values whose key name looks like a credential are withheld, since terraform
does not mark provider blocks as sensitive.

Sensitive attribute values are redacted before anything is written to disk. See
[security.md](security.md).
