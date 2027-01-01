# Rendering in a browser

`tf-diff-viz-browser.mjs` is the renderer as one ES module for a page or a Web
Worker: it takes the text of `terraform show -json` and returns the HTML
document the CLI writes for that plan.

It makes no network requests, imports nothing, and uses no DOM and no Node, so
a plan given to it stays in the browser.

```js
// worker.mjs, started with new Worker("worker.mjs", { type: "module" })
import { renderPlan } from "./tf-diff-viz-browser.mjs";

onmessage = ({ data }) => {
  try {
    postMessage({ html: renderPlan(data.plan, { label: "prod", theme: "aws" }) });
  } catch (error) {
    // The class is lost on the way to the page, so its name goes along. The
    // two named classes describe the visitor's text without quoting it, so
    // their messages can be shown; anything else is a mistake in this code.
    const known = error.name === "PlanParseError" || error.name === "ModulesFileError";
    if (!known) console.error(error);
    postMessage({ name: error.name, error: known ? error.message : "The plan could not be rendered." });
  }
};
```

```ts
renderPlan(plan: string, options?: {
  title?: string;       // report heading; default "Terraform plan"
  label?: string;       // workspace name; default "plan"
  theme?: string;       // one of THEMES; default "github"
  modules?: string;     // text of .terraform/modules/modules.json: adds the Modules tab
  baseModules?: string; // the same file from the base branch; needs `modules`
  directory?: string;   // root directory shown beside the label; default none
}): string
```

It is synchronous, so call it from a worker when plans can be large. The module
also exports the two error classes below, `THEMES`, `VERSION` and `cspSources()`
([below](#embedding-the-report)).

| Thrown | When |
| --- | --- |
| `PlanParseError` | `plan` is not JSON, not a plan (terraform state, say), has a value of a type terraform never writes there, or is nested too deeply or too large to render. |
| `ModulesFileError` | `modules` or `baseModules` is not a `modules.json`, is over 4 MiB, or `baseModules` is given without `modules`. Names an entry by its position. |
| `TypeError` | An argument has the wrong type: `plan` or an option that is not a string, `options` that is not an object. |
| `Error` | `theme` is not one of `THEMES`. The message repeats the name given. |

No message quotes anything from `plan`, `modules` or `baseModules`: they can hold
secrets, and an error ends up on a screen or in a log. The engine's own errors
do quote their input, so they are replaced, not wrapped; there is no `cause`.
Show messages as text (`textContent`) all the same.

The CLI shows the directory of the plan file relative to the one it runs in,
which a browser does not know: pass it as `directory` to get the same page. For a
plan in that directory itself, or outside it, the CLI shows none. Apart from the time it was
generated, the page is then the same to the byte. Names are sorted as in
English whatever the visitor's language; the CLI sorts by the locale of the
machine it runs on.

## Embedding the report

Show the page in a sandboxed frame, from a `blob:` URL:

```js
const LIMIT = 32 * 1024 * 1024; // characters of plan text
const TIMEOUT = 15_000;

function show(plan) {
  if (plan.length > LIMIT) return say("This plan is too large to show here. The CLI has no such limit.");
  const worker = new Worker("worker.mjs", { type: "module" });
  const timer = setTimeout(() => finish({ error: "Rendering took too long." }), TIMEOUT);
  const finish = ({ html, error }) => {
    clearTimeout(timer);
    worker.terminate();
    if (error) return say(error); // sets textContent
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-modals");
    frame.title = "Terraform plan report";
    frame.src = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    document.querySelector("#report").replaceChildren(frame); // revoke the old frame's URL here
  };
  worker.onmessage = ({ data }) => finish(data);
  worker.onerror = () => finish({ error: "The renderer did not load." });
  worker.postMessage({ plan });
}
```

**Cap the input and the time.** Rendering cannot be interrupted, only its worker
ended. In Node, 38 MB of plan took 0.3 s and 0.5 GB of memory, and 211 MB took
7 s and 2.2 GB, which a browser tab may not survive. 32 MB is a sensible cap: a
plan of 2,000 resources is about 7 MB.

**The sandbox.** `allow-scripts` runs the report's script. `allow-modals` is
needed too: marking a destroy or replace reviewed asks with `confirm()`, which a
sandbox without it answers "no" unasked, so the button would do nothing. The
script cannot tell that "no" from the reader's. Never add `allow-same-origin`:
the page is made from text someone pasted, and a `blob:` page has the origin of
the page that made it, so with it a flaw in the report would reach your site's
storage and cookies. Without it the frame has an origin of its own that nothing
shares.

**Your page's policy.** A `blob:` or `srcdoc` frame inherits the Content Security
Policy of the page that made it, and the report's own `<meta>` policy applies on
top: both have to allow a thing. So a page with a policy must name the report's
stylesheet and script. `cspSources()` returns them, two of each, for reports
without and with a Modules tab, and `npm run build:browser` prints them:

```js
cspSources(); // { style: ["'sha256-…'", "'sha256-…'"], script: ["'sha256-…'", "'sha256-…'"] }
```

```
Content-Security-Policy:
  default-src 'none';
  script-src 'self' <the two script sources>;
  style-src 'self' <the two style sources>;
  img-src data:;
  frame-src blob:;
  worker-src 'self';
  base-uri 'none';
  form-action 'none'
```

`img-src data:` is for the report's icon, `frame-src blob:` for the frame and
`worker-src` for the worker; the rest is your page's own. The sources change
with every version of the bundle, so generate the header from the file you
deploy, never by hand. When they do not match, the frame shows a bare,
unstyled page whose controls do nothing. The report cannot say so itself, as
it can then neither style nor script a note; the browser's console names the
source it wanted.

**What does not work in the frame**, which has no storage and no shareable address:

- Review marks last until the frame is closed. The report says so.
- The reader's choice of theme, light or dark, diff layout and shortcuts is
  forgotten with the frame, without a note. Pass `theme` to open with yours.
- Link and the Copy buttons: Chrome keeps the clipboard from the frame, so they
  read "press ⌘C". A link would lead nowhere anyway: a `blob:` address dies with
  the page that made it.
- Links to other sites, such as a module's registry page, open in the frame
  itself, where `frame-src blob:` stops them and leaves an error page in place of
  the report. Offer a way to show the report again.

**Why not `srcdoc`.** The report works there too, but the browser refuses to record
the open tab and the selected output in such a frame's address, so Back can
return to another view than the one the reader left. `srcdoc` also keeps a
second copy of the page, often several megabytes, as an attribute in your
document.

## Building it

```bash
npm run build:browser   # browser/dist/tf-diff-viz-browser.mjs; also part of npm run build
```

The file is not committed. The action bundles are because GitHub runs an action
straight from the repository; this one is meant to be published with a release.
The build fails on an import, on Node's globals (`Buffer`, `process`), on
anything that reaches the network (`fetch`, `WebSocket`) and on `eval`; it reads
the parsed code, so the same words inside the report's embedded script, which is
a string there, do not count (`scripts/portable-code.mjs`). It prints the file's
SHA-256, and the same source and `package-lock.json` give the same bytes, so a
published copy can be checked against a build of its tag.
