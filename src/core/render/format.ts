import type { AttrChange, ChangeAction, JsonValue } from "../types";
import { truncate } from "../util";

export const UNKNOWN_TEXT = "(known after apply)";
export const SENSITIVE_TEXT = "(sensitive value)";

/** Symbols mirror the ones terraform prints in its own plan output. */
export const ACTION_GLYPH: Record<ChangeAction, string> = {
  create: "+",
  update: "~",
  delete: "-",
  replace: "±",
  read: "<=",
  forget: "⊘",
  "no-op": " ",
};

export const ACTION_VERB: Record<ChangeAction, string> = {
  create: "to add",
  update: "to change",
  delete: "to destroy",
  replace: "to replace",
  read: "to read",
  forget: "to forget",
  "no-op": "unchanged",
};

export const ACTION_TITLE: Record<ChangeAction, string> = {
  create: "create",
  update: "update",
  delete: "destroy",
  replace: "replace",
  read: "read",
  forget: "forget",
  "no-op": "no change",
};

/** Human readable rendering of terraform's `action_reason` enum. */
const ACTION_REASON_TEXT: Record<string, string> = {
  replace_because_tainted: "resource is tainted, so it must be replaced",
  replace_because_cannot_update: "an immutable attribute changed, so it must be replaced",
  replace_by_request: "replacement was requested with -replace",
  replace_by_triggers: "a replace_triggered_by reference changed",
  delete_because_no_resource_config: "the resource block was removed from the configuration",
  delete_because_no_module: "the containing module call was removed",
  delete_because_wrong_repetition: "count/for_each repetition changed",
  delete_because_count_index: "the count index is out of range",
  delete_because_each_key: "the for_each key no longer exists",
  delete_because_no_move_target: "the move target does not exist",
  read_because_config_unknown: "the configuration contains unknown values",
  read_because_dependency_pending: "a dependency has pending changes",
  read_because_check_nested: "read as part of a check block",
};

export function actionReasonText(reason: string | undefined): string | undefined {
  if (!reason) return undefined;
  return ACTION_REASON_TEXT[reason] ?? reason.replace(/_/g, " ");
}

export interface FormatOptions {
  /** Characters after which a value is elided. */
  maxLength?: number;
  /** Render objects and arrays across multiple lines. */
  pretty?: boolean;
  /**
   * Unwrap strings that are really documents: pretty print embedded JSON (IAM
   * policies, bucket policies) and let shell scripts keep their line breaks.
   * Only safe where the output is a block, never inside a single diff line.
   */
  expand?: boolean;
}

/** Longer embedded documents are left alone rather than reflowed. */
const MAX_EXPAND_INPUT = 20000;

/**
 * Terraform stores IAM policies and user data as opaque strings, so a plain
 * render shows one endless line of backslash-escaped quotes. When the string
 * parses as JSON, print it as JSON instead.
 */
function expandString(value: string): string | undefined {
  if (value.length > MAX_EXPAND_INPUT) return undefined;

  const trimmed = value.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === "object" && parsed !== null) {
        return JSON.stringify(parsed, null, 2);
      }
    } catch {
      // Not JSON after all; fall through to the newline check.
    }
  }

  // Scripts and certificates read far better with their real line breaks.
  if (value.includes("\n")) return value;

  return undefined;
}

/** Render a plan value the way terraform writes it: strings quoted, rest as JSON. */
export function formatValue(value: JsonValue | undefined, options: FormatOptions = {}): string {
  const maxLength = options.maxLength ?? 400;
  if (value === undefined) return "null";
  if (value === null) return "null";

  let text: string;
  if (typeof value === "string") {
    const expanded = options.expand ? expandString(value) : undefined;
    text = expanded ?? JSON.stringify(value);
  } else if (typeof value === "number" || typeof value === "boolean") {
    text = options.pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
  } else {
    text = options.pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
  }
  return truncate(text, maxLength);
}

/** Left hand side of an attribute change. */
export function beforeText(attr: AttrChange, options?: FormatOptions): string {
  if (attr.beforeSensitive) return SENSITIVE_TEXT;
  return formatValue(attr.before, options);
}

/** Right hand side of an attribute change. */
export function afterText(attr: AttrChange, options?: FormatOptions): string {
  if (attr.unknown) return UNKNOWN_TEXT;
  if (attr.afterSensitive) return SENSITIVE_TEXT;
  return formatValue(attr.after, options);
}

/** `"t3.micro" -> "t3.small"`, or a single value for pure adds and removes. */
export function attrChangeText(attr: AttrChange, options?: FormatOptions): string {
  const before = beforeText(attr, options);
  const after = afterText(attr, options);
  if (attr.kind === "add") return after;
  if (attr.kind === "remove") return before;
  return `${before} -> ${after}`;
}

/** The `+`/`~`/`-` glyph shown at the start of an attribute line. */
export function attrGlyph(attr: AttrChange): string {
  if (attr.kind === "add") return "+";
  if (attr.kind === "remove") return "-";
  return "~";
}
