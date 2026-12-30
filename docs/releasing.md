# Releasing

For maintainers. A release is one run of the `release` workflow
(`.github/workflows/release.yml`) on a commit of `main`. It checks the commit,
builds the assets, drafts the release, waits for a reviewer, publishes, and moves
the major tag. What a version number promises is in [versioning.md](versioning.md).

## What protects a release

The checks in the workflow and the reviewers of the `release` environment guard the
normal path against mistakes. They do not guard the repository against somebody who
may write to it. **Write access is enough to move `v1`**, and so to run other code
in every workflow that uses it:

- *Run workflow* runs the workflow file of the branch picked. Whoever can push a
  branch can run a copy of `release.yml` without the environment and without the
  checks. The environment's rules hold only for jobs that name it.
- The same person can leave Actions out of it and push the tag `v1`, or a new tag
  such as `v1.0.1`, from their own machine.

So keep the list of people, teams, apps and deploy keys with write access short.
That is the real limit; the setup below makes the normal path a reviewed one and
the published versions fixed.

### Before the first release

The owner sets this up once, in the repository's settings. The workflow checks the
two items of step 2 marked with a star, and refuses a full release without them; a
dry run is only warned.

1. **Write access**: under *Collaborators and teams* and *Deploy keys*, remove
   whoever does not need it. Under *Actions → General*, set the workflow
   permissions to read, which every workflow here is content with.
2. **Environment** called `release`:
   1. *Required reviewers*\*: the people who may approve a release. One approval is
      enough for GitHub, whatever their number.
   2. *Prevent self-review*: on, or whoever starts a release can approve it. A
      release then takes two people.
   3. *Allow administrators to bypass configured protection rules*: off.
   4. *Deployment branches and tags*\*: *Selected branches and tags*, with the branch
      `main` and nothing else. *Protected branches only* is not the same: while no
      branch has a protection rule, it lets every branch through.
3. **Tag ruleset for the versions**, active, target `v*.*.*`: *Restrict updates* and
   *Restrict deletions*, and nobody in the bypass list. Nobody can then move or
   delete a published version, which the workflow never does. Leave *Restrict
   creations* off: the workflow creates the tag.
4. **Tag ruleset for the major tags**, active, target `v*` without `v*.*.*`:
   *Restrict deletions*, and nobody in the bypass list. Leave *Restrict creations*
   and *Restrict updates* off: the workflow creates `v1` and moves it.

GitHub's pages: [environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments),
[rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository).

Do not turn on immutable releases without trying it. They would fix the assets of a
published release too, but that `v1`, which has no release of its own, can still
move then has not been checked.

### What is still possible after that

- Anyone with write access can move `v1`, create a version tag that no release
  belongs to, change a draft, and replace the assets, title and notes of a
  published release.
- An administrator can change or remove every one of these settings.
- A pull request that changes the workflow or the scripts takes one approval on
  `main`, and the next release runs what it brought.

### Closing the tags to writers

Steps 3 and 4 leave creating versions and moving `v1` open because a ruleset that
restricts them stops the workflow as well, unless what the workflow signs in as is
in the bypass list. The choices:

- **The workflow's own token.** GitHub's page on rulesets lists as eligible: roles,
  teams, GitHub Apps and Dependabot. It does not say whether the built-in *GitHub
  Actions* app, which `GITHUB_TOKEN` belongs to, is one of those Apps, and
  other projects report both that the API refuses it and that it was accepted; it
  has not been tried here. It would not help either way: every workflow on every branch has that
  identity, so whoever can push a branch would have the bypass.
- **A role**, such as administrators. The workflow has none, so somebody would have
  to publish and move `v1` by hand.
- **A GitHub App of its own: recommended, not set up yet.** An App installed on this
  repository alone, with *Contents: write*, and its private key a secret of the
  `release` environment. A job gets that secret only from `main` and after the
  approval. The App alone would be in the bypass list of two more rulesets:
  *Restrict creations* for `v*`, and *Restrict updates* for `v*` without `v*.*.*`.
  Those of steps 3 and 4 stay without a bypass. The *publish* and *major* jobs would
  use a token of the App, and *major* would have to name the environment too, which
  asks for a second approval. What stays possible then is what an administrator can
  do, what is merged to `main`, and replacing the assets of a release.

## Making a release

1. On a branch, set the version in all its places and rebuild:

   ```bash
   npm version 1.0.0 --no-git-tag-version   # package.json and package-lock.json
   # set VERSION in src/version.ts to the same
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
   links to. Read the notes, look through the assets, and approve the run. Do not
   edit the draft: publishing sets the title, the notes and the pre-release mark
   from the commit again. To change the notes, change `CHANGELOG.md` and start over.
6. The run ends when the three actions have run from the new tag and from `v1`.

If a job fails, see [When a job fails](#when-a-job-fails).

**One run at a time.** A run that waits for approval, for up to 30 days, keeps every
other run of this workflow waiting, a dry run and an urgent fix included. Only one
can wait: a third run cancels the second. If a release is not going to be approved,
open its run and press *Cancel workflow* (or `gh run cancel <run id>`), then delete
its draft.

### Dry run

Do the same with a pre-release version, `1.0.0-rc.1` in step 1 and `v1.0.0-rc.1` in
step 4. The branch need not be merged: pick it in *Run workflow*. The changelog
section of `1.0.0` is used unless there is one for `1.0.0-rc.1`. The run stops at
the draft, and only warns when the environment is not set up. A draft has no tag, so nobody can use it by accident, and `v1` does not
move. An asset set that is missing is reported and listed in the manifest. Delete
the draft when done; publishing it by hand would create the tag.

The branch must not change files under `.github/workflows/` compared with `main`:
GitHub does not let the workflow's token make a release of such a commit.

## What the workflow does

| Job | Token | Does |
| --- | --- | --- |
| build | read, also of Actions, for the environment | The tag is a version, equal to the one in `package.json`, `package-lock.json` and `tf-diff-viz --version`, and is not taken; no branch is called like it or like the major tag; the changelog has a section; the commit is on `main` (not asked of a pre-release). The `release` environment has reviewers and is for `main` only (a pre-release is warned). Types, tests, and a rebuild that changes no file. Builds the assets. |
| try-commit | read | Runs the three actions from the commit. |
| draft | write | Creates the draft, uploads the assets in batches, and compares the title, the notes, the pre-release mark and GitHub's hash of every asset with what the run built. A dry run ends here. |
| publish | write | After approval, compares the draft with the files the run built again, and its target and tag with the commit. Publishes it with the run's own title and notes, which creates the tag, and compares once more, the text included. |
| try-tag | read | Runs the three actions from the tag. |
| major | write | Moves the major tag, if it should move and the release has not been withdrawn. |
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
a fixture. They fail if a branch has the same name as the tag, for one made since *build*
looked. A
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
| `v1.1.0` | its release is a draft, marked as a pre-release or deleted | stays; the job fails |

A fix for an older version is not something the workflow makes: it releases from
`main`. Release the fix as the next version instead.

### The upload

A release has about 212 files, some 75 MB. GitHub's limits, as documented:

- 1000 assets in a release, each under 2 GiB, and no limit on the total
  ([about releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases#storage-and-bandwidth-quotas)).
- "In general" 80 requests a minute and 500 an hour that create content, and less for
  some endpoints, which are not named. After a refusal, wait at least a minute, and
  longer each time
  ([rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api#about-secondary-rate-limits)).
- 1000 requests an hour with `GITHUB_TOKEN` in one repository (the same page).
- The text of a release: 125,000 characters. That one is not documented; it is what
  the API answers. The first job checks it.

So `scripts/release-upload.mjs` sends 40 files, waits a minute, and so on: about six
minutes. When a batch fails it asks GitHub what it holds, waits 1, 2, 4 and then 8
minutes, and sends only what is missing, broken or different. It never touches a
published release. Two whole uploads fit in an hour, a third would pass 500.

## When a job fails

*Re-run failed jobs* continues with the files the run built. Do that only where the
table says so, and **never re-run a job of a version that was withdrawn**. The
scripts refuse to publish or to follow one, but do not count on it.

| Failed | What is left | What to do |
| --- | --- | --- |
| build | Nothing. | Fix what the log lists and start a new run. |
| try-commit | Nothing. | The actions do not run from this commit. If the log shows a failed request, re-run the job; otherwise fix it on `main` and start a new run. |
| draft | Usually a draft, perhaps with part of the assets. It is not public. | Delete the draft, then re-run the job. *There is no release for this version yet* fails while a draft is there. |
| publish, rejected or not approved in time | The draft. | Delete it. Start a new run when ready. |
| publish, at or before *Publish it* | Nothing public, unless the log shows that the request went out: look at the release's page. | After a failed request, re-run the job. If the comparison failed, see [below](#if-the-release-was-tampered-with). If `main` got a change to a workflow file while the run waited, GitHub may refuse to tag the older commit: delete the draft and start a new run. |
| publish, after *Publish it* | The version is public. `v1` has not moved. | After a failed request, re-run the job: it does not publish twice. Otherwise see [below](#if-the-release-was-tampered-with). |
| try-tag | The version is public. `v1` has not moved. | After a failed request, re-run the job. If the actions do not work, undo the release from step 2. |
| major | The version is public. `v1` has not moved, or, after a failed request, may have. | Re-run the job: it decides again from the tags there are, and does nothing when `v1` is there already. If it refused, the log says what to put right. |
| try-major | The version is public and `v1` has moved to it. | After a failed request, re-run the job. Otherwise `@v1` users have a broken version now: undo it from step 1. |

## Undoing a bad release

Do not repair the version. Put `v1` back, then release the next one.

1. Send `@v1` users back to the last good version:

   ```bash
   good=$(gh api repos/Vydno/tf-diff-viz/commits/v1.0.0 --jq .sha)
   gh api -X PATCH repos/Vydno/tf-diff-viz/git/refs/tags/v1 -f sha="$good" -F force=true
   ```

   If the bad version was the first, there is nothing to go back to: go on, and hurry
   with step 3.

2. Mark the bad release as a pre-release, say so on it, and stop offering it as the
   latest. The mark is what the *major* job looks at: a full version is never a
   pre-release otherwise.

   ```bash
   gh release edit v1.1.0 --prerelease --notes "Do not use: <reason>. Use v1.0.0 or v1.1.1."
   gh release edit v1.0.0 --latest
   ```

3. Fix it on `main` and release `v1.1.1`. That moves `v1` forward again.

Do not run any job of the withdrawn version's run again. The *major* job refuses
while the mark is there, or the release is hidden or deleted, but taking the mark
off again would let it move `v1` back to the bad version.

### If the release was tampered with

The *publish* job compares the release with what its own run built: the name and the
SHA-256 of every asset, the target commit and the tag, and, once it is published, the
title, the notes and the pre-release mark. Its log names every difference in those
and looks at nothing else. Other text on the draft is only a warning, because
publishing sets it. Do not edit the assets of a draft: that fails the job too.

- **Failed before publishing** (*The draft is still what this run built*): nothing
  is public. Find out who changed the draft or made the tag, delete the draft, and
  run the workflow again. If somebody made the tag already, at whatever commit, the
  version is taken: release the next one.
- **Failed after publishing** (*What was published is what this run built*): the
  release is public with something this run did not build, and `v1` has not moved.
  If the log shows only a failed request, run the failed job again: it compares and
  does not publish twice. Otherwise hide the release at once, keeping it as evidence:

  ```bash
  gh release edit v1.1.0 --draft
  gh release edit v1.0.0 --latest   # the last good one, if there is one
  ```

  The tag stays, and the version is not used again. Do not re-run the jobs. Find
  out who changed it, take away their access or token, and release the next version.

The comparison ends with the run. Someone with write access can still replace an
asset later; the hashes to check against are in the run's `release` artifact, which
is kept for 30 days. After that, a rebuild of the tag gives the same bundle, plans and
reports, but [not the same screenshots and clip](#which-assets-can-be-built-again).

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
| screenshots | `media/`, from `npm run media` | `screenshot-<plan>-<tab>-<theme>-<mode>-<layout>.png` |
| clip | `media/`, from `npm run media` | `demo.webm`, `demo.mp4`, `demo-poster.png` |

A full release needs every set. A file of another type in one of these directories,
two assets with the same name, an empty file or a plan that does not render fails
both a release and a dry run. Without a `media` script the dry run goes on, and a full
release fails for the missing sets.

The files in `media/` keep their names. `media/media.json` lists them, and the script
holds the two against each other: a file that is not listed, a listed one that is not
there, another size, another SHA-256 or another version fails the build. What the list
says about the files goes into the manifest below. The list itself is not published,
because two manifests could disagree, and neither is the image for the README
(`…-readme.png`), which is committed to the repository.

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
  "media": {
    "platform": "linux-x64",
    "chrome": "<Chrome's name and version>",
    "ffmpeg": "<ffmpeg's version>",
    "framesSha256": "<64 hex digits>"
  },
  "assets": [
    {
      "name": "report-mixed-aws.html",
      "kind": "showcase-report",
      "plan": "mixed",
      "theme": "aws",
      "size": 304263,
      "sha256": "<64 hex digits>"
    },
    {
      "name": "screenshot-mixed-changes-aws-dark-narrow.png",
      "kind": "screenshot",
      "plan": "mixed",
      "theme": "aws",
      "tab": "changes",
      "mode": "dark",
      "layout": "narrow",
      "width": 780,
      "height": 1688,
      "viewport": { "width": 390, "height": 844, "scale": 2 },
      "size": 181204,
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
| `media` | What drew the screenshots and encoded the clip, and a hash over the clip's frames before encoding. Absent without screenshots and clip; without a clip, the last two fields are. |
| `assets[].name` | The asset's name, unique also when case is ignored: letters, digits, `.`, `_` and `-`. Sorted by it. |
| `assets[].kind` | `browser-bundle`, `showcase-plan`, `showcase-modules`, `showcase-base-modules`, `showcase-report`, `screenshot`, `clip` or `clip-poster`. |
| `assets[].plan` | The showcase plan it belongs to or shows, on all but `browser-bundle`. |
| `assets[].theme` | The theme a `showcase-report` opens with, or a `screenshot` shows. |
| `assets[].tab`, `mode`, `layout`, `viewport` | On a `screenshot`: the tab, `light` or `dark`, `desktop` or `narrow`, and the window in CSS pixels with the pixels to one. |
| `assets[].width`, `height` | In pixels, on a `screenshot`, `clip` or `clip-poster`. |
| `assets[].codec`, `seconds`, `fps` | On a `clip`: `vp9` for the `.webm`, `h264` for the `.mp4`. |
| `assets[].atSeconds` | On a `clip-poster`: where in the clip it is from. |
| `assets[].size`, `assets[].sha256` | Bytes, and their SHA-256 in lowercase hex. |

It lists every asset but itself and `SHA256SUMS`. That file covers the manifest
too, and works with `sha256sum --check SHA256SUMS`.

### Which assets can be built again

- **Anywhere**, from the same commit with `npm ci`: the browser bundle, the plans, the
  modules files and the reports. The only date in them is the commit's.
- **Only on the same runner image**, with the same Chrome, ffmpeg and fonts: the
  screenshots, the clip and its poster. Another machine draws other pixels. The
  manifest's `media` says which Chrome and ffmpeg it was; GitHub replaces its images
  every few weeks, so do not count on finding the same one later.
- So the manifest and `SHA256SUMS`, which hold the hashes of all of them, come out the
  same only where the pictures do.
