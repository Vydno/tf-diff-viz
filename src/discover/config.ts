import { compileGlob } from "./glob";
import { parseYaml, YamlError } from "./yaml";
import { slugify, uniqueSlug } from "../core/util";

export interface WorkspaceDefinition {
  /** Display name used in comments, checks and report headers. */
  name: string;
  slug: string;
  /** Terraform root directory, relative to the repository root. */
  dir: string;
  /** `terraform workspace` name, when the root uses workspaces. */
  workspace?: string;
  /** Extra globs that should also trigger a plan for this workspace. */
  watch: string[];
  /** Free-form keys forwarded to the matrix leg (var files, roles, regions…). */
  extra: Record<string, unknown>;
}

export interface DiscoverConfig {
  workspaces: WorkspaceDefinition[];
}

const RESERVED = new Set(["name", "dir", "workspace", "watch", "slug"]);

export class ConfigError extends Error {}

function asRecord(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ConfigError(`${where} must be a mapping.`);
  }
  return value as Record<string, unknown>;
}

function asStringArray(value: unknown, where: string): string[] {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") return [value];
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new ConfigError(`${where} must be a string or a list of strings.`);
  }
  return value as string[];
}

/** Strip leading `./` and trailing slashes so path comparisons are stable. */
export function normaliseDir(dir: string): string {
  return dir.replace(/^\.\/+/, "").replace(/\/+$/, "");
}

/**
 * The display name: `name`, or the directory without one. It goes into lists,
 * table rows and check names, which a line break or another control character
 * would break up. Commas are fine. The repository root has no directory to be
 * named after: `./` and `/` come out of `normaliseDir` empty.
 */
function workspaceName(raw: unknown, dir: string, where: string): string {
  if (typeof raw === "string" && raw.trim() === "") {
    throw new ConfigError(`${where}.name is empty. Give it a value, or leave \`name\` out to use \`dir\`.`);
  }
  if (typeof raw !== "string" && ["", "."].includes(dir.trim())) {
    throw new ConfigError(`${where}.dir is the repository root, so the workspace needs a \`name\`. Add one.`);
  }
  const [key, name] = typeof raw === "string" ? ["name", raw] : ["dir", dir];
  const shown = name.replace(/[\p{Cc}\u2028\u2029]/gu, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
  if (shown !== name) {
    throw new ConfigError(
      `${where}.${key} "${shown}" holds a line break or another control character, which a workspace name cannot have.`,
    );
  }
  return name.trim();
}

export function parseConfig(source: string): DiscoverConfig {
  let doc: unknown;
  try {
    doc = parseYaml(source);
  } catch (error) {
    if (error instanceof YamlError) throw new ConfigError(`Could not read the config: ${error.message}`);
    throw error;
  }
  if (doc === undefined || doc === null) {
    throw new ConfigError("The config file is empty.");
  }
  const root = asRecord(doc, "The config root");

  const defaults = root["defaults"] === undefined ? {} : asRecord(root["defaults"], "`defaults`");
  const defaultWatch = asStringArray(defaults["watch"], "`defaults.watch`");

  const rawList = root["workspaces"];
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new ConfigError("`workspaces` must be a non-empty list.");
  }

  const seen = new Set<string>();
  // Slugs name the upload artifacts, and duplicate artifact names are a hard
  // error in actions/upload-artifact, so they have to be unique too.
  const takenSlugs = new Set<string>();
  const workspaces = rawList.map((entry, index) => {
    const item = asRecord(entry, `workspaces[${index}]`);

    const dirRaw = item["dir"];
    if (typeof dirRaw !== "string" || dirRaw.trim() === "") {
      throw new ConfigError(`workspaces[${index}].dir is required and must be a string.`);
    }
    const dir = normaliseDir(dirRaw.trim());

    const name = workspaceName(item["name"], dir, `workspaces[${index}]`);

    if (seen.has(name)) {
      throw new ConfigError(`Duplicate workspace name "${name}". Names must be unique.`);
    }
    seen.add(name);

    const extra: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(item)) {
      if (!RESERVED.has(key)) extra[key] = value;
    }

    const explicitSlug = typeof item["slug"] === "string" ? (item["slug"] as string).trim() : "";
    if (explicitSlug && takenSlugs.has(explicitSlug)) {
      throw new ConfigError(`Duplicate workspace slug "${explicitSlug}". Slugs must be unique.`);
    }

    const definition: WorkspaceDefinition = {
      name,
      slug: explicitSlug
        ? (takenSlugs.add(explicitSlug), explicitSlug)
        : uniqueSlug(slugify(name), takenSlugs),
      dir,
      watch: [...defaultWatch, ...asStringArray(item["watch"], `workspaces[${index}].watch`)],
      extra,
    };
    if (typeof item["workspace"] === "string") definition.workspace = item["workspace"];

    return definition;
  });

  return { workspaces };
}

/**
 * Decide whether a workspace needs a plan for this change set.
 *
 * A workspace is affected when a changed file lives inside its root directory
 * or matches one of its `watch` globs, which is how shared module edits fan out
 * to every environment that consumes them.
 */
export function isAffected(ws: WorkspaceDefinition, changedFiles: readonly string[]): boolean {
  const prefix = ws.dir === "" ? "" : `${ws.dir}/`;
  const matchers = ws.watch.map((pattern) => compileGlob(pattern));

  return changedFiles.some((file) => {
    const path = normaliseDir(file);
    if (prefix === "" || path === ws.dir || path.startsWith(prefix)) return true;
    return matchers.some((match) => match(path));
  });
}
