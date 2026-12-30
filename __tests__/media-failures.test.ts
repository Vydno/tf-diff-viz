/** `npm run media` when something is wrong: it ends, says what, and leaves nothing behind. No browser needed. */
import { spawn } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launch, splitFlags } from "../scripts/media/chrome";

const ROOT = join(__dirname, "..");
/** Far below the script's own limits, so only a run that ends by itself passes. */
const SOON = 15_000;

let box: string;
let env: Record<string, string>;

beforeEach(() => {
  box = mkdtempSync(join(tmpdir(), "tf-diff-viz-test-"));
  const stub = join(box, "chrome");
  writeFileSync(stub, `#!/bin/sh\nexec "${process.execPath}" "${join(__dirname, "chrome-stub.mjs")}" "$@"\n`);
  chmodSync(stub, 0o755);
  mkdirSync(join(box, "tmp"));
  env = { CHROME_BIN: stub, CHROME_FLAGS: "", STUB_PID: join(box, "pid"), TMPDIR: join(box, "tmp") };
});

afterEach(() => {
  // Only when a test failed: a stub that a run left behind.
  if (alive()) process.kill(Number(readFileSync(env.STUB_PID!, "utf8")), "SIGKILL");
  vi.unstubAllEnvs();
  rmSync(box, { recursive: true, force: true, maxRetries: 3 });
});

/** A checkout of its own, because a run empties `media/`. */
function checkout(): string {
  const root = join(box, "repo");
  mkdirSync(join(root, "examples"), { recursive: true });
  for (const name of ["bin", "node_modules", "package.json", "scripts", "src", "tsconfig.json"]) symlinkSync(join(ROOT, name), join(root, name));
  cpSync(join(ROOT, "examples", "plans"), join(root, "examples", "plans"), { recursive: true });
  return root;
}

function alive(): boolean {
  try {
    process.kill(Number(readFileSync(env.STUB_PID!, "utf8")), 0);
    return true;
  } catch {
    return false;
  }
}

interface Ending {
  code: number | null;
  output: string;
}

function run(cwd: string, extra: Record<string, string>, signal?: NodeJS.Signals): Promise<Ending> {
  const child = spawn(process.execPath, ["scripts/media.mjs", "--screenshots"], { cwd, env: { ...process.env, ...env, ...extra } });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  const poll = setInterval(() => {
    if (!signal || !existsSync(env.STUB_PID!)) return;
    clearInterval(poll);
    child.kill(signal);
  }, 50);
  return new Promise((resolve, reject) => {
    const hung = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`still running after ${SOON / 1000} s, having said:\n${output}`));
    }, SOON);
    child.on("exit", (code) => {
      clearInterval(poll);
      clearTimeout(hung);
      resolve({ code, output });
    });
  });
}

/**
 * The script kills Chrome and ends without waiting for it, as it should, so
 * the system may not have taken the process away yet when the script is gone.
 */
async function expectNothingLeft(): Promise<void> {
  await vi.waitFor(() => expect(alive()).toBe(false), { timeout: 2000, interval: 20 });
  expect(readdirSync(env.TMPDIR!).filter((name) => name.startsWith("tf-diff-viz-"))).toEqual([]);
}

describe("a run that Chrome fails", () => {
  it.each([
    ["exits at start", "exit", {}, /^media: Chrome exited before it was ready \(exit 1\):\nstub: no usable sandbox$/m],
    ["never says where it listens", "mute", { MEDIA_START_TIMEOUT: "1" }, /^media: Chrome did not say where it listens within 1 s/m],
    ["dies while it is set up", "die:4", {}, /^media: .*Chrome went away$/m],
    ["dies between two screenshots", "die:12", {}, /^media: .*Chrome went away$/m],
    ["closes the socket and keeps running", "close:12", {}, /^media: .*Chrome went away$/m],
    ["stops answering", "deaf:12", { MEDIA_CALL_TIMEOUT: "1" }, /^media: .* got no answer within 1 s/m],
    ["takes too long as a whole", "deaf:12", { MEDIA_RUN_TIMEOUT: "3" }, /^media: not finished after 3 s/m],
  ])("ends when it %s", async (_, stub, extra, message) => {
    const { code, output } = await run(checkout(), { STUB: stub, ...extra });
    expect(output).toMatch(message);
    expect(output.match(/^media: (?!Stub)/gm)).toHaveLength(1);
    expect(code).toBe(1);
    await expectNothingLeft();
  }, SOON + 5_000);

  it.each(["SIGINT", "SIGTERM", "SIGHUP"] as const)("leaves nothing behind after %s", async (signal) => {
    const { code } = await run(checkout(), { STUB: "mute" }, signal);
    expect(code).toBe(1);
    await expectNothingLeft();
  }, SOON + 5_000);
});

describe("a call after Chrome is gone", () => {
  it.each(["die:9", "close:9"])("is refused at once (%s)", async (stub) => {
    for (const [name, value] of Object.entries({ ...env, STUB: stub })) vi.stubEnv(name, value);
    const page = await launch(env.CHROME_BIN!);
    // Nothing is waiting for an answer when the socket closes.
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect(page.run(() => 1, null)).rejects.toThrow("Chrome went away");
    await page.close();
    await expectNothingLeft();
  }, SOON);
});

describe("a plan that is not there", () => {
  it("fails the run before Chrome starts", async () => {
    const root = checkout();
    rmSync(join(root, "examples", "plans", "mixed"), { recursive: true });
    const { code, output } = await run(root, { STUB: "mute" });
    expect(output).toContain('media: examples/plans/ has no "mixed"');
    expect(code).toBe(1);
    expect(existsSync(env.STUB_PID!)).toBe(false);
  }, SOON + 5_000);
});

describe("CHROME_FLAGS", () => {
  it("splits on spaces, except inside double quotes", () => {
    expect(splitFlags("")).toEqual([]);
    expect(splitFlags(" --no-sandbox  --a=b ")).toEqual(["--no-sandbox", "--a=b"]);
    expect(splitFlags('--no-sandbox "--rules=MAP * x" --name="a b"')).toEqual(["--no-sandbox", "--rules=MAP * x", "--name=a b"]);
  });
});
