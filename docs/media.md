# Screenshots and the demo clip

`npm run media` makes every picture of the report: it renders the plans in
[`examples/plans/`](../examples/plans) with the CLI, opens the files in a
headless Chrome and writes screenshots and a silent clip into `media/`, which
git ignores.

```bash
npm run media                     # everything, about two minutes
npm run media -- --screenshots    # no clip, so no ffmpeg needed
npm run media -- --clip           # the clip alone
npm run media -- --readme         # everything, then update docs/images/ (macOS)
npm run media -- --screenshots --readme   # the same without the clip and ffmpeg
```

Each run empties `media/` first.

## What it needs

- Node 22 or later, after `npm ci`.
- Chrome or Chromium, from the usual macOS and Linux paths or `CHROME_BIN`.
  `CHROME_FLAGS` adds flags: `--no-sandbox` in a container that runs as root.
  It is split on spaces; put double quotes around a flag that has some.
- ffmpeg with libvpx and libx264, for the clip: the one on the `PATH`, or
  `FFMPEG`. Without it the screenshots are still written and listed, then the
  run fails and says so.

There is no Playwright: the script drives Chrome over the DevTools protocol
with Node's own WebSocket, as `npm run browser-check` does.

GitHub's `ubuntu-latest` (Ubuntu 26.04, image 20261214.36.1) comes with Chrome
and without ffmpeg, so a workflow has to run this first:

```bash
sudo apt-get update && sudo apt-get install -y ffmpeg fonts-noto-core
```

`fonts-noto-core` has Noto Sans, the first font for Linux in the report's list,
and the symbols the report draws (`◈`, `▶`, `✓`). A bare Linux has boxes and
colour emoji for those, so the run stops when a symbol has no plain font.

A run takes about 1 min 45 s on Linux, and up to 2 min 20 s was measured on a
busy machine. Give the job that runs it a limit, since GitHub's own is six hours:
`timeout-minutes: 20` leaves room for the install and for the script's own limit
of 15 minutes, which says what happened.

Pull request CI runs the unit tests of the list, the names and the manifest,
checks that the images in the docs exist, and runs the script against a stand-in
for Chrome that fails in several ways. It does not make any pictures.

## When it fails

Any failure ends the run with exit code 1 and one message that starts with
`media:`. The files made so far stay in `media/`, so use them only after a run
that exits 0. Chrome is stopped, and its profile and the rendered reports are
removed, also after Ctrl-C, SIGTERM and SIGHUP; only SIGKILL leaves them.

Nothing waits for ever. The limits, in seconds, can be changed with a
variable:

| Variable | Default | What it limits |
| --- | --- | --- |
| `MEDIA_START_TIMEOUT` | 30 | Chrome's start |
| `MEDIA_CALL_TIMEOUT` | 60 | One answer from Chrome, or one page load |
| `MEDIA_RUN_TIMEOUT` | 900 | The whole run |

The run also fails when:

- `examples/plans/` lacks the plan of the clip or of a README image, or a
  directory in it has no plan;
- a report shows the repository's path, the temporary or home directory, or the
  name of the account, also when it is escaped for HTML, JSON or a URL. A path
  of one directory, such as `/w` or `/root`, is not looked for, nor is a name
  under five letters or one that systems share, such as `runner`: those turn up
  in a report by chance;
- a click in the clip does not do what its step is for.

## What it writes

| File | What it is |
| --- | --- |
| `screenshot-<plan>-<tab>-<skin>-<mode>-<size>.png` | One tab of one plan |
| `demo.webm`, `demo.mp4` | The clip: VP9 and H.264, 1920 × 1080, 30 frames a second, no sound track |
| `demo-poster.png` | The clip's still image |
| `media.json` | The list of all the others |

Names use only `a-z`, `0-9`, `-` and the extension's dot, and are unique without
a directory, so they can be release assets as they are.

- **plan**: each directory in `examples/plans/`.
- **tab**: read from the report, so a plan has only the tabs it shows:
  `changes`, `outputs`, `drift`, `modules`, `data-reads`, `providers`. No
  example plan reads data sources, so there is no `data-reads` picture today.
- **skin**: `github`, `terraform`, `aws`. **mode**: `light`, `dark`.
- **size**: `desktop` is 1440 × 900 and `narrow` 390 × 844, laid out as on a
  phone, both with two pixels to one. `readme` is desktop with one pixel to one,
  only for the images committed to the repository.

A screenshot shows the first screen as the report opens. The one exception is
`narrow` on a tab other than Changes: the row of tabs is at the top, because the
counts and the banner would fill the screen. Most Providers tabs are too short
to scroll that far, so the script adds empty space below the end of the page;
those pictures end with a blank part that a phone would not show.

With today's plans that is 180 screenshots and four for the README, 49 MB.

### `media.json`

| Field | Meaning |
| --- | --- |
| `schema` | `1` |
| `version` | The version in `package.json` |
| `platform`, `chrome`, `ffmpeg` | What drew and encoded the files. `ffmpeg` is there only with a clip |
| `framesSha256` | Hash over the clip's frames before encoding; only with a clip |
| `files[]` | One entry per file, `media.json` itself left out |

Every entry has `file`, `kind`, `width` and `height` in pixels, `bytes` and
`sha256`. By `kind`:

- `screenshot`: `plan`, `tab`, `skin`, `mode`, `size`, and `viewport` with
  `width` and `height` in CSS pixels and `scale`.
- `clip`: `plan`, `codec` (`vp9` or `h264`), `seconds`, `fps`.
- `poster`: `plan`, `atSeconds`, the frame's place in the clip.

The manifest has no time in it, so two equal runs write equal manifests.

## The same input gives the same files

Two runs of one commit on one machine, with the same Chrome and ffmpeg, write
the same bytes, clip included. To check:

```bash
npm run media && cp media/media.json /tmp/before.json
npm run media && diff /tmp/before.json media/media.json
```

- The CLI runs with a fixed clock (`scripts/media/pin.mjs`) on a copy of the
  plan in `infra/<plan>` under a temporary directory, so that is the directory
  the report names. The HTML is what the CLI wrote; nothing edits it.
- Chrome finds no host but the script's own server, and does not update its
  components, so nothing from the internet gets into a picture.
- Chrome draws on the CPU, in sRGB, without scroll bars, in UTC and `en-US`.
  On a Mac the script also starts it with "Show scroll bars" set to "Always",
  for that process alone: the setting decides how wide a select is drawn, and
  left alone it follows whether a mouse is attached.
  Transitions and the caret are switched off through the protocol, which needs
  no change to the report or its CSP.
- Every screenshot is a fresh load.
- The clip is not recorded in real time. The script puts the page in the state
  of each frame, takes a picture, and encodes them at 30 a second. The pointer
  is drawn by the script, since headless Chrome has none.

**Another machine gives other pixels.** The report uses the system's fonts, so
macOS and Linux draw it differently, and so may another Chrome version. The
images in `docs/images/` are made on macOS, and `--readme` refuses to run
anywhere else; the files of a release are made on the Linux runner.

## The clip

24 seconds on the `mixed` plan, defined in `scripts/media/clip.ts`: the report
opens, *3 to destroy* filters it, *Resources* folds the three cards, the bucket
is opened and marked reviewed, then dark mode and the Terraform and AWS themes.
The run fails when the clip is not 20 to 30 seconds long or a file reaches 5 MB.

The files hold no date, title or path. They do name what made them: both have
the muxer or encoder of ffmpeg (`Lavf`, `Lavc libvpx-vp9`, `Lavc libx264`, without
a version), and the MP4 has x264's own note with its build and settings.

The theme's list of choices is a system menu, which headless Chrome does not
draw, so the clip shows the theme change without the open menu.

## Images in the README

`README_SHOTS` in `scripts/media/matrix.ts` names them, and
`__tests__/media.test.ts` fails when an image in the docs is missing, unused or
not on that list.
