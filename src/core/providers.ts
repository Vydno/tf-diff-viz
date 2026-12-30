/**
 * Provider extraction.
 *
 * A terraform root is not tied to a cloud or a region: it can declare several
 * providers, aliased or not, pointing at different regions, different clouds and
 * plain SaaS APIs. None of that is inferable from the directory name, so the
 * report reads it from `configuration.provider_config` in the plan instead of
 * guessing.
 */
import { compareText } from "./collate";
import type { JsonValue, ProviderInstance, ProviderSetting } from "./types";
import { isPlainObject } from "./util";

/** Provider blocks are not marked sensitive by terraform, so withhold by name. */
const SECRET_KEY_PATTERN =
  /(secret|password|passwd|token|credential|private|auth|api[_-]?key|access[_-]?key|client[_-]?secret|session|signature|certificate)/i;

/** A literal longer than this is almost certainly not a setting worth showing. */
const MAX_SETTING_LENGTH = 200;

interface RawExpression {
  constant_value?: JsonValue;
  references?: string[];
}

interface RawProviderConfig {
  name?: string;
  alias?: string;
  full_name?: string;
  module_address?: string;
  version_constraint?: string;
  expressions?: Record<string, unknown>;
}

interface RawConfigResource {
  address?: string;
  mode?: string;
  provider_config_key?: string;
}

interface RawConfigModule {
  resources?: RawConfigResource[];
  module_calls?: Record<string, { module?: RawConfigModule }>;
}

interface RawConfiguration {
  provider_config?: Record<string, RawProviderConfig>;
  root_module?: RawConfigModule;
}

interface RawResourceChangeLite {
  address?: string;
  provider_name?: string;
  change?: { actions?: string[] };
}

function renderSetting(name: string, raw: unknown): ProviderSetting {
  if (SECRET_KEY_PATTERN.test(name)) {
    return { name, redacted: true, computed: false };
  }

  if (isPlainObject(raw)) {
    const expression = raw as RawExpression;

    if (Object.hasOwn(expression, "constant_value")) {
      const value = expression.constant_value;
      const rendered = typeof value === "string" ? value : JSON.stringify(value);
      if (rendered !== undefined && rendered.length > MAX_SETTING_LENGTH) {
        return { name, redacted: false, computed: true };
      }
      return { name, redacted: false, computed: false, value: value ?? null };
    }

    if (Array.isArray(expression.references) && expression.references.length > 0) {
      // The value comes from a variable or another resource, so the plan only
      // knows where it comes from, not what it is.
      return { name, redacted: false, computed: true, references: expression.references };
    }
  }

  // Nested blocks (assume_role, default_tags, endpoints…) are summarised only.
  return { name, redacted: false, computed: true };
}

/** Walk the configuration tree collecting `full resource address -> provider key`. */
function mapResourcesToProviderKeys(
  module: RawConfigModule | undefined,
  prefix: string,
  into: Map<string, string>,
): void {
  if (!module) return;

  for (const resource of module.resources ?? []) {
    if (!resource.address || !resource.provider_config_key) continue;
    into.set(`${prefix}${resource.address}`, resource.provider_config_key);
  }

  for (const [name, call] of Object.entries(module.module_calls ?? {})) {
    mapResourcesToProviderKeys(call?.module, `${prefix}module.${name}.`, into);
  }
}

/** `aws_instance.web[0]` and `aws_instance.web["a"]` both configure `aws_instance.web`. */
function stripIndex(address: string): string {
  return address.replace(/\[[^\]]*\]$/, "");
}

function instanceLabel(name: string, alias: string | undefined): string {
  return alias ? `${name}.${alias}` : name;
}

/**
 * Build the provider list for a plan.
 *
 * Falls back to the provider names on the resources themselves when the plan
 * carries no `configuration` block, so the tab is never empty.
 */
export function extractProviders(
  configuration: unknown,
  resourceChanges: readonly unknown[],
): ProviderInstance[] {
  const config = (isPlainObject(configuration) ? configuration : {}) as RawConfiguration;
  const rawConfigs = config.provider_config ?? {};
  const changes = resourceChanges as RawResourceChangeLite[];

  const byKey = new Map<string, ProviderInstance>();
  for (const [key, raw] of Object.entries(rawConfigs)) {
    const name = raw.name ?? key.split(":").pop()?.split(".")[0] ?? key;
    const instance: ProviderInstance = {
      key,
      name,
      label: instanceLabel(name, raw.alias),
      fullName: raw.full_name ?? "",
      module: raw.module_address ?? "",
      settings: Object.entries(raw.expressions ?? {})
        .map(([settingName, value]) => renderSetting(settingName, value))
        .sort((a, b) => compareText(a.name, b.name)),
      resourceCount: 0,
      changeCount: 0,
      inferred: false,
    };
    if (raw.alias) instance.alias = raw.alias;
    if (raw.version_constraint) instance.versionConstraint = raw.version_constraint;
    byKey.set(key, instance);
  }

  const addressToKey = new Map<string, string>();
  mapResourcesToProviderKeys(config.root_module, "", addressToKey);

  /** Last resort: attribute a resource to the aliasless config of the same name. */
  const defaultKeyFor = (shortName: string): string | undefined => {
    for (const [key, instance] of byKey) {
      if (instance.name === shortName && !instance.alias && instance.module === "") return key;
    }
    for (const [key, instance] of byKey) {
      if (instance.name === shortName) return key;
    }
    return undefined;
  };

  for (const change of changes) {
    const address = change.address;
    if (!address) continue;

    const shortName = (change.provider_name ?? "").split("/").pop() ?? "";
    const configuredKey = addressToKey.get(stripIndex(address));

    let key = configuredKey && byKey.has(configuredKey) ? configuredKey : undefined;
    key ??= defaultKeyFor(shortName);

    if (key === undefined) {
      // No configuration block at all, or a provider that only exists implicitly.
      key = shortName || "(unknown)";
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          name: shortName || "(unknown)",
          label: shortName || "(unknown)",
          fullName: change.provider_name ?? "",
          module: "",
          settings: [],
          resourceCount: 0,
          changeCount: 0,
          // Reconstructed from the resources, not read from a provider block.
          inferred: true,
        });
      }
    }

    const instance = byKey.get(key)!;
    if (!instance.fullName && change.provider_name) instance.fullName = change.provider_name;
    instance.resourceCount += 1;

    const actions = change.change?.actions ?? [];
    const noop = actions.length === 0 || (actions.length === 1 && actions[0] === "no-op");
    if (!noop) instance.changeCount += 1;
  }

  return [...byKey.values()].sort(
    (a, b) =>
      b.changeCount - a.changeCount ||
      compareText(a.module, b.module) ||
      compareText(a.label, b.label),
  );
}
