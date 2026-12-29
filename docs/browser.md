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
also exports the two error classes below, `THEMES` and `VERSION`.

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

The CLI shows the directory of the plan file, which a browser does not know:
pass it as `directory` to get the same page. Apart from the time it was
generated, the page is then the same to the byte. Names are sorted as in
English whatever the visitor's language; the CLI sorts by the locale of the
machine it runs on.

## Building it

```bash
npm run build:browser   # browser/dist/tf-diff-viz-browser.mjs; also part of npm run build
```

The file is not committed. The action bundles are because GitHub runs an action
straight from the repository; this one is meant to be published with a release.
The build prints its SHA-256, and the same source and `package-lock.json` give
the same bytes, so a published copy can be checked against a build of its tag.
