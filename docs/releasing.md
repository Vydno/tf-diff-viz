# Releasing

For maintainers. A release is one run of the `release` workflow
(`.github/workflows/release.yml`) on a commit of `main`. It checks the commit,
builds the assets, drafts the release, waits for a reviewer, publishes, and moves
the major tag. What a version number promises is in [versioning.md](versioning.md).

## Before the first release

Set up once, in the repository's settings. The workflow does not check for either.

1. **Environment** `release`, with required reviewers and `main` as the only
   deployment branch. This is what makes a release a reviewed step: the run
   waits for it with the draft ready. GitHub creates a missing environment by
   itself, without reviewers, and the run would then not wait.
2. **Tag ruleset** for `v*.*.*`, with *Restrict updates* and *Restrict deletions*
   and nobody in the bypass list. The pattern leaves out `v1`, which has to move.
   Leave *Restrict creations* off unless the workflow can be let through: it
   creates the tag with `GITHUB_TOKEN`.

Do not turn on immutable releases without trying it: `v1` has no release of its
own, but that a tag like it can still move then has not been checked.

## Making a release

1. On a branch, set the version in all its places and rebuild:

   ```bash
   npm version 1.0.0 --no-git-tag-version   # package.json and package-lock.json
   # set VERSION in the version.ts under src/ to the same
   npm run build
   ```

2. In `CHANGELOG.md`, move what ships from *Unreleased* to a `## 1.0.0` section,
   with the date if you like: `## 1.0.0 - 2027-01-31`. That text becomes the
   release notes as it is.
3. Get the pull request reviewed and merged. On `main`, `npm run release:check --
   --tag v1.0.0` lists everything that would stop the release, and `npm run
   release:assets` builds the assets into `release-out/`.
4. Actions → *release* → *Run workflow*, on `main`, with the tag `v1.0.0`.
5. When the run waits at *publish the release and its tag*, open the draft it
   links to. Read the notes, look through the assets, and approve the run.
6. The run ends when the three actions have run from the new tag and from `v1`.

If the run fails before *publish*, nothing is public: delete the draft if there is
one, fix the cause and run it again. If `main` got a change to a workflow file
while the run was waiting, GitHub may refuse to let it tag the older commit;
delete the draft and start again from `main`.

### Dry run

Do the same with a pre-release version, `1.0.0-rc.1` in step 1 and `v1.0.0-rc.1` in
step 4. The branch need not be merged: pick it in *Run workflow*. The changelog
section of `1.0.0` is used unless there is one for `1.0.0-rc.1`. The run stops at
the draft. A draft has no tag, so nobody can use it by accident, and `v1` does not
move. An asset set that is missing is reported and listed in the manifest. Delete
the draft when done; publishing it by hand would create the tag.

The branch must not change files under `.github/workflows/` compared with `main`:
GitHub does not let the workflow's token make a release of such a commit.

## What the workflow does

| Job | Token | Does |
| --- | --- | --- |
| build | read | The tag is a version, equal to the one in `package.json`, `package-lock.json` and `tf-diff-viz --version`, and is not taken; the changelog has a section; the commit is on `main` (not asked of a pre-release). Types, tests, and a rebuild that changes no file. Builds the assets. |
| try-commit | read | Runs the three actions from the commit. |
| draft | write | Creates the draft and compares GitHub's hash of every asset with the files the run built. A dry run ends here. |
| publish | write | After approval, compares the draft with the files the run built again, and its target and tag with the commit. Publishes it, which creates the tag, and compares once more. |
| try-tag | read | Runs the three actions from the tag. |
| major | write | Moves the major tag, if it should move. |
| try-major | read | Runs the three actions from the major tag. |

### Why the three actions work

`uses: Vydno/tf-diff-viz@v1` makes the runner download the repository as it is at
that tag and run what `action.yml` names: `dist/index.mjs`. `/aggregate` and
`/discover` are the same with the `action.yml` in those directories. Nothing is
installed or built, so an action works at a tag only if its bundle is committed
there. Hence the check that a rebuild changes nothing, and never add
`export-ignore` for those files.

`uses:` takes no expression, so a workflow cannot name a tag it has just made. The
*try* jobs (`.github/workflows/try-actions.yml`) find the
commit of the tag, download its archive from GitHub, and run the actions from it on
a fixture. They fail if a branch has the same name as the tag. A
draft has no tag, so there they use the commit. To try any
tag or full commit SHA by hand, run the *try-actions* workflow.

### When the major tag moves

| Released | State | `v1` |
| --- | --- | --- |
| `v1.0.0` | no `v1` yet | created |
| `v1.1.0` | `v1` at `v1.0.0` | moves |
| `v1.1.1` | `v1` put back from `v1.1.0` to `v1.0.0` | moves |
| `v1.0.1` | `v1.1.0` exists | stays |
| `v1.1.0-rc.1` | any | stays |
| `v2.0.0` | `v1` at `v1.4.0` | stays; `v2` is created |
| `v0.2.0` | any | stays; there is no `v0` |
| `v1.1.0` | `v1` at a commit that is no `v1.x.y` | the release is refused |

A fix for an older version is not something the workflow makes: it releases from
`main`. Release the fix as the next version instead.

## Undoing a bad release

Do not repair the version. Put `v1` back, then release the next one.

1. Send `@v1` users back to the last good version:

   ```bash
   good=$(gh api repos/Vydno/tf-diff-viz/commits/v1.0.0 --jq .sha)
   gh api -X PATCH repos/Vydno/tf-diff-viz/git/refs/tags/v1 -f sha="$good" -F force=true
   ```

2. Say so on the bad release, and stop offering it as the latest:

   ```bash
   gh release edit v1.1.0 --prerelease --notes "Do not use: <reason>. Use v1.0.0 or v1.1.1."
   gh release edit v1.0.0 --latest
   ```

3. Fix it on `main` and release `v1.1.1`. That moves `v1` forward again.

If the run failed at *try-tag*, `v1` has not moved, so start at step 2.

### If the release was tampered with

The *publish* job compares the release with the files its own run built. Do not
edit the assets of a draft: that fails it too. Its log names every difference.

- **Failed before publishing** (*The draft is still what this run built*): nothing
  is public. Find out who changed the draft or made the tag, delete the draft, and
  run the workflow again. If somebody made the tag at another commit, the version is
  taken: release the next one.
- **Failed after publishing** (*What was published is what this run built*): the
  release is public with something this run did not build, and `v1` has not moved.
  If the log shows only a failed request, run the failed job again: it compares and
  does not publish twice. Otherwise hide the release at once, keeping it as evidence:

  ```bash
  gh release edit v1.1.0 --draft
  gh release edit v1.0.0 --latest   # the last good one, if there is one
  ```

  The tag stays, and the version is not used again. Find out who changed it, take
  away their access or token, and release the next version.

The comparison ends with the run. Someone with write access can still replace an
asset later; the hashes to check against are in the run's `release` artifact, which
is kept for 30 days, and a rebuild of the tag gives the same ones.

**Never move or delete a published full version**, such as `v1.1.0`, and never
release other content under its number. People pin it because it does not change,
and copies of its assets are checked against its hashes.

## The assets

`scripts/release-assets.mjs` builds them. Its `ASSET_SETS` is the one list of what a
release carries:

| Set | Found in | Assets |
| --- | --- | --- |
| browser | `browser/dist/*.mjs`, built by the script | `tf-diff-viz-browser.mjs` |
| showcase | `examples/plans/<plan>/`: `plan.json` or `plan.json.gz`, optionally `modules.json` and `base-modules.json` | `plan-<plan>.json[.gz]`, `modules-<plan>.json`, `base-modules-<plan>.json`, `report-<plan>-<theme>.html` |
| screenshots | `media/dist/screenshots/*.png`, from `npm run media` | `screenshot-<name>.png` |
| clip | `media/dist/clip/`: `.webm`, `.mp4` and a `.png` poster, from `npm run media` | `clip-<name>.<ext>` |

A full release needs every set. A file of another type in one of these directories,
two assets with the same name, an empty file or a plan that does not render fails
both a release and a dry run.

There is a report for each theme, and it is the same page each time except for the
theme it opens with: every report holds all themes, and light and dark, and lets
the reader switch. A choice the reader made before, on the same origin, wins over
the file's.

### The manifest

`tf-diff-viz-manifest.json` is the one file a program has to read to copy a
release's assets, as the product page does. Each asset is at
`https://github.com/Vydno/tf-diff-viz/releases/download/<tag>/<name>`.

```json
{
  "schema": 1,
  "product": "tf-diff-viz",
  "version": "1.0.0",
  "tag": "v1.0.0",
  "commit": "06ef1776a65b4a024b4cbd7cd1a2c8c9c827afa8",
  "date": "2027-01-31T10:00:00.000Z",
  "missing": [],
  "assets": [
    {
      "name": "report-mixed-aws.html",
      "kind": "showcase-report",
      "plan": "mixed",
      "theme": "aws",
      "size": 304263,
      "sha256": "<64 hex digits>"
    }
  ]
}
```

| Field | |
| --- | --- |
| `schema` | 1. Fields and kinds can be added under the same number, so ignore those you do not know. |
| `version`, `tag`, `commit` | What the assets were built from. |
| `date` | When the commit was made, in UTC. Also the time shown in the reports. |
| `missing` | `{ "set", "reason" }` for each set a dry run went without. Empty in a full release. |
| `assets[].name` | The asset's name, unique also when case is ignored: letters, digits, `.`, `_` and `-`. Sorted by it. |
| `assets[].kind` | `browser-bundle`, `showcase-plan`, `showcase-modules`, `showcase-base-modules`, `showcase-report`, `screenshot`, `clip` or `clip-poster`. |
| `assets[].plan` | The showcase plan it belongs to, on the `showcase-` kinds. |
| `assets[].theme` | The theme a `showcase-report` opens with. |
| `assets[].size`, `assets[].sha256` | Bytes, and their SHA-256 in lowercase hex. |

It lists every asset but itself and `SHA256SUMS`. That file covers the manifest
too, and works with `sha256sum --check SHA256SUMS`.

The same commit gives the same manifest and the same files, because the only date
in them is the commit's. For the screenshots and the clip that is up to `npm run
media`.
