/**
 * The locally installed Chrome, headless, over the DevTools protocol, set up
 * so that the same page always gives the same pixels. Node built-ins only, as
 * in scripts/browser-check.mjs.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

/** What would make two captures of one page differ, switched off. */
const FLAGS = [
  "--headless=new",
  "--remote-debugging-port=0",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-extensions",
  "--disable-background-networking",
  // Not covered by the flag above: it downloads megabytes into the profile.
  "--disable-component-update",
  // And whatever else Chrome would like to fetch finds no host but the
  // script's own server.
  "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
  "--disable-sync",
  // Drawn by the CPU: a graphics driver is one more thing that can differ.
  "--disable-gpu",
  "--force-color-profile=srgb",
  "--disable-lcd-text",
  "--font-render-hinting=none",
  "--hide-scrollbars",
  "--lang=en-US",
];

/**
 * No fold turns and no caret blinks half way through a capture. Added through
 * the protocol, so the report file and its CSP stay as the CLI wrote them.
 */
const STILL = `*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }`;

/** A limit in seconds, for a machine that needs another one. */
export function limit(name: string, seconds: number): number {
  const asked = process.env[name];
  if (!asked) return seconds;
  if (!(Number(asked) > 0)) throw new Error(`${name} is "${asked}", not a number of seconds`);
  return Number(asked);
}

/** The flags in `CHROME_FLAGS`: split on spaces, except inside double quotes. */
export function splitFlags(text: string): string[] {
  return (text.match(/(?:[^\s"]|"[^"]*")+/g) ?? []).map((flag) => flag.replaceAll('"', ""));
}

export interface Viewport {
  width: number;
  height: number;
  scale: number;
  mobile: boolean;
}

export interface Page {
  /** As the browser names itself: `Chrome/159.0.8154.113`. */
  version: string;
  viewport(view: Viewport): Promise<void>;
  /** A full load, even of the page that is already open. */
  open(url: string, mode: "light" | "dark"): Promise<void>;
  /** Run `fn(arg)` in the page. It must not use anything from its surroundings. */
  run<A, T>(fn: (arg: A) => T | Promise<T>, arg: A): Promise<T>;
  mouse(type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number): Promise<void>;
  /** Resolves when what the last action changed is on screen. */
  settle(): Promise<void>;
  png(): Promise<Buffer>;
  close(): Promise<void>;
}

export function findChrome(): string {
  // A path that was asked for is used or refused, never replaced by another browser.
  const asked = process.env.CHROME_BIN;
  const found = asked ? [asked].find((path) => existsSync(path)) : CHROME_PATHS.find((path) => existsSync(path));
  if (!found) throw new Error(asked ? `CHROME_BIN is ${asked}, which does not exist` : "no Chrome found; install it, or set CHROME_BIN to the path of one");
  if (typeof WebSocket !== "function") throw new Error("needs Node 22 or later, for its built-in WebSocket");
  return found;
}

/** What is waited for, how to say that it took too long, the limit, and what sets it going. */
type Wait = <T>(what: string, late: string, seconds: number, start: (resolve: (value: T) => void, reject: (error: Error) => void) => void) => Promise<T>;

/**
 * What Chrome opens at the start; the pictures are taken in a tab of the
 * script's own. On a Mac a form control is as wide as the "Show scroll bars"
 * setting makes it, which `--hide-scrollbars` does not change, and by default
 * the setting follows whether a mouse is attached. macOS reads a setting from
 * the arguments of a program before anywhere else, for that process alone, so
 * this pins it. Headless Chrome opens one page only and takes the value for
 * its address, which is why it stands where `about:blank` would.
 */
function firstPage(): string[] {
  return process.platform === "darwin" ? ["-AppleShowScrollBars", "Always"] : ["about:blank"];
}

export async function launch(chrome: string): Promise<Page> {
  // Chrome is up in a second or two, and the slowest call takes a few; these
  // only have to be shorter than anyone's patience.
  const startLimit = limit("MEDIA_START_TIMEOUT", 30);
  const callLimit = limit("MEDIA_CALL_TIMEOUT", 60);

  const profile = mkdtempSync(join(tmpdir(), "tf-diff-viz-media-"));
  const browser = spawn(chrome, [...FLAGS, ...splitFlags(process.env.CHROME_FLAGS ?? ""), `--user-data-dir=${profile}`, ...firstPage()], {
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, TZ: "UTC", LANG: "en_US.UTF-8", LC_ALL: "en_US.UTF-8" },
    // A process group of its own, so that its helpers can be stopped with it.
    detached: true,
  });
  const kill = () => {
    try {
      if (browser.pid !== undefined) process.kill(-browser.pid, "SIGKILL");
    } catch {
      // Gone already.
    }
  };
  // Whatever happens, neither Chrome nor its profile outlives the script.
  const discard = () => {
    kill();
    // A helper may take a moment to die, and writes to the profile until then.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    } catch (error) {
      // Worth a word, but not worth hiding why the run failed.
      console.error(`could not remove ${profile}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  process.on("exit", discard);
  const exited = new Promise<void>((resolve) => {
    browser.once("exit", () => resolve());
    browser.once("error", () => resolve());
  });

  // Everything that waits for Chrome waits through here: it ends with an
  // answer, at its time limit, or at once when Chrome is gone.
  let gone: string | undefined;
  const waits = new Set<(error: Error) => void>();
  const wait: Wait = (what, late, seconds, start) => {
    let timer: NodeJS.Timeout | undefined;
    let fail: ((error: Error) => void) | undefined;
    return new Promise<any>((resolve, reject) => {
      if (gone !== undefined) throw new Error(`${what}: ${gone}`);
      fail = (error) => reject(new Error(`${what}: ${error.message}`));
      waits.add(fail);
      timer = setTimeout(() => reject(new Error(`${what} ${late} within ${seconds} s`)), seconds * 1000);
      start(resolve, reject);
    }).finally(() => {
      clearTimeout(timer);
      if (fail) waits.delete(fail);
    });
  };
  const lost = () => {
    gone ??= "Chrome went away";
    for (const fail of waits) fail(new Error(gone));
  };

  let socket: WebSocket | undefined;
  const close = async () => {
    if (socket) socket.onclose = null;
    socket?.close();
    kill();
    await exited;
    process.off("exit", discard);
    discard();
  };

  try {
    let text = "";
    const endpoint = await wait<string>("Chrome", "did not say where it listens", startLimit, (resolve, reject) => {
      browser.stderr.on("data", (chunk) => {
        text += chunk;
        const found = /DevTools listening on (ws:\/\/\S+)/.exec(text);
        if (found) resolve(found[1]!);
      });
      browser.on("error", (error) => reject(new Error(`cannot start Chrome: ${error.message}`)));
      // "close" comes after the last of its output, but not while a helper
      // still holds the pipe.
      const ended = () => reject(new Error(`Chrome exited before it was ready (${browser.signalCode ?? `exit ${browser.exitCode}`}):\n${text.trim()}`));
      browser.on("close", ended);
      browser.on("exit", () => setTimeout(ended, 500).unref());
    }).catch((error: Error) => {
      // What Chrome did say is the only clue to why it did not start.
      throw text.trim() === "" || error.message.includes(text.trim()) ? error : new Error(`${error.message}:\n${text.trim()}`);
    });
    browser.on("exit", lost);

    const opened = new WebSocket(endpoint);
    socket = opened;
    opened.onclose = lost;
    await wait<void>("Chrome's DevTools socket", "did not open", startLimit, (resolve, reject) => {
      opened.onopen = () => resolve();
      opened.onerror = () => reject(new Error("cannot reach Chrome's DevTools socket"));
    });
    return await control(opened, wait, callLimit, close);
  } catch (error) {
    await close();
    throw error;
  }
}

/** The page to capture, over an open socket. */
async function control(socket: WebSocket, wait: Wait, callLimit: number, close: () => Promise<void>): Promise<Page> {
  let lastId = 0;
  let loads = 0;
  let sessionId: string | undefined;
  const pending = new Map<number, (msg: any) => void>();
  const waiting = new Map<string, () => void>();
  // A console error, an exception or a CSP violation means the picture is not
  // of a working report.
  const problems: string[] = [];
  socket.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id !== undefined) {
      pending.get(msg.id)?.(msg);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") problems.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") problems.push(msg.params.entry.text);
    waiting.get(msg.method)?.();
  };
  const send = (method: string, params: object = {}): Promise<any> => {
    const id = ++lastId;
    return wait<any>(method, "got no answer", callLimit, (resolve, reject) => {
      // Sending on a closed socket does nothing at all, not even an error.
      if (socket.readyState !== WebSocket.OPEN) throw new Error(`${method}: Chrome went away`);
      pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    }).finally(() => pending.delete(id));
  };

  const { product } = await send("Browser.getVersion");
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.bringToFront");
  await send("Emulation.setTimezoneOverride", { timezoneId: "UTC" });
  await send("Emulation.setLocaleOverride", { locale: "en-US" });

  const page: Page = {
    version: product,

    async viewport({ width, height, scale, mobile }) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
    },

    async open(url, mode) {
      // The mode comes from the system's preference, as it does for a first-time reader.
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: mode }] });
      const target = new URL(url);
      // Without a new query, a URL with a hash only scrolls the page it is on.
      target.search = `load=${++loads}`;
      const loaded = wait<void>(url, "did not load", callLimit, (resolve) => waiting.set("Page.loadEventFired", resolve));
      const [{ errorText }] = await Promise.all([send("Page.navigate", { url: target.href }), loaded]);
      if (errorText) throw new Error(`cannot open ${url}: ${errorText}`);
      await page.run((css) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }, STILL);
      await page.run(async () => void (await document.fonts.ready), null);
      await page.settle();
    },

    async run(fn, arg) {
      const { result, exceptionDetails } = await send("Runtime.evaluate", {
        expression: `(${fn})(${JSON.stringify(arg)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },

    async mouse(type, x, y) {
      const button = type === "mouseMoved" ? {} : { button: "left", clickCount: 1 };
      await send("Input.dispatchMouseEvent", { type, x, y, ...button });
    },

    async settle() {
      // Two frames: one for what is pending, one for what that asked for.
      await page.run(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))), null);
      if (problems.length > 0) throw new Error(`the page reported:\n  ${problems.join("\n  ")}`);
    },

    async png() {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },

    close,
  };
  return page;
}
