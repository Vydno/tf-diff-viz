import { spawn } from "node:child_process";

export interface ExecResult {
  /** Exit code, or -1 when the process could not be started or was killed. */
  code: number;
  stdout: Buffer;
  stderr: string;
}

/**
 * Run a program and capture its output.
 *
 * Arguments are passed as an array and no shell is involved, so a file name
 * or a git ref can never be interpreted as shell syntax.
 */
export function run(
  bin: string,
  args: readonly string[],
  options: { cwd?: string } = {},
): Promise<ExecResult> {
  return new Promise((resolve) => {
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let settled = false;
    const finish = (code: number, extra = ""): void => {
      if (settled) return;
      settled = true;
      resolve({
        code,
        stdout: Buffer.concat(stdout),
        stderr: Buffer.concat(stderr).toString("utf8") + extra,
      });
    };

    const child = spawn(bin, [...args], {
      cwd: options.cwd,
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", (error) => finish(-1, error.message));
    child.on("close", (code) => finish(code ?? -1));
  });
}
