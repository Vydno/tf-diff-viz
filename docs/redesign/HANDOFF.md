# tf-diff-viz: reader for large plans — implementation handoff

Goal: make the HTML report readable for plans with hundreds of resources and dozens of large outputs, and add review tracking.
The design is in `design/*.html` (open each in a browser) and `screenshots/*.png`.
The numbers in the mockups are invented for illustration, but they add up (e.g. 38 + 212 + 4 + 7 = 261). They are not fixtures.

| Mockup | What it shows |
|---|---|
| `design/Main.html` | Changes tab: sidebar (workspaces, review progress, outline), header, risk banner, section tabs, toolbar, repeated changes, module › type › resource folds, review buttons |
| `design/Resource.html` | One resource card fully open: update with a long YAML value, replace with "why replaced" |
| `design/Outputs.html` | Outputs tab: table + detail pane for the selected output |
| `design/Drift.html` | Drift tab: one row per drifted resource with what the plan does about it |
| `design/Modules.html` | Modules tab: module calls, source, constraint, resolved version, version on main |
| `design/Structure.html` | Element tree, default fold rules, performance notes (Ukrainian) |

The mockups use inline `style=""` for speed of drawing. **Do not copy that into the renderer**, see Constraints.

---

## Constraints (hard)

1. **CSP stays as is.** `style-src` and `script-src` are sha256 hashes of `STYLESHEET` and `CLIENT_SCRIPT` (`src/core/render/html.ts`). Inline `style` attributes are blocked by this CSP, so every visual comes from classes in the stylesheet. The two dynamic exceptions in the mockups (progress bar width, review state colours) must be done with classes or `<progress>`/`<meter>`, or by setting `element.style.width` from the client script. CSSOM writes from script are allowed under a hash-only `style-src`. Verify that in a browser.
2. **No new runtime dependencies, no external requests.** The page must work from disk and from a bare bucket.
3. **Escape everything.** Every value from the plan goes through `escapeHtml`. Extend `scripts/xss-check.ts` with the new surfaces: module sources, output keys, YAML/JSON lines, drift attribute paths.
4. **All three skins × light/dark.** New tokens or classes get values in `src/core/render/skins.ts` / `theme.ts` for terraform, github and aws, in both modes. The mockups are drawn in GitHub light.
5. **Client script style.** Keep the current approach: one IIFE in `src/core/render/client.ts`, no framework, no build step for the client.
6. **Sensitive values** stay redacted exactly as now (`toOutputChange`, `diffAttributes`).

---

## Phased plan (one PR per phase)

### Phase 1: section tabs and hash routing
- Replace the `Diff | Providers` tabs in `renderWorkspace` with: **Changes · Outputs · Drift · Modules · Data reads · Providers**, each with a count. Hide a tab whose count is 0, except Changes.
- Move `renderOutputs` and `renderDrift` out of the diff panel into their own panels.
- Data reads: resources with `mode === "data"` or `action === "read"`. Today they are dropped unless `includeDataSources`. Keep them in a separate list on the report.
- Hash format: `#<ws>/<tab>[/<anchor>]`. The existing `#<ws>` and `#<resource-anchor>` links must keep working (`openFromHash`).

### Phase 2: three-level folding in Changes
- Group: module → resource type → resource. Today `groupByModule` gives one flat level. Add `groupByType` inside it.
- Module group and type group are `<details>`. Summary contains: name, count badge, mini counts `+ ~ ± -`, "x of N reviewed" (Phase 4), and for type groups a hint such as "most changed: values (30), version (12)" (top 2 attribute paths by frequency).
- Resource row (`<details>` summary, one line): action tag, address with the `module.x.` prefix dimmed, up to 3 chips with changed top-level attribute paths and `+N` for the rest, "forces replacement" flag, `~n +n -n` attribute counts, Reviewed checkbox.
- Toolbar additions: **Group by** (Module › type / Type / Action / Flat), **Expand to** (Modules / Types / Resources / Attributes), **Hide reviewed**, **Fold repeated changes**.
- Sidebar **Outline**: tree module › type with "reviewed/total" per node and red/purple markers where a group holds delete/replace. Click: scroll to the group and open it. Keep the sidebar sticky with its own scroll, as now.
- Risk banner: list destroy/replace addresses as links (first 3, then "+N more") and a **Show only these** button that sets an action filter of delete ∪ replace.

Default open state (rendered server-side, overridable from the toolbar):

| Level | Default |
|---|---|
| Module groups | all open if the workspace has ≤ 40 changed resources; otherwise only modules containing delete/replace |
| Type groups | open if ≤ 8 resources or contains delete/replace |
| Resource rows | delete and replace open, the rest closed (the existing `AUTO_EXPAND_LIMIT` logic still caps this) |
| Long values | > 20 lines: only changed lines with 3 lines of context |
| Computed / unchanged | always closed |
| Search hits | auto-open if ≤ 12 (keep `AUTO_OPEN_LIMIT`) |

### Phase 3: repeated changes
- In `parse.ts`, after building resources, compute patterns: key = `attr.path + kind + stableJSON(before) + stableJSON(after)`. A pattern with ≥ 5 resources (option `repeatThreshold`) becomes a **RepeatedChange** `{ path, kind, before, after, addresses[], modules[] }`.
- Render a "Repeated changes" card at the top of Changes: the diff line once, "N resources · M modules", **List** (filters to those addresses) and **Mark reviewed** (marks the pattern; see Phase 4).
- With "Fold repeated changes" on, those attribute rows are hidden inside cards and replaced by one line: "+1 repeated change folded (tags.CostCenter)". A resource whose only changes are repeated ones gets an "only repeated changes" chip.
- Exclude sensitive and unknown values from pattern matching.

### Phase 4: review state
- State lives in `localStorage` under `tf-diff-viz:review:<repo>:<sha>:<ws-slug>` as a set of resource anchors. Same try/catch pattern as the theme. If storage is unavailable, keep it in memory.
- **Resource:** checkbox "Reviewed" in the row summary; a reviewed row is dimmed. Clicks on the checkbox must not toggle the `<details>`: call `stopPropagation` and check the summary click target.
- **Module:** button in the module summary. Label "Mark module reviewed" while partial; "✓ Reviewed" (pressed, green) when all its resources are reviewed; clicking that clears the whole module. Keyboard: `Shift+V` on the focused module or resource.
- **Whole plan:** "Mark plan reviewed" next to the workspace title and "Mark entire plan reviewed" in the sidebar Review box. If any delete/replace is unreviewed, show a `confirm()`: "N destroy/replace not reviewed yet. Mark everything reviewed?"
- **Progress:** sidebar Review box with "61 of 261 reviewed", a bar, "x of y modules fully reviewed", **Next unreviewed** (`n`), **Destructive first** (jump to the first unreviewed delete/replace). The outline counters and module summaries update live.
- Keyboard: `j`/`k` next/previous resource, `[`/`]` previous/next module, `o` open/close, `v` toggle reviewed, `Shift+V` module, `n` next unreviewed, `/` focus filter. Ignore keys while focus is in an input. Bind on `document`, scoped to the visible workspace.

### Phase 5: resource card internals (`renderResource`)
Order inside an open card:
1. Card toolbar: Unified | Split, Wrap long lines, Copy address, Link (the existing anchor button).
2. **Replace summary** (replace only): why (`actionReasonText`), order (create-before-destroy or destroy-then-create), "referenced by" only if cheaply available; otherwise omit it.
3. **Forces replacement**: attributes in `forcesReplacementPaths`.
4. **Changed attributes**: the rest, with computed `(known after apply)` ones last.
5. **Long values**: any string value that parses as JSON or YAML, or has > 3 lines, or is base64 that decodes to printable text, is shown as a line diff:
   - implement a small Myers/LCS line diff in `src/core/util.ts` (no dependency);
   - old/new line-number gutters, `-`/`+` rows, unchanged runs folded into "⋯ N unchanged lines (a–b)" buttons, 3 lines of context;
   - header: format chip, size, `-x +y`, "Expand all N lines", "Copy after";
   - JSON is pretty-printed with sorted keys on both sides before diffing so key order noise disappears.
6. **Nested blocks**: group attrs by first path segment when it is a block or list of objects (`root_block_device[0].*`, `set[…]`). Each is a `<details>` with "x changed · y unchanged".
7. **Unchanged attributes (N)**: closed. Today only `unchangedCount` exists; add `unchangedPaths` (names only, capped at 50) if cheap.

### Phase 6: Outputs tab
- Table: Output (name + derived type such as `map(object)`, `list(string)`, `string · sensitive`), Change, Size (bytes of `JSON.stringify(after ?? before)`), Summary ("3 keys changed, 1 added", "2 of 6 items changed", "→ (known after apply)", "(sensitive value)").
- Filters: Changed / All (requires keeping no-op outputs in the report), Sensitive, sort by size (default) / name / change.
- Detail pane for the selected row: **Structure** (each map/object key as `<details>`, changed keys open, unchanged keys folded into one line listing the first names) | **Raw JSON** (line diff from Phase 5). `j`/`k` move between outputs.
- Below 900 px the detail pane stacks under the table.

### Phase 7: Drift tab
One row per drifted resource with an **outcome** badge:
- **Plan reverts it**: the same address is in `resource_changes` with update/replace touching at least one drifted path;
- **Kept by ignore_changes**: the address is in `resource_changes` as no-op, or none of the drifted paths are in the planned change. Label this "Not reverted by this plan" unless ignore_changes can actually be confirmed from configuration;
- **Deleted outside, will be recreated**: drift action is delete and a create is planned for the same address.

Row summary: address, short description of what changed, outcome badge. Open: diff lines plus "See planned change in Changes" link to the resource anchor. Filter buttons by outcome.

### Phase 8: Modules tab
Data sources (the plan alone is not enough):

| Column | Source |
|---|---|
| Module call tree, source, constraint | plan JSON `configuration.root_module.module_calls[*].{source, version_constraint, module}` (recursive) |
| Resolved version | `.terraform/modules/modules.json` (`Modules[].{Key, Source, Version}`), written by `terraform init`. Key `eks.kms` ↔ address `module.eks.module.kms`. For git sources, take `?ref=` from the source. |
| On main | the same `modules.json` from a base-branch run. Optional input; hide the column if absent. |
| Resources changing | count from `resources` by `module` prefix |

- New CLI/action inputs: `modules-json` (path, default: look next to the plan for `.terraform/modules/modules.json`), `base-modules-json` (optional).
- Classify source: registry / git / local / other. Classify bump vs main with semver: major (red) / minor / patch / same / n/a.
- Banner above the table for any major bump: module, old → new, resources affected, "Open in Changes" (sets module filter), registry link via `safeHttpUrl` for registry sources only.
- Filters: All, Changed vs main, Major, Not versioned (local). Tree / Flat toggle.
- Footnote explaining the data sources (copy from the mockup).
- Bonus, same pattern: provider versions from `.terraform.lock.hcl` into the Providers tab.

### Phase 9: performance and PR comment
- **Lazy bodies:** render each resource card body inside `<template>` and move it into the `<details>` on first open. On page load the DOM holds only rows. The same applies to output detail and long values.
- **Search index:** one `<script type="application/json" id="search-index">` with `[anchor, address, type, action, paths…]` instead of `data-search` on each node. Check that a non-executable JSON block is not blocked by the CSP.
- Target: a 2,000-resource plan (`maxResources` default) opens in < 1 s and filters in < 100 ms on a laptop.
- **Markdown comment** (`src/core/render/markdown.ts`): for large plans post only the summary line, the destructive list, repeated changes and module major bumps, then a link to the HTML report. Stay under GitHub's 65,536-character comment limit; if the full diff would exceed ~60k, switch to the summary format automatically.

---

## Tests and acceptance
- Add a synthetic fixture generator (`scripts/gen-large-plan.ts`) producing about 300 resources across 6 modules, 40 outputs (some > 10 KB), drift of each outcome kind, a `modules.json` and a base `modules.json`. Use it for preview and snapshot tests.
- Unit tests: line diff (including empty, identical, all-changed), repeated-change grouping, output size and type derivation, drift outcome classification, module tree from `module_calls` + `modules.json` key mapping, semver bump.
- `scripts/xss-check.ts` covers every new rendered string.
- Counts shown in tabs, chips, outline, module summaries and review progress must agree with each other (assert in a test from the rendered HTML).
- Keyboard and review state work with storage disabled.
- Visual check in all 3 skins × light/dark and at 1440, 900 and 390 px width.

## Open questions for the owner
1. Review state is per browser (localStorage). Is that enough, or should it be exportable (e.g. a "copy review summary" for the PR)?
2. "Kept by ignore_changes": label it as a guess, or parse `lifecycle.ignore_changes` from `configuration` to confirm?
3. Repeated-change threshold: 5 resources by default?

## Status
Phases 1–8 are done (#2, #3, #4, #5, #7, #8, #9, #10). Phase 9 is done on `OSA/redesign-phase-9`, measured in headless Chrome on the generated plan at 300, 2,000 and 20,000 resources, with and without 4× CPU throttling. Where it differs from the plan above:
- **Lazy bodies: not shipped.** Closed cards' bodies in `<template>` made a 2,000-resource page load about 16 % sooner and filter about twice as fast, but Chrome's find in page and text-fragment links no longer reached the text of a closed card (today they open it), and Expand all on a freshly loaded page took 2.7 times as long (2,000 resources, 4× throttle: 0.43 s → 1.2 s; 20,000 unthrottled: 1.0 s → 3.0 s). Opening the cards a slice per frame kept the longest frame under today's at 2,000 but not at 20,000. `content-visibility: auto` on open bodies made Expand all fast but moved a linked card under the pinned bars and made the page jump while scrolling up. The page keeps every body in the document.
- **Search index: not shipped.** One `application/json` block per page instead of `data-search` filtered no faster, made the script's start slower (2,000 resources, 4× throttle: 105 → 223 ms) and saved under 1.5 % gzipped.
- **Other client changes: none.** Skipping two forced layouts while the script starts moved that work into the first frame: the script finished 45 ms sooner, the page was ready no sooner. Filtering without walking every group's subtree was within noise.
- At 2,000 resources, as measured again in review on the generated page: ready in a median of about 135 ms unthrottled, and in 0.6–0.97 s at 4× CPU throttle (median about 0.89 s); a filter keystroke takes 4–18 ms unthrottled and 24–125 ms at 4×. The target is met unthrottled; at 4× throttle the page still opens in under 1 s, but a filter keystroke can exceed 100 ms.
- **Markdown comment: shipped.** The full diff while the whole comment fits in `GITHUB_COMMENT_LIMIT − 2000` characters, else the summary format: marker, title, totals and warnings, a sentence saying it is a summary, the workspace table, then per workspace (errored and destroying first) destroyed or replaced, repeated changes, major module version changes and, room allowing, an *All N resources* fold with every change on one line; footer last. Its steps: lists complete with as many address lines as fit (the same number per workspace); destroyed or replaced complete, the other lists as long as fit; every list cut to one length, down to one; whole workspace folds left out from the end with a "+N more workspaces" line; the table cut at a row, errored and destroying rows first, saying how many of the rows left out destroy; whole blocks only as a last resort. No step cuts inside a fold, code block or HTML comment, and a workspace with nothing to list gets no fold. The aggregate check run's summary is the same format, the job summary keeps its one-line-per-change step, and every level below the full diff says so. Limits are counted in UTF-16 units for the comment and UTF-8 bytes for the job summary and check runs. Every markdown output puts totals and warnings before the table (a deliberate change in the full diff of several workspaces), neutralises markup, links and mentions in workspace labels, and writes line breaks in one-line model strings as ⏎. Rendering 3,000 workspaces takes under twice as long as before (median of five cold runs: comment 15.9 → 22.8 ms, job summary 15.1 → 25.8 ms, check run 15.5 → 24.5 ms); 20,720 resources take 1.1–1.4 times as long.
