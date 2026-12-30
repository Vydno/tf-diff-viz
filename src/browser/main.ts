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
import { parseSkin, type Skin } from "../core/render/skins";
import { utf8Length } from "../core/sha256";
import { SCHEMA_VERSION } from "../core/types";
import { VERSION } from "../version";

export { cspSources } from "../core/render/html";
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

const STRING_OPTIONS = ["title", "label", "theme", "modules", "baseModules", "directory"] as const;

/** The caller's mistakes, told apart from what is wrong with the visitor's text. */
function checkArguments(plan: unknown, options: unknown): void {
  if (typeof plan !== "string") {
    throw new TypeError("renderPlan: `plan` must be a string, the text of `terraform show -json <plan>`.");
  }
  if (typeof options !== "object" || options === null) throw new TypeError("renderPlan: `options` must be an object.");
  for (const name of STRING_OPTIONS) {
    const value = (options as Record<string, unknown>)[name];
    if (value !== undefined && typeof value !== "string") throw new TypeError(`renderPlan: \`${name}\` must be a string.`);
  }
}

/** The size limit the CLI applies when it reads the file; errors do not quote it, as for the plan. */
function readModules(text: string, name: string): Manifest {
  if (utf8Length(text) > MODULES_FILE_BYTES) {
    throw new ModulesFileError(`${name}: larger than ${MODULES_FILE_BYTES} bytes (4 MiB), the most a modules.json is read up to.`);
  }
  return parseManifest(text, name, { quote: false });
}

/**
 * What to throw for an error met while rendering: one of the two documented
 * classes, always with a message of this file's or the parser's own. The
 * engine's messages quote the text or a key of it, and a plan may hold
 * secrets, so they are dropped, and not kept as the `cause` either.
 */
function documented(error: unknown): Error {
  if (error instanceof PlanParseError || error instanceof ModulesFileError) return error;
  if (error instanceof SyntaxError) {
    return new PlanParseError("The plan is not valid JSON. Give the output of `terraform show -json <plan>`.");
  }
  // Out of stack, or past the longest string: Firefox has its own class for the first.
  if (error instanceof RangeError || (error instanceof Error && error.name === "InternalError")) {
    return new PlanParseError("The plan is nested too deeply, or is too large, to render here.");
  }
  return new PlanParseError(
    "The plan is JSON, but not in the form terraform writes: a field has a value of the wrong type. " +
      "Give the output of `terraform show -json <plan>` unedited.",
  );
}

/**
 * Render one plan. Throws `PlanParseError` when `plan` cannot be read as a
 * plan's JSON, `ModulesFileError` when a modules file is not one, `TypeError`
 * when an argument has the wrong type, and `Error` when `theme` is unknown.
 * No message quotes the plan or a modules file.
 */
export function renderPlan(plan: string, options: RenderPlanOptions = {}): string {
  checkArguments(plan, options);
  const theme = parseSkin(options.theme);
  try {
    return render(plan, theme, options);
  } catch (error) {
    const thrown = documented(error);
    // A worker can pass on the name, not the class, which leaves it unset (parse.ts).
    if (thrown instanceof PlanParseError) thrown.name = "PlanParseError";
    throw thrown;
  }
}

function render(plan: string, theme: Skin, options: RenderPlanOptions): string {
  if (options.baseModules !== undefined && options.modules === undefined) {
    throw new ModulesFileError("baseModules is compared with modules, so it needs modules too.");
  }

  const workspace = parsePlan(JSON.parse(plan), {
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
