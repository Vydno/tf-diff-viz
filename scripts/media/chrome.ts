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

const LOAD_TIMEOUT = 60_000;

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

export async function launch(chrome: string): Promise<Page> {
  const profile = mkdtempSync(join(tmpdir(), "tf-diff-viz-media-"));
  const extra = (process.env.CHROME_FLAGS ?? "").split(" ").filter(Boolean);
  const browser = spawn(chrome, [...FLAGS, ...extra, `--user-data-dir=${profile}`, "about:blank"], {
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, TZ: "UTC", LANG: "en_US.UTF-8", LC_ALL: "en_US.UTF-8" },
  });
  // Whatever happens, Chrome does not outlive the script.
  const kill = () => browser.kill("SIGKILL");
  process.on("exit", kill);
  const exited = new Promise<void>((resolve) => browser.once("exit", () => resolve()));

  const endpoint = await new Promise<string>((resolve, reject) => {
    let text = "";
    browser.stderr.on("data", (chunk) => {
      text += chunk;
      const found = /DevTools listening on (ws:\/\/\S+)/.exec(text);
      if (found) resolve(found[1]!);
    });
    browser.on("error", reject);
    browser.on("exit", () => reject(new Error(`Chrome exited before it was ready:\n${text}`)));
  });

  const socket = new WebSocket(endpoint);
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve();
    socket.onerror = () => reject(new Error("cannot reach Chrome's DevTools socket"));
  });

  let lastId = 0;
  let loads = 0;
  let sessionId: string | undefined;
  const pending = new Map<number, { method: string; resolve: (value: any) => void; reject: (error: Error) => void }>();
  const waiting = new Map<string, () => void>();
  // A console error, an exception or a CSP violation means the picture is not
  // of a working report.
  const problems: string[] = [];
  socket.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id !== undefined) {
      const call = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.error) call.reject(new Error(`${call.method}: ${msg.error.message}`));
      else call.resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") problems.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") problems.push(msg.params.entry.text);
    waiting.get(msg.method)?.();
  };
  // A browser that dies must fail the run, not leave it waiting for an answer.
  socket.onclose = () => {
    for (const call of pending.values()) call.reject(new Error(`${call.method}: Chrome went away`));
    pending.clear();
  };
  const send = (method: string, params: object = {}): Promise<any> => {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      pending.set(id, { method, resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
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
      let timer: NodeJS.Timeout | undefined;
      const loaded = new Promise<void>((resolve, reject) => {
        waiting.set("Page.loadEventFired", resolve);
        timer = setTimeout(() => reject(new Error(`${url} did not load in ${LOAD_TIMEOUT / 1000} s`)), LOAD_TIMEOUT);
      });
      const [{ errorText }] = await Promise.all([send("Page.navigate", { url: target.href }), loaded]).finally(() => clearTimeout(timer));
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

    async close() {
      socket.onclose = null;
      socket.close();
      browser.kill();
      // Chrome writes to its profile until it is gone.
      await exited;
      process.off("exit", kill);
      rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    },
  };
  return page;
}
