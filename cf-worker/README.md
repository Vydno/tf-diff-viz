# tf-diff-viz runs: a Cloudflare Worker for your report bucket

An optional, read-only Cloudflare Worker that sits in front of a **private R2
bucket** of tf-diff-viz reports and adds Terraform-Cloud-like navigation:
recent runs, per-pull-request and per-workspace history, and a run page that
shows the report with links to the other workspaces of the same run and to the
previous and next run of the same workspace.

The single-plan report stays the self-sufficient unit. Each `index.html` works
on its own, and the worker only frames it and links between reports. The
worker never writes to the bucket, never runs Terraform, and has no apply
button.

```
GitHub Actions ──(R2 API token, write)──▶ R2 bucket ◀──(binding: get, head, list)── Worker ◀── Cloudflare Access ◀── you
```

## Pages

| Path | Shows | R2 calls at most |
| --- | --- | --- |
| `/` | Recent runs across all workspaces, newest first. A run stands where its newest workspace is and is never split between pages. `?after=` pages on. | 1 list + 200 lists of workspace indexes (first 100 workspaces) + 300 gets and lists for the runs themselves = **501**; [usually far fewer](#limits) |
| `/pr` | Pull requests that have reports, highest number first | **3** lists |
| `/pr/<n>` | The runs of one pull request, newest first, by commit; `?sha=<40 hex>` narrows to a commit, `?page=` pages on | 5 lists + 40 gets = **45** |
| `/manual` | Runs started by hand (`workflow_dispatch`), like `/pr/<n>` | **45** |
| `/workspace` | All workspaces | **3** lists |
| `/workspace/<slug>` | One workspace's history, newest first; `?cursor=` pages on | 1 list + 20 gets + 20 heads = **41** |
| `/workspace/<slug>/latest` | Redirects to the run page of the workspace's [newest report](#a-link-to-the-newest-report) | 2 lists + 10 gets + 10 heads = **22** |
| `/view/<scope>/<sha>/<run>/<slug>` | The report in a frame, with the run's other workspaces, previous and next run, other attempts, links to the PR, commit and Actions run | 5 lists + 3 gets + 3 heads = **11** |
| `/runs/<scope>/<sha>/<run>/<slug>/index.html` | The stored report, byte for byte, under its own policy. This is what the frame loads ("Open report alone"). | **1** get |
| `/runs/<scope>/<sha>/<run>/<slug>/run.json` | The stored metadata, as inert JSON | **1** get |
| `/assets/style-<hash>.css` | The one stylesheet | none |

Every other path is a 404, and only `GET` and `HEAD` are answered. With
[`BASE_PATH`](#under-a-path) set, all of these are under that path.

### A link to the newest report

A link to a run page stops working when its report expires.
`/workspace/<slug>/latest` works for as long as one of the workspace's newest 10
index entries has a report: it answers with a 302 to the run page (`/view/...`)
of the first run in the workspace's history. The redirect is `no-store`, so each
visit looks again.

It skips index entries that can't be read or whose report is gone, as the
history does, but tries only the newest 10. It is a 404 when none of those has a
report, and for a workspace that is unknown or whose slug doesn't match the
layout.

## Bucket layout

The worker reads the layout that the action's upload step writes. It is
specified in [`docs/site-layout.md`](../docs/site-layout.md):

```
runs/<scope>/<sha>/<run>/<slug>/index.html
runs/<scope>/<sha>/<run>/<slug>/run.json
index/workspaces/<slug>/<inv>-<run>.json      (same bytes as run.json)
```

That document has the grammar of each segment, the fields of `run.json` and
the rules around it: when a key can be written again, how runs and attempts
belong together, and that both prefixes expire together. The worker accepts a key only if every segment matches the grammar.
It never builds a key from a request without checking it first. Keys that
don't match are ignored when listing and are a 404 when requested.

Two consequences show on the pages:

- **Partial re-runs.** After "Re-run failed jobs", the jobs that weren't
  re-run have their pages under the earlier attempt. A run page links to the
  other attempts and to the workspaces only they have. A `/view/` link to an
  attempt without a page for the workspace is a 404 that links to the attempts
  that have one.
- **Expired runs.** An index entry whose report is gone is left out of the
  home and workspace pages without a note.

`test/action.test.ts` runs the committed report action (`../dist`) and reads
its tree with the worker, so the two can't drift apart unnoticed.

## Deploy

The [`r2-access-history`](../examples/hosting/r2-access-history) template does
steps 1, 2 and 4 with Terraform and prints the settings for steps 3 and 5. What
follows is the same by hand.

You need a Cloudflare account with R2 and Zero Trust (Access), a domain on
Cloudflare for the hostname, and Node 22.18 or later.

### 1. Create the bucket and expire old reports

```sh
cd cf-worker
npm ci
npx wrangler login
npx wrangler r2 bucket create tf-diff-viz-reports
# Reports and their index entries go after 30 days. Use the same number for both
# prefixes: docs/site-layout.md ("Expiry") says what happens otherwise.
npx wrangler r2 bucket lifecycle add tf-diff-viz-reports expire-runs runs/ --expire-days 30
npx wrangler r2 bucket lifecycle add tf-diff-viz-reports expire-index index/ --expire-days 30
```

Keep the bucket private: don't turn on its `r2.dev` URL or attach a public
custom domain to it. The worker reads it through a binding, which needs
neither.

If a run page's report has already expired but its `run.json` hasn't, the
worker says so. If its `run.json` is gone, the report is still shown.

### 2. Give the workflow a token that can write

In the R2 section of the dashboard, create an R2 API token with **Object Read
& Write** permission, limited to **this bucket only**. Store its access key ID
and secret as GitHub Actions secrets for the upload step. The worker doesn't
use this token.

Give the report action a **`site-dir`**, and sync that directory to the root of
the bucket. `site-dir` is what writes the `runs/` and `index/` keys above:

```yaml
- uses: Vydno/tf-diff-viz@v1
  id: report
  with:
    plan: infra/tfplan # and your other inputs
    site-dir: ${{ runner.temp }}/tf-diff-viz-bucket

- name: Publish to R2
  env:
    AWS_ACCESS_KEY_ID: ${{ secrets.R2_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.R2_SECRET_ACCESS_KEY }}
    AWS_SESSION_TOKEN: ""
    AWS_REGION: auto
    AWS_DEFAULT_REGION: auto
    ENDPOINT: https://${{ secrets.R2_ACCOUNT_ID }}.r2.cloudflarestorage.com
    SITE_DIR: ${{ steps.report.outputs.site-dir }}
  run: |
    aws s3 sync "$SITE_DIR" "s3://${{ vars.R2_BUCKET }}/" \
      --no-follow-symlinks --endpoint-url "$ENDPOINT" --only-show-errors
```

The R2 workflows in [`examples/workflows/`](../examples/workflows) do exactly
this. They also carry a commented-out `show-sensitive: true`. The worker doesn't
need that; leave it out unless every reader may see your secrets.

### 3. Point the worker at your bucket and hostname

Edit `wrangler.jsonc`:

- `r2_buckets[0].bucket_name`: the bucket from step 1.
- `routes`: uncomment and set your hostname, for example
  `[{ "pattern": "plans.example.com", "custom_domain": true }]`.
  `workers_dev` and `preview_urls` are `false`, so the custom domain is the
  only address the worker has. Keep it that way: Access protects a hostname,
  and a `*.workers.dev` address would not be behind it.
- `vars.GITHUB_ORIGIN`: leave it empty for github.com. For GitHub Enterprise
  Server, set your server's origin, for example `https://github.example.com`.
  Links to runs, pull requests and commits are shown only when the run's URL
  is on this origin. Anything that is not an https origin gives a 500.
- `vars.BASE_PATH`: leave it empty when the worker has the hostname to itself.
  Otherwise see [Under a path](#under-a-path).
- `vars.HOME_URL` and `vars.HOME_LABEL`: a link in the header of every page, back to
  a site this one belongs to. Empty means no link; see
  [the same section](#a-link-back-to-the-host).

### 4. Put the hostname behind Cloudflare Access before the first deploy

In Zero Trust, add a **self-hosted** Access application:

1. Application domain: the hostname from step 3, whole domain (no path).
2. Add a policy: **Action: Allow**, **Include → Emails / GitHub organization
   team / identity-provider group**, for example your DevOps group. Anyone
   not matched is refused by Access and never reaches the worker.
3. Session duration: your choice. Shorter is safer for plan contents.
4. Save, and copy the application's **Audience (AUD) tag** from its overview.

Create the application first, so the hostname is never reachable without it.

### 5. Give the worker what it needs to check the Access token

Access blocks unauthenticated requests at the edge, and the worker verifies the
`Cf-Access-Jwt-Assertion` header itself as well (signature against your team's
keys, issuer, audience, expiry). Set both variables in `wrangler.jsonc`:

```jsonc
"vars": {
  "ACCESS_TEAM_DOMAIN": "https://<your-team>.cloudflareaccess.com",
  "ACCESS_AUD": "<the AUD tag from step 4>"
}
```

With both set, a request without a valid token gets a 403. **With neither set,
which is how the file ships, or only one, every request gets a 500** that names
what is missing, so an unfinished configuration fails closed. The check
protects against a route that bypasses Access by mistake, such as a second
hostname or an Access application that was removed.

**Running without this check.** Set `ACCESS_IN_FRONT_IS_ONLY_CHECK` to exactly
`"true"` and leave the other two empty. The worker then serves every report to
whoever reaches it, and Cloudflare Access in front of it is the only check: if
the Access application is missing, covers another hostname or is deleted later,
the reports are public. The worker logs one line saying so when an isolate gets
its first request. Any other value leaves the worker refusing. If either
`ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is set, this variable is ignored, so it can
never switch off a check you configured.

The team's signing keys are fetched from
`https://<team>.cloudflareaccess.com/cdn-cgi/access/certs` and kept in the
memory of each isolate:

- They are fetched again after 10 minutes, or sooner when a token names a key
  that isn't known yet, which happens after Access rotates its keys.
- Two fetches start at least 30 seconds apart, whether the first one worked or
  not. A new key can therefore be refused for up to 30 seconds.
- A fetch gets 5 seconds, and no request waits longer than that for it.
- If fetching fails, the last keys are accepted for one hour after the fetch
  that brought them. After that, or when there were none, every token gets a
  503 until a fetch works. Access keeps a key valid for 7 days after its
  regular rotation, so the hour is there for a key you rotate by hand because
  it leaked.

### 6. Deploy

```sh
npm run typecheck && npm test
npx wrangler deploy
```

`npm run build` bundles the worker without deploying it. CI runs the same
checks (`.github/workflows/cf-worker.yml`), and CI never deploys.

## Under a path

The worker can share a hostname with something else, for example at
`https://www.example.com/live/`. Set the path in `wrangler.jsonc`, and give the
worker two routes in place of the custom domain, which would take the whole
hostname:

```jsonc
"routes": [
  { "pattern": "www.example.com/live", "zone_name": "example.com" },
  { "pattern": "www.example.com/live/*", "zone_name": "example.com" }
],
"vars": { "BASE_PATH": "/live" } // and the other variables
```

- `BASE_PATH` starts with `/` and has no trailing slash. Each segment is made of
  letters, digits, `.`, `_`, `~` and `-`, and is not `.` or `..`. Anything else
  gives a 500. Upper and lower case differ, here and in the routes: `/Live/` is
  not in `/live`.
- Every link, redirect and asset address of the worker is under the path.
  `/live` redirects to `/live/`, and a request outside the path, `/livex`
  included, is a 404.
- Cloudflare matches a route against the whole URL, the query string included, and
  a pattern can't have a query
  ([Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/#matching-behavior)).
  So `/live?x=1` matches neither route above and goes to whatever else serves the
  hostname. The worker never links to `/live` without the slash, so this is only
  about links typed or built elsewhere. One route, `www.example.com/live*`, covers
  them, but it also takes `/livex` and `/live-2/` away from the rest of the
  hostname.
- The worker takes the path off itself, so whatever forwards requests to it must
  leave the path in.
- The keys in the bucket stay as they are. Links you build yourself need the path,
  as in `https://www.example.com/live/view/...`: `workspace-url` of the aggregate
  action, and `report-url` of the report action where you set it. The R2
  [example workflows](../examples/workflows) build them from the repository
  variable `PLANS_URL`, so there it is enough to set that to
  `https://www.example.com/live`. Only `r2-single-workspace.yml` sets
  `report-url`.
- The Access application has to cover the path and everything below it. Give it the
  path `live`, which covers both. `live/*` leaves out `/live` itself
  ([Application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/#match-multi-level-paths)).
- Keep `REPORT_SANDBOX` at `strict`. With `same-origin`, a report's script runs as
  the whole hostname, so a hostile report also reaches whatever else is there.
- `strict` protects the hostname from a report, not the reports from the hostname.
  A script on any other page of `www.example.com` can fetch every report that its
  visitor can open, and Access lets it, because the visitor is signed in. For
  private plans, give the worker a hostname of its own, unless you trust every
  script on the shared one with them.

### A link back to the host

The header links only to the worker's own pages. Set `HOME_URL` to add one link out
of it, before the name, on every page, the error pages included:

```jsonc
"vars": { "BASE_PATH": "/live", "HOME_URL": "/", "HOME_LABEL": "Example docs" } // and the other variables
```

- `HOME_URL` is an `https://` URL, or a path on the same host that starts with one
  `/`. Anything else gives a 500, and so does a URL with a user name or password.
- `HOME_LABEL` is the text, "Back to site" when empty. It is shown as plain text.
- The framed report and `/runs/...` don't change. It works without `BASE_PATH` too.

## Review marks and the report frame

A tf-diff-viz report keeps review marks in `localStorage`. How the run page
frames the report decides whether those marks last, and `REPORT_SANDBOX`
chooses between two modes.

**`strict` (default).** The report runs in a sandbox with an opaque origin
(`sandbox="allow-scripts allow-modals"`, and a `sandbox` directive in the
report's own `Content-Security-Policy` header, so it applies even when the
report is opened on its own). Filters, search and dialogs work, but the report
cannot read or write anything of this site's origin. That covers the other
reports, this site's storage and the worker's pages. It also means it cannot
keep review marks: the report says *"This browser is not keeping these marks:
they last until the page is closed."*

**`same-origin`.** Adds `allow-same-origin`, so the report keeps review marks in
this site's `localStorage`, shared by every report on the site and keyed by
repository, commit and workspace as on GitHub Pages. In exchange, a report's
script runs as this site. tf-diff-viz reports only run the one script their
meta policy pins by hash, and plan values are escaped. But if someone with
write access to the bucket uploads a different HTML file under a valid key, it
can read every other report the viewer can open **and send it out**, without a
click. Browsers also log a console warning that a frame with both
`allow-scripts` and `allow-same-origin` can leave its sandbox. Choose this
mode only if everyone who can write to the bucket is trusted as much as the
people who read it. **Don't choose it if any workflow uses `show-sensitive`**:
one hostile file could then collect the unmasked values of all reports.

**Links out of a report.** In the frame, open an external link in a new tab
(Ctrl- or Cmd-click, or the middle button). A plain click would load the other
site inside the frame, and the run page's policy blocks that. In "Open report
alone" a plain click works.

### What a hostile report can do

The report's policy blocks subresource requests: images, styles, scripts,
fetch, beacons, WebSockets, frames and forms. That does not stop a hostile
HTML file from sending data out. A policy has no say over where a page
navigates, and Chrome ignores the policy directive meant to turn WebRTC off.

Tried with hostile files in Chrome 159, against a collector on another port.
"Sent" means data arrived there:

| What the file tries | `strict`, run page | `strict`, opened alone | `same-origin`, run page | `same-origin`, opened alone |
| --- | --- | --- | --- | --- |
| Image, style, script, fetch, beacon, WebSocket, frame, form | blocked | blocked | blocked | blocked |
| Go to another address, or have it prefetched, no click | blocked | **sent** | blocked for the frame, **sent** by moving the run page | **sent** |
| Open a tab from script, after a click | blocked | **sent** | blocked for the frame, **sent** through the run page | **sent** |
| WebRTC packet, no click | **sent** | **sent** | **sent** | **sent** |
| The reader opens a link in a new tab | **sent** | **sent** | **sent** | **sent** |
| Read another report and send it | blocked | blocked | **sent**, no click | **sent**, after a click |

So in `strict` a hostile file can leak only what is in that file. In
`same-origin` it can leak every report the viewer can open. Other browsers
were not tried.

Either way, the worker's own pages run no script at all. Their policy is
`default-src 'none'; style-src 'self'; img-src data:; frame-src 'self';
frame-ancestors 'none'`, plus `base-uri` and `form-action 'none'`.

## Security notes

- **Untrusted input.** `run.json` and listing keys come from CI and are
  treated as untrusted. Every key segment is checked against the layout
  grammar. `run.json` must match its key (scope, commit, run, workspace,
  `path`), have schema 1, integer counts and boolean flags, and be at most
  16 KiB; otherwise it is skipped and the page says how many entries were
  skipped. Labels are stripped of control and bidirectional characters and
  shortened. Links are built only from validated fields. `runUrl` must be
  plain `https` without credentials, on the origin set by `GITHUB_ORIGIN`;
  otherwise the run gets no links to GitHub. PR and commit links are made only
  from a well-formed `owner/repo`. Every value is HTML-escaped where it is inserted.
- **No paths from the request reach the bucket unchecked.** The URL parser
  resolves `..` and `%2e%2e` before the worker sees the path, and the result
  must still match the grammar. A request outside it never touches R2.
- **Stored metadata can't change headers.** The content type, cache policy
  and security policy of a stored object are set by the worker. The object's
  own `httpMetadata` is ignored.
- **Caching.** Pages, errors, reports and `run.json` are all `no-store`, so
  the browser's cache keeps none of them after Access signs the user out. Only
  the stylesheet is cached (`private, max-age=31536000, immutable`; its name
  has a hash of its content). The worker keeps parsed `run.json` files in
  memory for a minute. If an object is replaced under the same key, a page can
  show the old counts and flags for that long, but never an old report.
- **Read-only by type.** The bucket binding is typed as `get`, `head` and
  `list` only, so code that writes would not compile. A test checks that a
  real `R2Bucket` fits that type.
- **Headers on every response:** `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`;
  pages also send `X-Frame-Options: DENY` and `Cross-Origin-Opener-Policy:
  same-origin`.

## Limits

Each page makes a fixed maximum number of R2 calls, whatever the bucket holds
(the table under *Pages*; constants in `src/limits.ts`). Anything that doesn't
fit is paged, or the page says what it left out:

- `/` merges the first 100 workspaces by name. With more, it says so, and the
  workspace and pull request pages cover the rest.
- `/` shows every run once, and a run id that reported for two pull requests or
  commits once under each. To do that, the link to older runs names the runs
  already shown that have older entries. Following the worker's own links, an
  index entry is left out only after it was read, on this page or a newer one,
  and only if the pull request, commit and run it names were shown. A run is
  shown again, never lost, in three cases:
  - More than 60 such runs are open where a page ends (fewer if their names fill
    the link's 4,000 characters).
  - The first report of a workspace reported twice is over 40 entries further
    down that workspace's index.
  - The run is expiring: one workspace's page is gone, its index entry is not,
    and that entry is over 40 entries down that workspace's index. This can
    happen while the pages of a long matrix run expire.
- The link to older runs (`?after=`) is plain text, neither signed nor encrypted.
  It holds only times, run ids and workspace slugs, and each has to match the
  layout's grammar. The time up to which a run's entries count as read is
  believed as written, so a hand-edited link can leave a run out of the page it
  opens. It does so only for whoever opens that link, reveals nothing, and
  can't make a page cost more than its maximum.
- A page of `/` has no runs and still links to older ones only where its calls
  went to index entries that lead to no report or to runs already shown, or
  where its lists returned nothing but other keys.
- Keys outside the layout can hide the index entries behind them that are of the
  same millisecond, once a page can't list past them: from 9,040 such keys in
  one workspace, or from 1,040 in each of 100 workspaces (plus one for each run
  the link carries). Entries of other times are not affected.
- Someone who can write to the bucket can still hide runs from `/`, and the
  worker can't prevent it. They can overwrite or delete a run's index entries, or
  add 100 workspace names that sort before the real ones, in which case `/` says
  that it merged only the first 100. `/pr/<n>` and `/workspace/<slug>` depend on
  neither that link nor the merge, and `/pr/<n>` doesn't read the index at all.
- `/` looks at the first 1,000 keys of a run, about 500 workspaces. When there
  are more, the card says that workspaces are missing and links to the run page,
  which lists up to 1,000.
- `/pr/<n>` and `/manual` look at the first 5,000 keys of the scope, about
  2,500 workspace reports. A larger scope says so, and the workspace pages
  still show everything.
- `/view/...` looks for the previous and next run in the first 2,000 entries
  of the workspace's index, and shows tabs for up to 1,000 workspaces. It says
  so when it stopped before the end. It looks for other attempts in the first
  1,000 keys of the run id, about 500 workspace reports over all attempts, and
  says so when there are more.
- `/pr` and `/workspace` list up to 3,000 names.

[Cloudflare's limits page](https://developers.cloudflare.com/workers/platform/limits/)
(read on 2027-01-02) calls a subrequest "any request a Worker makes using the
Fetch API or to Cloudflare services like R2, KV, or D1". Workers Free allows
[50 external subrequests and 1,000 to Cloudflare services](https://developers.cloudflare.com/changelog/post/2026-02-11-subrequests-limit/)
per invocation, Workers Paid 10,000 by default. Besides its R2 calls a page makes
at most one fetch, of the Access keys. So every page fits Free by these texts,
`/` with its 501 calls included. That has not been tried on a Free account with a
full bucket. Every page but `/` also stays under 50 with both kinds added up.
A Worker has at most six calls waiting for a response at once and queues the rest. With 100
workspaces, the home page waits on about 17 rounds of `list`.

CPU time is a separate limit, and **it has not been measured on Cloudflare**.
Workers Free allows 10 ms of CPU per request. Measured in Node on a laptop
(Apple M5 Pro), the home page with 60 runs took about 11 ms of CPU for 100
workspaces and 7 ms for 20 as the first request of a new process, and about
2 ms and 0.5 ms once the code was warm. In a rougher run there, `/pr/<n>` with
5,000 keys also came near or over 10 ms. So Free may not be enough for a bucket
with around 100 workspaces or a pull request with thousands of keys. If
Cloudflare reports that the Worker exceeded its CPU limit (error 1102), move to
Workers Paid, which allows far more, or lower `homeWorkspaces`,
`scopeListPages` and `scopePageReads` in `src/limits.ts`.

R2 bills `list` as a Class A operation and `get`/`head` as Class B. A home
page view with *W* workspaces costs about 1 + *W* Class A operations, plus one
for each run it shows. Its Class B operations are one for each workspace of the
runs it shows, plus one for each run the link carried: about 40 when runs have
up to 40 workspaces, 130 for a run of 130, and always fewer than 300. The other pages cost at most 5 Class A
operations each. Parsed `run.json` files are cached in the worker's memory
(2,000 per isolate, each for a minute, since a key can be written again), so
repeat views within that minute mostly cost list calls.

## Local development

```sh
npm run seed                                   # placeholder reports in the local bucket
node ../bin/tf-diff-viz.mjs ../fixtures/plan-mixed.json -o /tmp/report.html
npm run seed -- /tmp/report.html               # or a real report for every run
npm run dev                                    # http://localhost:8787
```

The seed script writes only to wrangler's local simulator under
`.wrangler/state`. Access isn't involved locally, so `npm run dev` passes
`--var ACCESS_IN_FRONT_IS_ONLY_CHECK:true`; a plain `npx wrangler dev` refuses
every request, as a deploy would. To try the token checks, set the two
variables from step 5, which win over that flag, and send a header yourself.

## What it does not do

- No writes: no uploads, deletes or index rebuilds. The workflow owns the
  bucket.
- No Terraform: no plan, no apply, no state access, no locks.
- No accounts or roles of its own. Who may look is decided by the Access
  policy.
- No search across plan contents. It never opens a plan; reports carry their
  own search.
- No client-side script on its pages.
- No protection from a hostile report beyond
  [what the table above shows](#what-a-hostile-report-can-do).
