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
    postMessage({ error: error.message });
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

It is synchronous, so call it from a worker when plans can be large. It throws
`PlanParseError` when the text is not a plan's JSON, `ModulesFileError` when a
modules file is not one, and `Error` for an unknown theme. The module also
exports those two classes, `THEMES` and `VERSION`.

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
