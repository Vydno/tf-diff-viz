/**
 * The slice of the GitHub Actions runner protocol this project needs,
 * implemented on node built-ins only.
 *
 * The runner talks to a step through environment variables, a few append-only
 * files, and `::command::` lines on stdout. Owning these forty lines means the
 * shipped bundle contains no third-party code at all.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { EOL } from "node:os";

/** Escape the payload of a `::command::message` line. */
function escapeData(value: string): string {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/**
 * Plain log lines are still scanned for workflow commands by the runner. Text
 * derived from a plan or a pull request must not be able to issue one, so any
 * line that would start with `::` is defused with a leading space.
 */
function defuse(message: string): string {
  return message.replace(/^[ \t]*::/gm, (match) => ` ${match}`);
}

function command(name: string, message: string): void {
  process.stdout.write(`::${name}::${escapeData(message)}${EOL}`);
}

export function getInput(name: string, options: { required?: boolean } = {}): string {
  const value = (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] ?? "").trim();
  if (options.required && value === "") {
    throw new Error(`Input required and not supplied: ${name}`);
  }
  return value;
}

export function info(message: string): void {
  process.stdout.write(defuse(message) + EOL);
}

export function debug(message: string): void {
  command("debug", message);
}

export function warning(message: string): void {
  command("warning", message);
}

export function error(message: string): void {
  command("error", message);
}

/** Mark the step as failed without cutting off pending output. */
export function setFailed(message: string): void {
  process.exitCode = 1;
  error(message);
}

/**
 * Append `name=value` to a runner file using the heredoc form, with a random
 * delimiter so a value can never terminate its own block and smuggle in a
 * second key.
 */
function appendKeyValue(file: string, name: string, value: string): void {
  const delimiter = `tfdv_${randomUUID()}`;
  if (name.includes(delimiter) || value.includes(delimiter)) {
    throw new Error("Refusing to write a value that contains the output delimiter.");
  }
  if (/[\r\n]/.test(name)) {
    throw new Error(`Invalid output name: ${JSON.stringify(name)}`);
  }
  appendFileSync(file, `${name}<<${delimiter}${EOL}${value}${EOL}${delimiter}${EOL}`, "utf8");
}

export function setOutput(name: string, value: unknown): void {
  const file = process.env["GITHUB_OUTPUT"];
  if (!file) {
    debug(`GITHUB_OUTPUT is not set; dropping output "${name}".`);
    return;
  }
  const text = typeof value === "string" ? value : value == null ? "" : JSON.stringify(value);
  appendKeyValue(file, name, text);
}

/** Append markdown to the job summary. Throws when the runner offers none. */
export function appendSummary(markdown: string): void {
  const file = process.env["GITHUB_STEP_SUMMARY"];
  if (!file) throw new Error("GITHUB_STEP_SUMMARY is not set.");
  appendFileSync(file, markdown.endsWith("\n") ? markdown : `${markdown}${EOL}`, "utf8");
}
