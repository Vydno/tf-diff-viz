import * as core from "../gh/core";

/** `core.getBooleanInput` throws on an empty value; actions want a default. */
export function booleanInput(name: string, fallback: boolean): boolean {
  const raw = core.getInput(name).trim().toLowerCase();
  if (raw === "") return fallback;
  if (["true", "yes", "on", "1"].includes(raw)) return true;
  if (["false", "no", "off", "0"].includes(raw)) return false;
  throw new Error(`Input "${name}" must be a boolean, got "${raw}".`);
}

export function numberInput(name: string, fallback: number): number {
  const raw = core.getInput(name).trim();
  if (raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Input "${name}" must be a non-negative number, got "${raw}".`);
  }
  return value;
}

export function stringInput(name: string, fallback = ""): string {
  const raw = core.getInput(name).trim();
  return raw === "" ? fallback : raw;
}

/** Read a token without tripping over an empty-but-present input. */
export function tokenInput(name = "github-token"): string | undefined {
  const raw = core.getInput(name).trim();
  return raw === "" ? undefined : raw;
}

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.stack || error.message;
  return String(error);
}
