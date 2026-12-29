/**
 * The renderer for a page or a Web Worker: the text of `terraform show -json`
 * in, the HTML document the CLI writes out.
 *
 * Uses the language and `TextEncoder`, `URL` and `btoa`, which a worker has:
 * no DOM, no Node, and no request of any kind, so a plan given to it stays in
 * the browser. Bundled by scripts/build-browser.mjs.
 */
import { MODULES_FILE_BYTES, ModulesFileError, parseManifest, type Manifest } from "../core/modules";
import { PlanParseError, parsePlan } from "../core/parse";
import { renderHtml } from "../core/render/html";
import { parseSkin } from "../core/render/skins";
import { utf8Length } from "../core/sha256";
import { SCHEMA_VERSION } from "../core/types";
import { VERSION } from "../version";

export { SKINS as THEMES } from "../core/render/skins";
export { ModulesFileError, PlanParseError, VERSION };

export interface RenderPlanOptions {
  /** Report heading. Default: "Terraform plan". */
  title?: string;
  /** Name of the workspace the plan is shown as. Default: "plan". */
  label?: string;
  /** One of `THEMES`. Default: the CLI's. The reader can still switch it in the report. */
  theme?: string;
  /** Text of the root's `.terraform/modules/modules.json`: adds the Modules tab. */
  modules?: string;
  /** Text of the same file from the base branch, to compare with `modules`. */
  baseModules?: string;
  /** Terraform root directory to show beside the label. Default: none. */
  directory?: string;
}

/** The size limit the CLI applies when it reads the file. */
function readModules(text: string, name: string): Manifest {
  if (utf8Length(text) > MODULES_FILE_BYTES) {
    throw new ModulesFileError(`${name}: larger than ${MODULES_FILE_BYTES} bytes (4 MiB), the most a modules.json is read up to.`);
  }
  return parseManifest(text, name);
}

/**
 * Render one plan. Throws `PlanParseError` when `plan` is not a plan's JSON,
 * `ModulesFileError` when a modules file is not one, and `Error` when `theme`
 * is unknown.
 */
export function renderPlan(plan: string, options: RenderPlanOptions = {}): string {
  const theme = parseSkin(options.theme);
  if (options.baseModules !== undefined && options.modules === undefined) {
    throw new ModulesFileError("baseModules is compared with modules, so it needs modules too.");
  }

  let json: unknown;
  try {
    json = JSON.parse(plan);
  } catch {
    // The engine's own message quotes the text, and the plan may hold secrets.
    throw new PlanParseError("The plan is not valid JSON. Give the output of `terraform show -json <plan>`.");
  }

  const workspace = parsePlan(json, {
    label: options.label || "plan",
    ...(options.directory ? { directory: options.directory } : {}),
    ...(options.modules !== undefined
      ? {
          modules: {
            manifest: readModules(options.modules, "modules"),
            ...(options.baseModules !== undefined ? { base: readModules(options.baseModules, "baseModules") } : {}),
          },
        }
      : {}),
  });

  return renderHtml(
    {
      schema: SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      workspaces: [workspace],
      counts: workspace.counts,
      meta: {},
    },
    { title: options.title ?? "Terraform plan", theme, version: `v${VERSION}` },
  );
}
