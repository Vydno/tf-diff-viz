/**
 * Dev helper: check the HTML report's client behaviour in a real browser.
 *
 * Renders a fresh `.preview/index.html`, serves it on 127.0.0.1 and drives the
 * locally installed Chrome over the DevTools protocol: grouping, folding,
 * filtering, the outline, the risk banner, the skip link, deep links, console
 * and CSP errors, and horizontal overflow per skin and theme. Last, the browser
 * bundle renders the fixtures in a Web Worker, and a page with a strict policy
 * shows its reports in sandboxed frames. Node built-ins only. Chrome comes from
 * `CHROME_BIN` or the usual macOS/Linux paths; with none installed the check is
 * skipped and exits 0, which is why it is not part of `npm run all` or CI.
 *
 *   npm run browser-check
 *   BROWSER_CHECK_SHOTS=/tmp/shots npm run browser-check   # also save screenshots
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildBrowser } from "./build-browser.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const chrome = [
  process.env.CHROME_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((path) => path && existsSync(path));
if (!chrome) {
  console.log("browser-check: skipped, no Chrome binary found (set CHROME_BIN to use one)");
  process.exit(0);
}
if (typeof WebSocket !== "function") {
  console.error("browser-check: needs Node 22 or later, for its built-in WebSocket");
  process.exit(1);
}

// Mirrors MODULE_OPEN_LIMIT, TYPE_OPEN_LIMIT (groups.ts) and AUTO_EXPAND_LIMIT (html.ts).
const LIMITS = { modules: 40, types: 8, cards: 10 };
const BIG = "platform-large";
const SMALL = "prod";

execFileSync(process.execPath, ["scripts/preview.mjs"], { cwd: ROOT, stdio: "ignore" });
const page = readFileSync(join(ROOT, ".preview", "index.html"));
// The same commit planned again, with the two resources it changed.
const rerun = readFileSync(join(ROOT, ".preview", "rerun.html"));
const RERUN_CHANGED = JSON.parse(readFileSync(join(ROOT, ".preview", "rerun.json"), "utf8"));
// One workspace of 121 outputs, for the keyboard path through a long table.
const manyOutputs = readFileSync(join(ROOT, ".preview", "outputs.html"));
// The generated plan with its resource list cut short, for the Drift tab's `cut` rows.
const driftCut = readFileSync(join(ROOT, ".preview", "drift.html"));
// A plan drawn with its sensitive values shown: the banner and the marks.
const unmasked = readFileSync(join(ROOT, ".preview", "unmasked.html"));

// The browser bundle, built from the source being checked, and a worker around
// it as a page would write one. The worker's own policy lets it load scripts
// from here and connect to nothing.
const { outfile: rendererFile } = await buildBrowser({ outfile: join(ROOT, ".preview", "tf-diff-viz-browser.mjs") });
const renderer = readFileSync(rendererFile);
const WORKER = `
import { renderPlan } from "./renderer.mjs";
onmessage = ({ data }) => {
  try {
    const dom = typeof window !== "undefined" || typeof document !== "undefined";
    postMessage({ dom, html: renderPlan(data.plan, data.options) });
  } catch (error) {
    postMessage({ error: String(error) });
  }
};`;
const WORKER_POLICY = "default-src 'none'; script-src 'self'";
// A page that frames a report, with the policy docs/browser.md gives.
const { cspSources, renderPlan } = await import(pathToFileURL(rendererFile).href);
const HOST_POLICY = [
  "default-src 'none'",
  `script-src 'self' ${cspSources().script.join(" ")}`,
  `style-src 'self' ${cspSources().style.join(" ")}`,
  "img-src data:",
  "frame-src blob:",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");
let rendered = "";
let sendRest = () => {};
const requests = [];

const server = createServer((req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  requests.push(path);
  if (path === "/" || path === "/index.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page);
  else if (path === "/rerun.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(rerun);
  else if (path === "/outputs.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(manyOutputs);
  else if (path === "/drift.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(driftCut);
  else if (path === "/host.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><link rel="icon" href="data:,"><title>worker</title>`);
  else if (path === "/frames.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": HOST_POLICY }).end(`<!doctype html><link rel="icon" href="data:,"><title>frames</title>`);
  else if (path === "/worker.mjs") res.writeHead(200, { "content-type": "text/javascript", "content-security-policy": WORKER_POLICY }).end(WORKER);
  else if (path === "/renderer.mjs") res.writeHead(200, { "content-type": "text/javascript" }).end(renderer);
  else if (path === "/rendered.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(rendered);
  else if (path === "/refused.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "script-src 'none'" }).end(page);
  else if (path === "/bare.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'" }).end(page);
  else if (path === "/slow.html") {
    // All but the script and what follows it, until a check lets the rest go.
    const cut = page.lastIndexOf("<script>");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).write(page.subarray(0, cut));
    sendRest = () => res.end(page.subarray(cut));
  } else if (path === "/broken.html") {
    // The script fails right after it opened what the address names, and the
    // page notes how far it had scrolled by then. Its own policy would refuse
    // both additions, so it goes without.
    const html = page.toString().replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "");
    const cut = html.lastIndexOf("<script>");
    const end = html.lastIndexOf("</body>");
    const failing = `<script>{ const add = window.addEventListener; window.addEventListener = function (type) { if (type === "hashchange") throw new Error("injected"); return add.apply(this, arguments); }; }</script>`;
    const noting = `<script>window.scrolledTo = window.scrollY;</script>`;
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html.slice(0, cut) + failing + html.slice(cut, end) + noting + html.slice(end));
  } else if (path === "/unmasked.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(unmasked);
  else res.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

const profile = mkdtempSync(join(tmpdir(), "tf-diff-viz-chrome-"));
const browser = spawn(
  chrome,
  ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync", "about:blank"],
  { stdio: ["ignore", "ignore", "pipe"] },
);

// Whatever happens, Chrome does not outlive the check.
process.on("exit", () => browser.kill("SIGKILL"));
const exited = new Promise((resolve) => browser.once("exit", resolve));
async function cleanup() {
  server.close();
  browser.kill();
  // Chrome writes to its profile until it is gone.
  await exited;
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
const watchdog = setTimeout(() => {
  console.error("browser-check: timed out");
  process.exit(1);
}, 120_000);

/* ---------- DevTools protocol ---------- */

const endpoint = await new Promise((resolve, reject) => {
  let text = "";
  browser.stderr.on("data", (chunk) => {
    text += chunk;
    const found = /DevTools listening on (ws:\/\/\S+)/.exec(text);
    if (found) resolve(found[1]);
  });
  browser.on("exit", () => reject(new Error(`Chrome exited before it was ready:\n${text}`)));
});

const socket = new WebSocket(endpoint);
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = () => reject(new Error("cannot reach Chrome's DevTools socket"));
});
let lastId = 0;
const pending = new Map();
const listeners = new Set();
socket.onmessage = (event) => {
  const msg = JSON.parse(String(event.data));
  if (msg.id === undefined) {
    for (const listener of listeners) listener(msg);
    return;
  }
  const call = pending.get(msg.id);
  pending.delete(msg.id);
  if (msg.error) call.reject(new Error(`${call.method}: ${msg.error.message}`));
  else call.resolve(msg.result);
};
function send(method, params = {}, sessionId) {
  const id = ++lastId;
  socket.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((resolve, reject) => pending.set(id, { method, resolve, reject }));
}

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const cdp = (method, params) => send(method, params, sessionId);
function nextEvent(method) {
  return new Promise((resolve) => {
    const listener = (msg) => {
      if (msg.sessionId !== sessionId || msg.method !== method) return;
      listeners.delete(listener);
      resolve(msg.params);
    };
    listeners.add(listener);
  });
}

// Every console error or warning, uncaught exception and CSP violation is a failure.
const problems = [];
// The sessions of sandboxed frames, which Chrome may run in a process of their own.
const frameSessions = new Set();
// Set by a check that wants a real confirm: collects its message and accepts it.
let confirms = null;
listeners.add((msg) => {
  if (msg.sessionId !== sessionId && !frameSessions.has(msg.sessionId)) return;
  const p = msg.params;
  if (msg.method === "Runtime.exceptionThrown") problems.push(`exception: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
  if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning", "assert"].includes(p.type)) {
    problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(" ")}`);
  }
  if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(p.entry.level)) problems.push(`${p.entry.source}: ${p.entry.text}`);
  // A check that expects a confirm stands in for it; a real dialog would
  // block the page, so it is dismissed and counted.
  if (msg.method === "Page.javascriptDialogOpening" && confirms && p.type === "confirm") {
    confirms.push(p.message);
    send("Page.handleJavaScriptDialog", { accept: true }, msg.sessionId).catch(() => {});
  } else if (msg.method === "Page.javascriptDialogOpening") {
    problems.push(`unexpected ${p.type} dialog: ${p.message}`);
    cdp("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});
  }
});
await cdp("Page.enable");
await cdp("Page.bringToFront");
await cdp("Runtime.enable");
await cdp("Log.enable");
await cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: `document.addEventListener("securitypolicyviolation", (e) => console.error("CSP violation: " + e.violatedDirective));`,
});

/**
 * `mobile` widens the layout viewport to fit what overflows, as a phone does,
 * which hides a page wider than the screen: overflow checks turn it off.
 */
async function viewport(width, mobile = width < 600) {
  await cdp("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile });
}

let loads = 0;
async function open(hash = "", file = "") {
  const loaded = nextEvent("Page.loadEventFired");
  // A fresh query string each time, so a hash-only change is still a full load.
  await cdp("Page.navigate", { url: `${base}${file}?load=${++loads}${hash}` });
  await loaded;
}

async function key(name, code, keyCode, text, modifiers = 0) {
  const extra = text ? { text } : {};
  await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: keyCode, modifiers, ...extra });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode, modifiers });
}

/** A printable key, as typed: `press("j")`, `press("V", 8)` for Shift+V. */
const KEY_CODES = { "/": ["Slash", 191], "[": ["BracketLeft", 219], "]": ["BracketRight", 221] };
async function press(char, modifiers = 0) {
  const [code, keyCode] = KEY_CODES[char] ?? [`Key${char.toUpperCase()}`, char.toUpperCase().charCodeAt(0)];
  await key(char, code, keyCode, char, modifiers);
}

/** A real mouse click at the centre of what `pick(h)` returns, scrolled into view first. */
async function clickOn(pick, arg) {
  const point = await evaluate(
    `(h, arg) => {
      const el = (${pick})(h, arg);
      el.scrollIntoView({ block: "center" });
      const box = el.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    }`,
    arg,
  );
  if (typeof point[0] !== "number") throw new Error(`nothing to click: ${point}`);
  const [x, y] = point;
  await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await cdp("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}

/** In-page helpers, handed to every check as `h`. */
function helpers() {
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const section = (slug) => $$(".ws").find((s) => s.getAttribute("data-ws") === slug);
  const panel = (slug) => section(slug).querySelector('[data-panel="changes"]');
  const shown = (el) => !el.closest("[hidden]");
  const risky = (root) => !!root.querySelector('.res[data-action="delete"], .res[data-action="replace"]');
  const input = (el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const escape = (el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  const waitFor = (test, what) =>
    new Promise((resolve, reject) => {
      const until = Date.now() + 3000;
      const poll = () => (test() ? resolve() : Date.now() > until ? reject(new Error(`timed out waiting for ${what}`)) : setTimeout(poll, 10));
      poll();
    });
  const ancestorsOpen = (el, stop) => {
    for (let node = el.parentElement; node && node !== stop; node = node.parentElement) {
      if (node.tagName === "DETAILS" && !node.open) return false;
    }
    return true;
  };
  // Groups hide exactly when nothing inside them is left to show.
  const emptyGroupsHidden = (root) =>
    $$(".grp", root).every((g) => g.hidden === !$$(".res", g).some((c) => !c.hidden));
  // Review: the cards a check marks, as the page and the storage see them.
  const reviewed = (root) => $$(".res.is-rv", root);
  // Null where the browser blocks storage: then only the page is compared.
  const stored = (slug) => {
    let store;
    try {
      store = window.localStorage;
    } catch {
      return null;
    }
    const raw = store.getItem(section(slug).getAttribute("data-rv-key"));
    return raw === null ? [] : JSON.parse(raw).ids;
  };
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  // Every count the page shows for a workspace agrees with the marked cards.
  const reviewCounts = (slug) => {
    const out = [];
    const p = panel(slug);
    const marked = new Set(reviewed(p));
    const box = $$(".rv-box").find((b) => b.getAttribute("data-ws") === slug);
    const heads = [section(slug).querySelector(".rv-head"), box];
    for (const head of heads) {
      for (const d of $$(".rv-d", head)) if (d.textContent !== String(marked.size)) out.push(`count reads ${d.textContent}, ${marked.size} marked`);
    }
    if (box.querySelector(".rv-bar").value !== marked.size) out.push("progress bar disagrees");
    // The module tree keeps its plan totals while another grouping shows.
    const tree = p.querySelector(".tree:not(.tree-alt)");
    for (const g of $$(".grp", p).filter((g) => !tree.hidden || !tree.contains(g))) {
      const cards = $$(".res", g);
      const n = g.querySelector(":scope > summary .rv-n");
      const want = `${cards.filter((c) => marked.has(c)).length} of ${cards.length} reviewed`;
      if (n && n.textContent !== want) out.push(`${g.id}: "${n.textContent}", want "${want}"`);
    }
    const outline = $$(".outline").find((o) => o.getAttribute("data-ws") === slug);
    for (const link of tree.hidden ? [] : $$(".ol-link", outline ?? document.createElement("div"))) {
      const g = document.getElementById(link.getAttribute("data-target"));
      const done = $$(".res", g).filter((c) => marked.has(c)).length;
      if (link.querySelector(".ol-rv").firstChild.nodeValue !== String(done)) out.push(`outline ${g.id} reads ${link.querySelector(".ol-rv").textContent}`);
    }
    // Storage holds the fingerprints of the marked cards.
    const ids = stored(slug);
    if (ids !== null && (ids.length !== marked.size || ids.some((fp) => !marked.has(p.querySelector(`.res[data-rv="${fp}"]`))))) out.push("storage disagrees with the page");
    // Group and plan marks name what they would mark while a filter hides some.
    const label = (cards, text) => {
      const left = cards.filter((c) => !marked.has(c));
      const shownLeft = left.filter((c) => !c.hidden).length;
      if (left.length === 0) return "Reviewed";
      if (shownLeft === left.length) return text;
      return shownLeft > 0 ? `Mark ${shownLeft} shown reviewed` : "All shown reviewed";
    };
    // Module buttons, while the module tree holds the cards.
    for (const g of tree.hidden ? [] : $$(".grp-mod", p)) {
      const bl = g.querySelector(":scope > summary .rv-mod .rv-bl");
      const want = label($$(".res", g), "Mark module reviewed");
      if (bl.textContent !== want) out.push(`${g.id}: module button reads "${bl.textContent}", want "${want}"`);
    }
    for (const head of heads) {
      for (const plan of $$(".js-rv-plan .rv-bl", head)) {
        const own = plan.closest(".rv-box") ? "Mark entire plan reviewed" : "Mark plan reviewed";
        const want = label($$(".res", p), own).replace(/^Reviewed$/, "Plan reviewed");
        if (plan.textContent !== want) out.push(`plan button reads "${plan.textContent}", want "${want}"`);
      }
    }
    for (const c of $$(".res", p)) if (c.querySelector(".rvl input").checked !== marked.has(c)) out.push(`${c.id}: box and mark disagree`);
    return out;
  };
  // A module that the active filter shows only in part; the reviewer's case,
  // a module narrowed to one card, first.
  const partlyShown = (p) => {
    const partly = $$(".grp-mod", p).filter((g) => {
      const n = $$(".res", g).filter((c) => !c.hidden).length;
      return n > 0 && n < $$(".res", g).length;
    });
    return partly.find((g) => $$(".res", g).filter((c) => !c.hidden).length === 1) ?? partly[0];
  };
  // Focus sits on something the reader can see.
  const focusShown = () => {
    const el = document.activeElement;
    return !el || el === document.body || !visible(el) ? [`focus on ${el ? el.outerHTML.slice(0, 80) : "nothing"}`] : [];
  };
  // The Drift tab of a workspace, and its rows in order.
  const driftPanel = (slug) => section(slug).querySelector('[role="tabpanel"][data-panel="drift"]');
  const driftRows = (slug) => $$(".dr-row", driftPanel(slug));
  // The counts under a workspace's title that filter its Changes: every one,
  // or one action's.
  const chips = (slug) => $$(".stats button[data-filter]", section(slug));
  const chip = (slug, action) => section(slug).querySelector(`.stats button[data-filter="${action}"]`);
  return { $$, section, panel, shown, risky, input, escape, waitFor, ancestorsOpen, emptyGroupsHidden, reviewed, stored, visible, reviewCounts, partlyShown, focusShown, driftPanel, driftRows, chips, chip };
}

/** Run `fn(h, arg)` in the page, or in a frame of it; it returns a list of failures. */
async function evaluate(fn, arg, frame) {
  const expression = `(async () => (${fn})((${helpers})(), ${JSON.stringify(arg ?? null)}))()`;
  // As if the reader had acted: Chrome lets a frame of another origin move focus only then.
  const userGesture = frame !== undefined;
  const { result, exceptionDetails } = await send(
    "Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true, userGesture, ...(frame?.contextId ? { contextId: frame.contextId } : {}) },
    frame?.sessionId ?? sessionId,
  );
  if (exceptionDetails) return [exceptionDetails.exception?.description ?? exceptionDetails.text];
  return result.value;
}

const results = [];
async function check(name, fn, arg, frame) {
  let failures;
  try {
    failures = await evaluate(fn, arg, frame);
  } catch (error) {
    failures = [String(error)];
  }
  results.push({ name, failures });
  console.log(`${failures.length === 0 ? "ok  " : "FAIL"} ${name}${failures.length ? `\n       ${failures.slice(0, 8).join("\n       ")}` : ""}`);
}

/* ---------- checks ---------- */

try {
  await viewport(1440);
  await open();

  for (const slug of [BIG, SMALL]) {
    await check(`default open state (${slug})`, (h, { slug, limits }) => {
      const out = [];
      const panel = h.panel(slug);
      const cards = h.$$(".res", panel);
      const destroys = cards.filter((c) => ["delete", "replace"].includes(c.getAttribute("data-action"))).length;
      for (const g of h.$$(".grp-mod", panel)) {
        if (g.open !== (cards.length <= limits.modules || h.risky(g))) out.push(`module ${g.id} open=${g.open}`);
      }
      for (const g of h.$$(".grp-type", panel)) {
        if (g.open !== (h.$$(".res", g).length <= limits.types || h.risky(g))) out.push(`type ${g.id} open=${g.open}`);
      }
      for (const c of cards) {
        const want = destroys > 0 && destroys <= limits.cards && ["delete", "replace"].includes(c.getAttribute("data-action"));
        if (c.open !== want) out.push(`card ${c.id} open=${c.open}`);
      }
      if (destroys === 0) out.push("fixture has no destroys");
      const outline = h.$$(".outline").find((o) => o.getAttribute("data-ws") === slug);
      for (const mod of h.$$(".ol-mod", outline)) {
        const group = document.getElementById(mod.querySelector(".ol-link").getAttribute("data-target"));
        const expanded = mod.querySelector(".ol-toggle").getAttribute("aria-expanded") === "true";
        if (expanded !== group.open || expanded === mod.querySelector(".ol-types").hidden) out.push(`outline ${group.id} out of step`);
      }
      return out;
    }, { slug, limits: LIMITS });
  }

  await check("Group by: every mode round-trips with each card exactly once", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const tree = panel.querySelector(".tree");
    const before = h.$$(".res", panel).map((c) => c.id);
    const home = new Map(h.$$(".res", panel).map((c) => [c.id, c.parentElement]));
    const pressed = () => h.$$("[data-group]", panel).filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("data-group"));
    for (const mode of ["type", "action", "flat", "module"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      const now = h.$$(".res", panel).map((c) => c.id);
      if (now.length !== before.length || new Set(now).size !== before.length) out.push(`${mode}: ${now.length} cards, ${new Set(now).size} distinct`);
      if (pressed().join() !== mode) out.push(`${mode}: pressed ${pressed()}`);
      const alt = panel.querySelector(".tree-alt");
      if (mode === "module") {
        if (alt || tree.hidden) out.push("module: alternative tree still shown");
        if (now.join() !== before.join()) out.push("module: card order not restored");
        if (h.$$(".res", panel).some((c) => home.get(c.id) !== c.parentElement)) out.push("module: a card is not back in its group");
        continue;
      }
      if (!alt || !tree.hidden) out.push(`${mode}: server tree not swapped out`);
      if (h.$$(".res", tree).length !== 0) out.push(`${mode}: cards left in the server tree`);
      const groups = h.$$(".grp", alt);
      if (mode === "flat" && groups.length !== 0) out.push("flat: has groups");
      if (mode === "action") {
        for (const g of groups) if (new Set(h.$$(".res", g).map((c) => c.getAttribute("data-action"))).size !== 1) out.push(`action group ${g.textContent} mixes actions`);
        const order = groups.map((g) => h.$$(".res", g)[0].getAttribute("data-action"));
        if (order.join() !== ["delete", "replace", "forget", "update", "create"].filter((a) => order.includes(a)).join()) out.push(`action order ${order}`);
      }
      if (mode === "type") {
        // The hint a type group gets: the all-module one when the type spans modules.
        const first = new Map();
        const spread = new Map();
        for (const g of h.$$(".grp-type", tree)) {
          const type = g.getAttribute("data-type");
          spread.set(type, (spread.get(type) ?? 0) + 1);
          if (!first.has(type)) first.set(type, g.hasAttribute("data-type-hint") ? g.getAttribute("data-type-hint") : (g.querySelector(".hint")?.textContent ?? ""));
        }
        if (groups.length !== first.size) out.push(`type: ${groups.length} groups for ${first.size} types`);
        let spanning = 0;
        for (const g of groups) {
          const type = g.querySelector(".grp-name").textContent;
          const hint = g.querySelector(".hint")?.textContent ?? "";
          if (hint !== first.get(type)) out.push(`type ${type}: hint "${hint}", expected "${first.get(type)}"`);
          if (spread.get(type) > 1 && hint.startsWith("most changed: ")) spanning += 1;
          if (h.$$(".res", g).some((c) => c.querySelector(".addr").textContent.length === 0)) out.push(`type ${type}: card without address`);
        }
        if (spanning === 0) out.push("type: no type spanning modules shows an all-module hint");
      }
    }
    return out;
  }, BIG);

  await check("Expand to: each level, in module and type view", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const want = { modules: [false, false, false], types: [true, false, false], resources: [true, true, false], attributes: [true, true, true] };
    for (const mode of ["module", "type"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      const root = panel.querySelector(".tree-alt") ?? panel.querySelector(".tree");
      for (const [level, [mod, group, card]] of Object.entries(want)) {
        panel.querySelector(`[data-level="${level}"]`).click();
        if (h.$$(".grp-mod", root).some((g) => g.open !== mod)) out.push(`${mode}/${level}: module folds`);
        if (h.$$(".grp-type, .grp-act", root).some((g) => g.open !== group)) out.push(`${mode}/${level}: group folds`);
        if (h.$$(".res", root).some((c) => c.open !== card)) out.push(`${mode}/${level}: card folds`);
        // Nested blocks: every one open at Attributes, else as they arrived.
        if (h.$$("details.nb", root).some((b) => b.open !== (level === "attributes" || !b.classList.contains("nb-c")))) out.push(`${mode}/${level}: nested blocks`);
      }
    }
    // Expand to stands in for the Expand all / Collapse all button the
    // toolbar had: Attributes opens every fold, Modules closes every one.
    if (panel.querySelector(".js-expand") || h.$$(".toolbar button", panel).some((b) => /(Expand|Collapse) all/.test(b.textContent))) out.push("the toolbar still has Expand all");
    panel.querySelector('[data-group="module"]').click();
    panel.querySelector('[data-level="attributes"]').click();
    if (h.$$(".grp, .res, details.nb", panel).some((d) => !d.open)) out.push("Attributes left a fold closed");
    panel.querySelector('[data-level="modules"]').click();
    if (h.$$(".grp, .res", panel).some((d) => d.open)) out.push("Modules left a fold open");
    if (panel.querySelector('[data-level="modules"]').getAttribute("aria-pressed") !== "true") out.push("Modules not pressed");
    return out;
  }, BIG);

  await open(`#long-values/changes`);
  await check("Expand to: Attributes opens nested blocks of any size, and Modules puts them back as they arrived", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const blocks = h.$$("details.nb", panel);
    const closed = blocks.filter((b) => b.classList.contains("nb-c"));
    if (closed.length === 0) out.push("no block arrives closed");
    if (closed.some((b) => b.open) || blocks.some((b) => !b.open && !b.classList.contains("nb-c"))) out.push("blocks did not arrive as marked");
    panel.querySelector('[data-level="attributes"]').click();
    if (blocks.some((b) => !b.open)) out.push(`Attributes left ${blocks.filter((b) => !b.open).length} blocks closed`);
    panel.querySelector('[data-level="modules"]').click();
    if (closed.some((b) => b.open)) out.push("Modules left a block open that arrived closed");
    if (blocks.some((b) => !b.open && !b.classList.contains("nb-c"))) out.push("Modules closed a block that arrived open");
    return out;
  }, "long-values");

  await open();
  await check("search and the action counts hide empty groups, and combine", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const search = panel.querySelector(".search");
    const cards = h.$$(".res", panel);
    const visible = () => cards.filter((c) => !c.hidden);
    const target = cards.find((c) => !c.closest(".grp-mod").open);
    const query = target.querySelector(".addr").textContent.toLowerCase();
    h.input(search, query);
    const hits = cards.filter((c) => (c.getAttribute("data-search") ?? "").includes(query));
    if (visible().length !== hits.length || hits.length === 0) out.push(`search: ${visible().length} shown, ${hits.length} match`);
    if (!h.emptyGroupsHidden(panel)) out.push("search: group visibility");
    if (hits.length <= 12 && hits.some((c) => !c.open || !h.ancestorsOpen(c, panel))) out.push("search: hits not opened");
    h.input(search, "no-such-resource-anywhere");
    if (visible().length !== 0 || h.$$(".grp", panel).some((g) => !g.hidden)) out.push("search: miss still shows something");
    if (getComputedStyle(panel.querySelector(".no-results")).display === "none") out.push("search: no 'no results' message");
    h.escape(search);
    if (search.value !== "" || visible().length !== cards.length) out.push("Escape did not clear the search");
    if (h.chips(slug).length < 4) out.push(`${h.chips(slug).length} counts filter Changes`);
    for (const mode of ["module", "type"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      for (const chip of h.chips(slug)) {
        const action = chip.getAttribute("data-filter");
        chip.click();
        const n = Number(chip.querySelector("b").textContent);
        if (chip.getAttribute("aria-pressed") !== "true") out.push(`${mode}/${action}: count not pressed`);
        if (h.chips(slug).filter((c) => c.getAttribute("aria-pressed") === "true").length !== 1) out.push(`${mode}/${action}: another count pressed`);
        if (visible().length !== n || visible().some((c) => c.getAttribute("data-action") !== action)) out.push(`${mode}/${action}: ${visible().length} shown, count says ${n}`);
        if (!h.emptyGroupsHidden(panel)) out.push(`${mode}/${action}: group visibility`);
        chip.click();
      }
      if (visible().length !== cards.length || h.chips(slug).some((c) => c.getAttribute("aria-pressed") !== "false")) out.push(`${mode}: counts did not reset`);
    }
    // Search and a count combine: both have to pass.
    const action = h.chips(slug)[0].getAttribute("data-filter");
    const word = cards.find((c) => c.getAttribute("data-action") === action).querySelector(".addr").textContent.split(".")[0].toLowerCase();
    h.input(search, word);
    h.chip(slug, action).click();
    const both = cards.filter((c) => c.getAttribute("data-action") === action && (c.getAttribute("data-search") ?? "").includes(word));
    if (visible().length !== both.length || both.length === 0) out.push(`search and ${action}: ${visible().length} shown, ${both.length} pass both`);
    h.escape(search);
    if (visible().length !== cards.filter((c) => c.getAttribute("data-action") === action).length) out.push(`Escape took ${action} off too`);
    h.chip(slug, action).click();
    return out;
  }, BIG);

  await open();
  await check("risk banner: Show only these, and its address links", async (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const panel = h.panel(slug);
    const only = section.querySelector(".js-only-risky");
    const n = Number(/\d+/.exec(only.textContent)[0]);
    h.input(panel.querySelector(".search"), "zzz");
    only.click();
    const shown = h.$$(".res", panel).filter((c) => !c.hidden);
    if (shown.length !== n || shown.some((c) => !["delete", "replace"].includes(c.getAttribute("data-action")))) out.push(`${shown.length} shown for ${n}`);
    if (section.getAttribute("data-filter") !== "delete replace") out.push(`filter ${section.getAttribute("data-filter")}`);
    if (panel.querySelector(".search").value !== "") out.push("search not cleared");
    if (!h.emptyGroupsHidden(panel)) out.push("group visibility");
    // The counts show the filter it set.
    const pressed = h.chips(slug).filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.getAttribute("data-filter"));
    if (pressed.join(" ") !== "replace delete") out.push(`counts pressed: ${pressed.join(" ")}`);
    for (const link of h.$$(".risk-link", section)) {
      const card = document.getElementById(decodeURIComponent(link.getAttribute("href").split("/").pop()));
      link.click();
      await h.waitFor(() => card.open && h.ancestorsOpen(card, panel), `${card.id} to open`);
      if (location.hash !== link.getAttribute("href")) out.push(`hash ${location.hash}`);
    }
    return out;
  }, BIG);

  /* ---------- the counts under the title: Changes filters ---------- */

  await open(`#${BIG}/outputs`);
  await check("counts: buttons that act, named and pressed with the filter; zeros stay text", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const stats = section.querySelector(".stats");
    const tabs = section.querySelector(".tabs");
    for (const chip of h.chips(slug)) {
      const n = chip.querySelector("b").textContent;
      const verb = chip.querySelector("b").nextElementSibling.textContent;
      if (chip.type !== "button" || chip.getAttribute("aria-label") !== `${n} ${verb}: show only these`) out.push(`${chip.getAttribute("data-filter")}: "${chip.getAttribute("aria-label")}"`);
      if (chip.getAttribute("aria-pressed") !== "false") out.push(`${chip.getAttribute("data-filter")} pressed on arrival`);
    }
    // Every count of a listed action is a control; a zero is not one.
    for (const stat of h.$$(".stat", stats)) {
      const zero = stat.querySelector("b").textContent === "0";
      if (zero && (stat.tagName === "BUTTON" || stat.tabIndex >= 0 || stat.hasAttribute("data-filter"))) out.push(`${stat.className}: a zero acts`);
      if (!zero && !stat.classList.contains("stat-read") && stat.tagName !== "BUTTON") out.push(`${stat.className}: not a button`);
    }
    if (!h.$$(".stat.is-zero", document).length) out.push("no zero count on the page to check");
    // Before the tabs in the tab order.
    if (!(stats.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING)) out.push("the counts come after the tabs");
    return out;
  }, BIG);
  await check("counts: from another tab, one opens Changes filtered to it", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const panel = h.panel(slug);
    if (!h.shown(section.querySelector('[data-panel="outputs"]')) || h.shown(panel)) out.push("Outputs not the open tab");
    const chip = h.chip(slug, "delete");
    chip.click();
    const shown = h.$$(".res", panel).filter((c) => !c.hidden);
    if (!h.shown(panel) || section.querySelector('[role="tab"][aria-selected="true"]').getAttribute("data-tab") !== "changes") out.push("Changes not opened");
    if (location.hash !== `#${encodeURIComponent(slug)}/changes`) out.push(`hash ${location.hash}`);
    if (section.getAttribute("data-filter") !== "delete" || chip.getAttribute("aria-pressed") !== "true") out.push(`filter ${section.getAttribute("data-filter")}`);
    if (shown.length !== Number(chip.querySelector("b").textContent) || shown.some((c) => c.getAttribute("data-action") !== "delete")) out.push(`${shown.length} shown`);
    // From another tab again, a count already on stays on.
    section.querySelector('[role="tab"][data-tab="outputs"]').click();
    chip.click();
    if (!h.shown(panel) || section.getAttribute("data-filter") !== "delete" || chip.getAttribute("aria-pressed") !== "true") out.push(`second visit: ${section.getAttribute("data-filter")}`);
    // On Changes it toggles, as a pill did.
    h.chip(slug, "replace").click();
    if (section.getAttribute("data-filter") !== "delete replace") out.push(`with replace: ${section.getAttribute("data-filter")}`);
    chip.click();
    h.chip(slug, "replace").click();
    if (section.getAttribute("data-filter") !== "all" || h.chips(slug).some((c) => c.getAttribute("aria-pressed") !== "false")) out.push(`toggled off: ${section.getAttribute("data-filter")}`);
    return out;
  }, BIG);
  // With real input: a mouse click, then the keyboard.
  await clickOn((h, slug) => h.chip(slug, "create"), BIG);
  await check("counts: a real click presses one", (h, slug) => (h.chip(slug, "create").getAttribute("aria-pressed") === "true" ? [] : ["not pressed"]), BIG);
  await evaluate((h, slug) => {
    h.chip(slug, "create").focus();
    return [];
  }, BIG);
  await key("Enter", "Enter", 13, "\r");
  await check("counts: Enter on a focused one lets it go, focus stays on it", (h, slug) => {
    const chip = h.chip(slug, "create");
    const out = chip.getAttribute("aria-pressed") === "false" ? [] : ["still pressed"];
    if (document.activeElement !== chip) out.push("focus moved");
    return out;
  }, BIG);

  await open(`#${SMALL}/changes`);
  await check("counts: to read opens the Data reads tab", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const read = section.querySelector(".stats .stat-read");
    if (!read || read.tagName !== "BUTTON") return ["to read is not a button"];
    if (read.getAttribute("aria-pressed") !== "false") out.push("to read pressed while Changes is open");
    // A filter left on Changes must not read as the view once another tab opens.
    const kept = h.chips(slug).find((c) => Number(c.querySelector("b").textContent) > 0);
    kept.click();
    if (kept.getAttribute("aria-pressed") !== "true") out.push("action count not pressed on Changes");
    const n = read.querySelector("b").textContent;
    if (read.getAttribute("aria-label") !== `${n} to read: open the Data reads tab`) out.push(`named "${read.getAttribute("aria-label")}"`);
    const tab = section.querySelector('[role="tab"][data-tab="data-reads"]');
    if (tab.querySelector(".n").textContent !== n) out.push(`tab counts ${tab.querySelector(".n").textContent}, the count ${n}`);
    read.click();
    if (tab.getAttribute("aria-selected") !== "true" || !h.shown(section.querySelector('[data-panel="data-reads"]'))) out.push("Data reads not opened");
    if (location.hash !== `#${encodeURIComponent(slug)}/data-reads`) out.push(`hash ${location.hash}`);
    if (read.getAttribute("aria-pressed") !== "true") out.push("to read not pressed on its tab");
    if (h.chips(slug).some((c) => c.getAttribute("aria-pressed") !== "false")) out.push("an action count stays pressed off Changes");
    if (section.getAttribute("data-filter") !== kept.getAttribute("data-filter")) out.push(`filter ${section.getAttribute("data-filter")}`);
    // Back on Changes the kept filter shows again, and to read lets go.
    section.querySelector('[role="tab"][data-tab="changes"]').click();
    if (kept.getAttribute("aria-pressed") !== "true" || read.getAttribute("aria-pressed") !== "false") out.push("pressed states not restored on Changes");
    kept.click();
    return out;
  }, SMALL);

  await open();
  await check("outline: a click opens and shows its group, from any view", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const links = h.$$(".outline .ol-types .ol-link").filter((l) => !document.getElementById(l.getAttribute("data-target")).closest(".grp-mod").open);
    if (links.length < 2) return ["need two type groups inside closed modules"];
    const follow = (link, what) => {
      const id = link.getAttribute("data-target");
      const group = document.getElementById(id);
      link.click();
      if (!group.open || !h.ancestorsOpen(group, panel) || !h.shown(group)) out.push(`${what}: ${id} not shown open`);
      if (location.hash !== `#${encodeURIComponent(slug)}/changes/${encodeURIComponent(id)}`) out.push(`${what}: hash ${location.hash}`);
      return group;
    };
    follow(links[0], "module view");
    panel.querySelector('[data-group="type"]').click();
    follow(links[1], "type view");
    if (panel.querySelector(".tree-alt")) out.push("type view: not regrouped by module");
    const chip = h.chips(slug).find((p) => !h.$$(".res", document.getElementById(links[0].getAttribute("data-target"))).some((c) => c.getAttribute("data-action") === p.getAttribute("data-filter")));
    if (!chip) return [...out, "no count that hides the first group"];
    chip.click();
    follow(links[0], "filtered view");
    if (h.section(slug).getAttribute("data-filter") !== "all") out.push("filtered view: filter kept while it hides the target");
    // Clearing the filter lets go of the count that set it.
    if (chip.getAttribute("aria-pressed") !== "false") out.push("filtered view: the count stays pressed once the filter is cleared");
    return out;
  }, BIG);

  await open();
  await check("outline filter and toggles agree with what is shown", (h, slug) => {
    const out = [];
    const filter = document.querySelector(".ol-filter");
    const outline = h.$$(".outline").find((o) => o.getAttribute("data-ws") === slug);
    const mods = h.$$(".ol-mod", outline);
    const state = (mod) => mod.querySelector(".ol-toggle").getAttribute("aria-expanded") === "true";
    const agree = (when) => {
      for (const mod of h.$$(".outline .ol-mod")) {
        if (state(mod) === mod.querySelector(".ol-types").hidden) out.push(`${when}: toggle and list disagree`);
      }
    };
    const toggle = (mod) => mod.querySelector(".ol-toggle").click();
    const closed = mods.find((m) => !state(m));
    const opened = mods.find((m) => state(m));
    if (!closed || !opened) return ["need one collapsed and one expanded module"];
    // A type name that only the collapsed module has.
    const names = (mod) => h.$$(".ol-types .ol-name", mod).map((n) => n.textContent);
    const query = names(closed).find((n) => mods.every((m) => m === closed || !names(m).some((o) => o.includes(n))));
    if (!query) return ["no type unique to a collapsed module"];
    // Expanded module stays open: collapse it while filtering, then clear.
    h.input(filter, query);
    agree("filtered");
    if (!h.shown(closed) || !state(closed)) out.push("a matching type did not open its module");
    if (h.shown(opened)) out.push("a module without matches still shows");
    toggle(closed);
    agree("collapsed while filtered");
    if (state(closed)) out.push("collapsing while filtered had no effect");
    toggle(closed);
    if (!state(closed)) out.push("expanding while filtered had no effect");
    h.input(filter, "");
    agree("cleared");
    if (state(closed) || !state(opened)) out.push("clearing the filter did not restore the expanded state");
    toggle(opened);
    h.input(filter, names(opened)[0]);
    if (!state(opened)) out.push("a match did not open a module the reader collapsed");
    toggle(opened);
    h.escape(filter);
    agree("Escape");
    if (filter.value !== "" || state(opened)) out.push("Escape: filter or the reader's collapse not restored");
    return out;
  }, BIG);

  await open();
  await check("repeated changes: fold toggle, List, action counts and Clear", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const panel = h.panel(slug);
    const fold = panel.querySelector(".js-fold");
    const rows = h.$$(".rep-row", panel);
    if (!fold || rows.length === 0) return ["no Repeated changes card or fold toggle"];
    const cards = h.$$(".res", panel);
    const visible = () => cards.filter((c) => !c.hidden);
    const display = (el) => getComputedStyle(el).display;
    const folded = () => h.$$(".dl-rep", panel).every((r) => display(r) === "none") && h.$$(".rep-note", panel).every((n) => display(n) !== "none");
    const unfolded = () => h.$$(".dl-rep", panel).every((r) => display(r) !== "none") && h.$$(".rep-note", panel).every((n) => display(n) === "none");

    // Folded on arrival, and the toggle switches every card at once.
    if (fold.getAttribute("aria-pressed") !== "true" || !folded()) out.push("not folded on arrival");
    if (h.$$(".dl-rep", panel).length === 0) out.push("no folded rows in the fixture");
    fold.click();
    if (fold.getAttribute("aria-pressed") !== "false" || !unfolded()) out.push("toggle off did not show the rows");
    fold.click();
    if (fold.getAttribute("aria-pressed") !== "true" || !folded()) out.push("toggle on did not fold the rows");

    const active = panel.querySelector(".rep-active");
    const search = panel.querySelector(".search");
    // The first row and one folded under "+N more", in module and flat view.
    const picks = [0, rows.length - 1];
    for (const mode of ["module", "flat"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      for (const i of picks) {
        const row = rows[i];
        const list = row.querySelector(".js-rep-list");
        const rep = list.getAttribute("data-rep-list");
        const n = Number(row.querySelector(".rep-n b").textContent);
        const has = (c) => (" " + (c.getAttribute("data-rep") ?? "") + " ").includes(` ${rep} `);
        h.input(search, "zzz");
        list.click();
        const where = `${mode}/row ${i}`;
        if (section.getAttribute("data-filter") !== `rep:${rep}`) out.push(`${where}: filter ${section.getAttribute("data-filter")}`);
        if (search.value !== "") out.push(`${where}: search not cleared`);
        if (visible().length !== n || visible().some((c) => !has(c))) out.push(`${where}: ${visible().length} shown, row says ${n}`);
        if (!h.emptyGroupsHidden(panel)) out.push(`${where}: group visibility`);
        if (list.getAttribute("aria-pressed") !== "true" || h.$$(".js-rep-list", panel).filter((b) => b.getAttribute("aria-pressed") === "true").length !== 1) out.push(`${where}: List not the one pressed`);
        // The label spaces the parts out; the line draws them apart with CSS.
        const bare = (el) => el.textContent.replace(/\s+/g, "");
        const label = active.querySelector(".rep-active-what");
        if (active.hidden || bare(label) !== bare(row.querySelector(".rep-line .dl-body"))) out.push(`${where}: active label "${label.textContent}"`);

        // An action's count narrows the listed resources and keeps the list.
        const action = visible()[0].getAttribute("data-action");
        const chip = h.chip(slug, action);
        chip.click();
        const both = cards.filter((c) => has(c) && c.getAttribute("data-action") === action).length;
        if (visible().length !== both || active.hidden) out.push(`${where}: count ${action} shows ${visible().length}, want ${both}`);
        // List again takes the change out and keeps the count.
        list.click();
        if (section.getAttribute("data-filter") !== action || !active.hidden || list.getAttribute("aria-pressed") !== "false") out.push(`${where}: second List click left ${section.getAttribute("data-filter")}`);
        // List replaces the filter, as Show only these does: the count lets go.
        list.click();
        if (section.getAttribute("data-filter") !== `rep:${rep}` || chip.getAttribute("aria-pressed") !== "false") out.push(`${where}: List over a count left ${section.getAttribute("data-filter")}`);
        // Clear, from the toolbar, drops the list alone: the count stays pressed.
        chip.click();
        panel.querySelector(".js-rep-clear").click();
        if (section.getAttribute("data-filter") !== action || !active.hidden || chip.getAttribute("aria-pressed") !== "true") out.push(`${where}: Clear left ${section.getAttribute("data-filter")}, count pressed ${chip.getAttribute("aria-pressed")}`);
        chip.click();
        // And with no count pressed, Clear leaves everything shown.
        list.click();
        panel.querySelector(".js-rep-clear").click();
        if (section.getAttribute("data-filter") !== "all" || !active.hidden || visible().length !== cards.length) out.push(`${where}: Clear left ${section.getAttribute("data-filter")}, ${visible().length} shown`);
      }
    }
    panel.querySelector('[data-group="module"]').click();
    if (!folded()) out.push("regrouping lost the fold");
    return out;
  }, BIG);

  await check("repeated changes: a search pauses folding and leaves the toggle", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const fold = panel.querySelector(".js-fold");
    const search = panel.querySelector(".search");
    const cards = h.$$(".res", panel);
    const display = (el) => getComputedStyle(el).display;
    // A closed card with a folded row, whose address finds few enough cards to open.
    const address = (c) => c.querySelector(".addr").textContent.toLowerCase();
    const hits = (q) => cards.filter((c) => (c.getAttribute("data-search") || "").includes(q)).length;
    const card = cards.find((c) => c.querySelector(".dl-rep") && !c.open && hits(address(c)) <= 12);
    if (!card) return ["no closed card with a folded row to search for"];
    const rows = h.$$(".dl-rep", card);
    const note = card.querySelector(".rep-note");
    if (rows.some((r) => display(r) !== "none") || display(note) === "none") out.push("not folded before the search");
    h.input(search, address(card));
    if (!card.open || !h.ancestorsOpen(card, panel)) out.push("the search did not open the card");
    if (!rows.every((r) => r.checkVisibility())) out.push("folded rows stay hidden while searching");
    if (display(note) !== "none") out.push("fold note shown while searching");
    if (fold.getAttribute("aria-pressed") !== "true" || !panel.classList.contains("fold-rep")) out.push("the search changed the toggle");
    h.escape(search);
    if (search.value !== "") out.push("Escape did not clear the search");
    if (rows.some((r) => display(r) !== "none") || display(note) === "none") out.push("folding did not resume after the search");
    if (fold.getAttribute("aria-pressed") !== "true") out.push("clearing the search changed the toggle");
    card.open = false;
    return out;
  }, BIG);

  // Paper: the print stylesheet alone, then with the client's beforeprint.
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  await check("print shows every repeated row, pattern and whole value", (h, slug) => {
    const out = [];
    const panel = h.panel(slug);
    const seen = (el) => el.checkVisibility();
    const missing = (what, list) => {
      const n = list.filter((el) => !seen(el)).length;
      if (list.length === 0 || n > 0) out.push(`${what}: ${n} of ${list.length} not printed`);
    };
    const reps = h.$$(".dl-rep", panel);
    const patterns = h.$$(".rep-row", panel);
    const notes = () => h.$$(".rep-note", panel).filter(seen).length;
    missing("repeated rows, stylesheet only", reps);
    if (notes() > 0) out.push(`${notes()} fold notes printed`);
    const closed = h.$$("details:not([open])");
    window.dispatchEvent(new Event("beforeprint"));
    if (h.$$("details:not([open])").length > 0) out.push("beforeprint left folds closed");
    missing("repeated rows", reps);
    missing("repeated changes in the card", patterns);
    if (h.$$(".rep-full > .dl", panel).some((el) => !seen(el))) out.push("a whole value is not printed");
    if (notes() > 0) out.push(`${notes()} fold notes printed`);
    window.dispatchEvent(new Event("afterprint"));
    const now = h.$$("details:not([open])");
    if (now.length !== closed.length || now.some((d, i) => d !== closed[i])) out.push("afterprint did not close the folds it opened");
    return out;
  }, BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "" });

  for (const hash of ["", "#prod/outputs"]) {
    await open(hash);
    await key("Tab", "Tab", 9);
    const focused = await evaluate((h) => {
      const link = document.activeElement;
      if (!link || !link.classList.contains("skip-link")) return [`first Tab focused ${link?.outerHTML.slice(0, 60)}`];
      const box = link.getBoundingClientRect();
      return box.width > 20 && box.height > 10 && box.top >= 0 && box.left >= 0 ? [] : ["skip link not visible when focused"];
    });
    await key("Enter", "Enter", 13, "\r");
    await check(`skip link moves focus to the report and keeps the view (${hash || "no hash"})`, (h, { hash, focused }) => {
      const out = [...focused];
      if (document.activeElement?.id !== "main") out.push(`focus on ${document.activeElement?.tagName}`);
      if (location.hash !== hash) out.push(`hash became ${location.hash}`);
      const slug = hash ? "prod" : "platform-large";
      if (!h.shown(h.section(slug))) out.push(`${slug} no longer shown`);
      if (hash && h.section(slug).querySelector('[role="tab"][aria-selected="true"]').getAttribute("data-tab") !== "outputs") out.push("tab reset");
      return out;
    }, { hash, focused });
  }

  await open();
  const deep = await evaluate((h, slug) => {
    const cards = h.$$(".res", h.panel(slug)).filter((c) => !c.closest(".grp-mod").open);
    return [cards[0].id, cards[cards.length - 1].id, h.$$(".res", h.panel("prod")).pop().id];
  }, BIG);
  const deepLinks = [
    ["new form", `#${BIG}/changes/${encodeURIComponent(deep[0])}`, deep[0], BIG],
    ["legacy form", `#${encodeURIComponent(deep[1])}`, deep[1], BIG],
    ["another workspace", `#${SMALL}/changes/${encodeURIComponent(deep[2])}`, deep[2], SMALL],
  ];
  const opened = (h, { id, slug }) =>
    h
      .waitFor(() => document.getElementById(id).open && h.ancestorsOpen(document.getElementById(id)), `${id} to open`)
      .then(() => {
        const card = document.getElementById(id);
        const box = card.getBoundingClientRect();
        const out = [];
        if (!h.shown(card) || !h.shown(h.section(slug))) out.push("card not shown");
        if (box.top < 0 || box.top > innerHeight) out.push(`card at ${Math.round(box.top)}px, off screen`);
        return out;
      });
  for (const [what, hash, id, slug] of deepLinks) {
    await open(hash);
    await check(`deep link opens ancestors (${what})`, opened, { id, slug });
  }
  await open();
  await evaluate((h, hash) => {
    location.hash = hash;
    return [];
  }, `#${BIG}/changes/${encodeURIComponent(deep[1])}`);
  await check("deep link opens ancestors (hash change in place)", opened, { id: deep[1], slug: BIG });

  /* ---------- review state ---------- */

  await open();
  await check("review: no controls without the script; storage starts empty", (h, slug) => {
    const out = [];
    const root = document.documentElement;
    if (!root.classList.contains("rv-on")) out.push("rv-on not set");
    const sample = [h.panel(slug).querySelector(".rvl"), h.$$(".rv-box").find((b) => !b.hidden), h.section(slug).querySelector(".rv-head")];
    const legend = document.querySelector(".keys");
    if ([...sample, legend].some((el) => !el || !h.visible(el))) out.push("a review control is not shown with the script");
    root.classList.remove("rv-on");
    if (sample.some((el) => h.visible(el))) out.push("a review control shows without rv-on");
    // The shortcut legend also serves the Outputs and Drift tabs, and goes
    // only with all three.
    if (!h.visible(legend)) out.push("the legend went with rv-on while an Outputs table is wired");
    const ko = root.classList.contains("ko-on");
    root.classList.remove("ko-on");
    if (!root.classList.contains("kd-on")) out.push("kd-on not set, with drift rows on the page");
    if (!h.visible(legend)) out.push("the legend went with rv-on and ko-on while drift rows are wired");
    root.classList.remove("kd-on");
    if (h.visible(legend)) out.push("the legend shows with none of rv-on, ko-on and kd-on");
    root.classList.add("kd-on");
    if (ko) root.classList.add("ko-on");
    root.classList.add("rv-on");
    if (Object.keys(localStorage).some((k) => k.startsWith("tf-diff-viz:review:"))) out.push("storage not empty on arrival");
    return out;
  }, BIG);

  // The label, which holds only the box and names it "Reviewed" in a
  // tooltip, and the box itself, clicked with the mouse: neither folds the card.
  await clickOn((h, slug) => {
    const card = h.$$(".res", h.panel(slug)).find((c) => h.shown(c) && h.ancestorsOpen(c, h.panel(slug)));
    card.setAttribute("data-probe", "1");
    window.probeOpen = card.open;
    const label = card.querySelector(".rvl");
    if (label.textContent !== "" || label.title !== "Reviewed") throw new Error("the label holds text or lost its tooltip");
    return label;
  }, BIG);
  await check("review: the label marks a card without folding it; every count agrees", (h, slug) => {
    const out = [];
    const card = document.querySelector("[data-probe]");
    if (card.open !== window.probeOpen) out.push("clicking the label folded the card");
    if (!card.classList.contains("is-rv")) out.push("card not marked");
    if (!card.querySelector(".rvl input").checked) out.push("box not checked");
    if (h.reviewed(h.panel(slug)).length !== 1) out.push(`${h.reviewed(h.panel(slug)).length} cards marked`);
    out.push(...h.reviewCounts(slug));
    return out;
  }, BIG);
  await clickOn(() => document.querySelector("[data-probe] .rvl input"));
  await check("review: the box itself clears it, still without folding", (h, slug) => {
    const out = [];
    const card = document.querySelector("[data-probe]");
    if (card.open !== window.probeOpen) out.push("clicking the box folded the card");
    if (card.classList.contains("is-rv")) out.push("card still marked");
    if (h.stored(slug).length !== 0) out.push("storage still holds a mark");
    if (Object.keys(localStorage).some((k) => k.startsWith("tf-diff-viz:review:"))) out.push("an empty set left a key behind");
    return out;
  }, BIG);

  // Mark module reviewed, clicked with the mouse in the group's summary.
  await clickOn((h, slug) => {
    // One without a destroy or replace, which would ask first.
    const mod = h.$$(".grp-mod", h.panel(slug)).find((g) => h.$$(".res", g).length > 1 && !h.risky(g));
    mod.open = true;
    mod.setAttribute("data-probe-mod", "1");
    return mod.querySelector(":scope > summary .rv-mod");
  }, BIG);
  await check("review: Mark module reviewed marks the module, keeps it open, and says so", (h, slug) => {
    const out = [];
    const mod = document.querySelector("[data-probe-mod]");
    const btn = mod.querySelector(":scope > summary .rv-mod");
    if (!mod.open) out.push("the button folded the module");
    if (h.$$(".res", mod).some((c) => !c.classList.contains("is-rv"))) out.push("a card of the module is not marked");
    if (h.reviewed(h.panel(slug)).some((c) => !mod.contains(c))) out.push("a card outside the module was marked");
    if (btn.getAttribute("aria-pressed") !== "true" || btn.querySelector(".rv-bl").textContent !== "Reviewed") out.push("button not pressed");
    const box = h.$$(".rv-box").find((b) => b.getAttribute("data-ws") === slug);
    if (!/^1 of \d+ modules fully reviewed$/.test(box.querySelector(".rv-mods").textContent)) out.push(`modules line: ${box.querySelector(".rv-mods").textContent}`);
    const link = h.$$(".ol-link").find((l) => l.getAttribute("data-target") === mod.id);
    if (!link.classList.contains("rv-all")) out.push("outline node not marked done");
    out.push(...h.reviewCounts(slug));
    return out;
  }, BIG);

  // Survives a reload, and stays with its workspace.
  await open();
  await check("review: marks survive a reload and stay in their workspace", (h, { big, small }) => {
    const out = [];
    const mod = h.$$(".grp-mod", h.panel(big)).find((g) => h.$$(".res", g).every((c) => c.classList.contains("is-rv")));
    if (!mod) out.push("the marked module is not marked after a reload");
    if (h.reviewed(h.panel(small)).length !== 0) out.push("marks leaked into another workspace");
    if (h.section(big).getAttribute("data-rv-key") === h.section(small).getAttribute("data-rv-key")) out.push("two workspaces share a key");
    out.push(...h.reviewCounts(big));
    return out;
  }, { big: BIG, small: SMALL });

  await check("review: Hide reviewed hides marked cards and full groups, and says when nothing is left", async (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const mod = h.$$(".grp-mod", p).find((g) => h.$$(".res", g).every((c) => c.classList.contains("is-rv")));
    const btn = p.querySelector(".js-hide-rv");
    btn.click();
    if (btn.getAttribute("aria-pressed") !== "true") out.push("toggle not pressed");
    if (h.visible(mod)) out.push("fully reviewed module still shown");
    const unrev = h.$$(".res", p).find((c) => !c.classList.contains("is-rv"));
    if (!h.visible(unrev.closest(".grp-mod").querySelector("summary"))) out.push("module with unreviewed cards hidden");
    // Filter to a few cards and mark what is left: each goes, then a note says why.
    const search = p.querySelector(".search");
    h.input(search, unrev.querySelector(".addr").textContent.toLowerCase());
    const hits = h.$$(".res", p).filter((c) => !c.hidden && !c.classList.contains("is-rv"));
    for (const c of hits) {
      c.querySelector(".rvl input").click();
      if (h.visible(c)) out.push(`${c.id} still shown once marked`);
    }
    const empty = p.querySelector(".rv-empty");
    if (empty.hidden || !h.visible(empty)) out.push("no 'every match is reviewed' note");
    if (h.visible(p.querySelector(".no-results"))) out.push("no-results shown although cards match");
    if (!empty.contains(document.activeElement)) out.push("focus not left on the note's button");
    empty.querySelector(".js-show-rv").click();
    if (btn.getAttribute("aria-pressed") !== "false" || !empty.hidden) out.push("Show reviewed did not turn hiding off");
    if (document.activeElement !== btn) out.push("focus not back on the toggle");
    h.escape(search);
    // A deep link to a hidden card shows it.
    btn.click();
    const target = h.$$(".res", mod)[0];
    location.hash = "#" + encodeURIComponent(slug) + "/changes/" + encodeURIComponent(target.id);
    await h.waitFor(() => h.visible(target), "a hidden reviewed card to show for its link");
    if (btn.getAttribute("aria-pressed") !== "false") out.push("deep link left hiding on");
    return out;
  }, BIG);

  await check("review: Group by keeps counts, and Mark module still reaches its cards", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    p.querySelector('[data-group="type"]').click();
    out.push(...h.reviewCounts(slug).map((f) => `type view: ${f}`));
    const counters = h.$$(".tree-alt .grp > summary .rv-n", p);
    if (counters.length === 0 || counters.length !== h.$$(".tree-alt .grp", p).length) out.push("type groups lack counts");
    p.querySelector('[data-group="action"]').click();
    out.push(...h.reviewCounts(slug).map((f) => `action view: ${f}`));
    p.querySelector('[data-group="module"]').click();
    out.push(...h.reviewCounts(slug).map((f) => `module view: ${f}`));
    return out;
  }, BIG);

  await check("review: Mark plan asks first while a destroy is unreviewed, Clear all asks too", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const box = h.$$(".rv-box").find((b) => b.getAttribute("data-ws") === slug);
    const plan = box.querySelector(".js-rv-plan");
    const before = h.reviewed(p).length;
    const asked = [];
    window.confirm = (text) => { asked.push(text); return false; };
    plan.click();
    if (!/^\d+ destroy\/replace not reviewed yet\. Mark everything reviewed\?$/.test(asked[0] ?? "")) out.push(`asked: ${asked[0]}`);
    if (h.reviewed(p).length !== before) out.push("marked although refused");
    window.confirm = (text) => { asked.push(text); return true; };
    plan.click();
    const all = h.$$(".res", p).length;
    if (h.reviewed(p).length !== all) out.push(`${h.reviewed(p).length} of ${all} marked`);
    if (plan.getAttribute("aria-pressed") !== "true") out.push("plan button not pressed");
    out.push(...h.reviewCounts(slug));
    const reset = box.querySelector(".js-rv-reset");
    reset.click();
    if (!/^Clear all \d+ review marks/.test(asked[asked.length - 1])) out.push(`reset asked: ${asked[asked.length - 1]}`);
    if (h.reviewed(p).length !== 0 || !reset.disabled) out.push("reset did not clear");
    delete window.confirm;
    return out;
  }, BIG);

  await check("review: a repeated change's Mark reviewed takes only its only-repeated cards", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const btn = p.querySelector(".rv-pat");
    if (!btn) return ["no repeated change with a Mark button in the generated plan"];
    const i = btn.getAttribute("data-rep-mark");
    const want = h.$$(".res", p).filter((c) => (c.getAttribute("data-rep") || "").split(" ").includes(i) && c.querySelector(".chip-rep"));
    btn.click();
    const got = h.reviewed(p);
    if (got.length !== want.length || want.some((c) => !got.includes(c))) out.push(`${got.length} marked, want ${want.length}`);
    if (btn.getAttribute("aria-pressed") !== "true") out.push("not pressed");
    out.push(...h.reviewCounts(slug));
    btn.click();
    if (h.reviewed(p).length !== 0) out.push("second press did not clear");
    // While another repeated change is listed its cards are hidden; the row
    // is not, so its mark still names the action and takes them all.
    const other = h.$$(".js-rep-list", p).find((b) => b.getAttribute("data-rep-list") !== i);
    if (!other) return out.concat("no second repeated change to list");
    other.click();
    const listed = "rep:" + other.getAttribute("data-rep-list");
    if (h.section(slug).getAttribute("data-filter") !== listed) out.push("the other change is not listed");
    const label = btn.querySelector(".rv-bl").textContent;
    if (/shown/.test(label)) out.push("reads '" + label + "' while another change is listed");
    btn.click();
    const under = h.reviewed(p);
    if (under.length !== want.length || want.some((c) => !under.includes(c))) out.push(under.length + " marked under another listing, want " + want.length);
    if (btn.getAttribute("aria-pressed") !== "true") out.push("not pressed under another listing");
    out.push(...h.reviewCounts(slug));
    btn.click();
    if (h.reviewed(p).length !== 0) out.push("did not clear under another listing");
    other.click();
    return out;
  }, BIG);

  // Keyboard, with real key events.
  await open();
  await evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); return []; });
  await press("j");
  await press("j");
  await press("k");
  const afterJjk = await evaluate((h, slug) => {
    const first = h.$$(".res", h.panel(slug)).find((c) => !c.hidden);
    return [document.activeElement === first.querySelector("summary") ? "" : `focus on ${document.activeElement?.outerHTML.slice(0, 80)}`];
  }, BIG);
  await press("v");
  await press("o");
  await check("review: j, k, v and o", (h, { slug, afterJjk }) => {
    const out = afterJjk.filter(Boolean);
    const first = h.$$(".res", h.panel(slug)).find((c) => !c.hidden);
    if (!first.classList.contains("is-rv")) out.push("v did not mark the current card");
    if (!first.classList.contains("kb-cur")) out.push("current card not drawn");
    if (first.open !== true) out.push("o did not open the card");
    out.push(...h.reviewCounts(slug));
    return out;
  }, { slug: BIG, afterJjk });
  await press("n");
  await press("]");
  await check("review: n goes to the next unreviewed card, ] to the next module", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const focus = document.activeElement;
    const mod = focus?.parentElement;
    if (!mod || !mod.classList.contains("grp-mod")) out.push(`] focused ${focus?.outerHTML.slice(0, 80)}`);
    const mods = h.$$(".grp-mod", p);
    if (mods.indexOf(mod) < 1) out.push("] did not move past the first module");
    return out;
  }, BIG);
  // The module may hold a destroy, which asks first.
  await evaluate(() => { window.confirm = () => true; return []; });
  await press("V", 8);
  await check("review: Shift+V marks the focused module", (h, slug) => {
    delete window.confirm;
    const mod = document.activeElement?.parentElement;
    if (!mod?.classList.contains("grp-mod")) return ["focus left the module"];
    const out = h.$$(".res", mod).every((c) => c.classList.contains("is-rv")) ? [] : ["module not fully marked"];
    if (mod.querySelector(":scope > summary .rv-mod").getAttribute("aria-pressed") !== "true") out.push("module button not pressed");
    return [...out, ...h.reviewCounts(slug)];
  }, BIG);
  await press("/");
  await press("j");
  await check("review: / focuses the filter, and keys type there", (h, slug) => {
    const search = h.panel(slug).querySelector(".search");
    const out = [];
    if (document.activeElement !== search) out.push("filter not focused");
    if (search.value !== "j") out.push(`filter reads "${search.value}"`);
    h.input(search, "");
    search.blur();
    return out;
  }, BIG);
  const keysBox = await evaluate(() => {
    const box = document.querySelector(".js-keys");
    box.scrollIntoView();
    box.click();
    return [box.checked ? "still on" : ""];
  });
  await press("v");
  await check("review: shortcuts turn off, and stay off", (h, { slug, keysBox }) => {
    const out = keysBox.filter(Boolean);
    if (localStorage.getItem("tf-diff-viz-keys") !== "off") out.push("not remembered");
    if (!document.documentElement.classList.contains("kb-off")) out.push("kb-off not set");
    out.push(...h.reviewCounts(slug));
    document.querySelector(".js-keys").click();
    if (localStorage.getItem("tf-diff-viz-keys") !== null) out.push("turning on left the key");
    return out;
  }, { slug: BIG, keysBox });

  // Storage disabled, as in a browser that blocks site data: reading
  // window.localStorage throws. Keys, marks, Hide reviewed and the counts
  // still work for the life of the page, and nothing reaches the console.
  const { identifier: noStorage } = await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("The operation is insecure.", "SecurityError"); } });`,
  });
  await open();
  await evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); return []; });
  await press("j");
  await press("v");
  await press("o");
  await check("storage disabled: j, v and o work, and every count agrees", (h, slug) => {
    const out = [];
    let blocked = false;
    try {
      void window.localStorage;
    } catch {
      blocked = true;
    }
    if (!blocked) out.push("storage was not disabled");
    const first = h.$$(".res", h.panel(slug)).find((c) => !c.hidden);
    if (!first.classList.contains("is-rv")) out.push("v did not mark the current card");
    if (!first.classList.contains("kb-cur")) out.push("current card not drawn");
    if (first.open !== true) out.push("o did not open the card");
    if (!h.$$(".rv-mem").some((note) => h.visible(note))) out.push("no note says the marks last only until the page is closed");
    out.push(...h.reviewCounts(slug));
    return out;
  }, BIG);
  await check("storage disabled: Hide reviewed, Mark plan reviewed, the shortcuts switch and the theme", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const hide = p.querySelector(".js-hide-rv");
    hide.click();
    const marked = h.reviewed(p);
    if (marked.length !== 1 || marked.some((c) => h.visible(c))) out.push(`${marked.length} marked, a reviewed card still shows`);
    hide.click();
    if (marked.some((c) => !h.visible(c))) out.push("Hide reviewed off did not bring them back");
    window.confirm = () => true;
    h.section(slug).querySelector(".js-rv-plan").click();
    delete window.confirm;
    if (h.reviewed(p).length !== h.$$(".res", p).length) out.push("Mark plan reviewed did not mark every card");
    out.push(...h.reviewCounts(slug));
    const keys = document.querySelector(".js-keys");
    keys.click();
    if (!document.documentElement.classList.contains("kb-off")) out.push("shortcuts did not turn off");
    keys.click();
    if (document.documentElement.classList.contains("kb-off")) out.push("shortcuts did not turn back on");
    const theme = document.documentElement.getAttribute("data-theme");
    document.getElementById("theme-toggle").click();
    if (document.documentElement.getAttribute("data-theme") === theme) out.push("the theme did not switch");
    document.getElementById("theme-toggle").click();
    return out;
  }, BIG);
  await cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: noStorage });
  // A page with storage again, for what follows.
  await open();

  // Chrome's find in page reaches the text of a closed card and opens it, and
  // a text-fragment link takes the same path: the bodies of closed cards must
  // stay in the document (not in a <template>) for either to work. The value's
  // lines run together in textContent, so the match stops at a digit only.
  await check("find in page: the card holding the text starts closed", (h, slug) => {
    const holders = h.$$(".res", h.panel(slug)).filter((c) => /chart values for release 12(?!\d)/.test(c.textContent));
    if (holders.length !== 1) return [`${holders.length} cards hold the text`];
    return holders[0].open ? ["the card is open on arrival"] : [];
  }, BIG);
  await open("#:~:text=chart%20values%20for%20release%2012");
  await new Promise((r) => setTimeout(r, 1000));
  await check("find in page: a text-fragment link opens the closed card holding the text", (h, slug) => {
    const holders = h.$$(".res", h.panel(slug)).filter((c) => c.open && /chart values for release 12(?!\d)/.test(c.textContent));
    return holders.length === 1 ? [] : [`${holders.length} open cards hold the text`];
  }, BIG);
  await open();

  // What other reports on the origin may have left: junk is ignored, stale keys go.
  await evaluate((h, slug) => {
    const key = h.section(slug).getAttribute("data-rv-key");
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), ids: ["<img src=x onerror=alert(1)>", "__proto__", 5, null, "constructor"] }));
    localStorage.setItem("tf-diff-viz:review:x/y:abc1234:old", '{"t":1,"ids":["a"]}');
    localStorage.setItem("tf-diff-viz:review:x/y:abc1234:fresh", JSON.stringify({ t: Date.now(), ids: ["a"] }));
    localStorage.setItem(h.section("prod").getAttribute("data-rv-key"), "not json {");
    localStorage.setItem("unrelated", "keep");
    return [];
  }, BIG);
  await open();
  await check("review: hostile or stale storage is ignored, and stale keys are pruned", (h, slug) => {
    const out = [];
    if (h.reviewed(document).length !== 0) out.push("junk ids marked something");
    h.$$(".res", h.panel(slug))[0].querySelector(".rvl input").click();
    if (localStorage.getItem("tf-diff-viz:review:x/y:abc1234:old") !== null) out.push("stale key kept");
    if (localStorage.getItem("tf-diff-viz:review:x/y:abc1234:fresh") === null) out.push("fresh key of another report pruned");
    if (localStorage.getItem("unrelated") !== "keep") out.push("a key outside the prefix was touched");
    out.push(...h.reviewCounts(slug));
    h.$$(".res", h.panel(slug))[0].querySelector(".rvl input").click();
    return out;
  }, BIG);

  // A filter narrows a group's or the plan's mark to the cards it shows.
  await open();
  await check("review: with a filter on, Mark module and Mark plan take only what it shows, and ask first", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const destructive = (c) => ["delete", "replace"].includes(c.getAttribute("data-action"));
    const asked = [];
    let answer = false;
    window.confirm = (text) => { asked.push(text); return answer; };
    const chip = h.chip(slug, "delete");
    chip.click();
    const mod = h.partlyShown(p);
    if (!mod) return ["the destroy count leaves no module partly shown"];
    const cards = h.$$(".res", mod);
    const shown = cards.filter((c) => !c.hidden);
    const btn = mod.querySelector(":scope > summary .rv-mod");
    const bl = btn.querySelector(".rv-bl");
    if (bl.textContent !== `Mark ${shown.length} shown reviewed`) out.push(`module button reads "${bl.textContent}"`);
    btn.click();
    if (asked[0] !== `${shown.filter(destructive).length} destroy/replace not reviewed yet in this module. Mark them reviewed?`) out.push(`asked: ${asked[0]}`);
    if (h.reviewed(p).length !== 0) out.push("marked although refused");
    answer = true;
    btn.click();
    let got = h.reviewed(p);
    if (got.length !== shown.length || shown.some((c) => !got.includes(c))) out.push(`${got.length} marked, want the ${shown.length} shown`);
    if (btn.getAttribute("aria-pressed") === "true") out.push("module pressed while some of its cards are not reviewed");
    if (bl.textContent !== "All shown reviewed") out.push(`then reads "${bl.textContent}"`);
    out.push(...h.reviewCounts(slug));
    // Mark plan, the same rule.
    const plan = h.section(slug).querySelector(".rv-head .js-rv-plan");
    const rest = h.$$(".res", p).filter((c) => !c.hidden && !c.classList.contains("is-rv"));
    if (plan.querySelector(".rv-bl").textContent !== `Mark ${rest.length} shown reviewed`) out.push(`plan button reads "${plan.querySelector(".rv-bl").textContent}"`);
    asked.length = 0;
    plan.click();
    if (!(asked[0] ?? "").startsWith(`${rest.filter(destructive).length} destroy/replace not reviewed yet. `)) out.push(`plan asked: ${asked[0]}`);
    got = h.reviewed(p);
    if (got.length !== shown.length + rest.length) out.push(`plan: ${got.length} marked, want ${shown.length + rest.length}`);
    if (got.some((c) => c.hidden)) out.push("plan marked a card the filter hides");
    out.push(...h.reviewCounts(slug).map((f) => `after plan: ${f}`));
    // Clearing a fully reviewed module clears all of it, filter or not.
    chip.click();
    btn.click();
    if (btn.getAttribute("aria-pressed") !== "true") out.push("module not full once marked without a filter");
    chip.click();
    btn.click();
    if (cards.some((c) => c.classList.contains("is-rv"))) out.push("clearing left marks on cards the filter hides");
    out.push(...h.reviewCounts(slug).map((f) => `after clearing: ${f}`));
    chip.click();
    h.section(slug).querySelector(".js-rv-reset").click();
    delete window.confirm;
    return out;
  }, BIG);

  // Shift+V under the same filter, with real keys: refused, then accepted.
  await evaluate((h, slug) => {
    const p = h.panel(slug);
    window.asked = [];
    window.confirm = (text) => { window.asked.push(text); return false; };
    h.chip(slug, "delete").click();
    const mod = h.partlyShown(p);
    mod.setAttribute("data-probe-v", "1");
    mod.querySelector(":scope > summary").focus();
    return [];
  }, BIG);
  await press("V", 8);
  await check("review: Shift+V with a filter on asks first, and a refusal changes nothing", (h, slug) => {
    const out = [];
    if (window.asked.length !== 1 || !/^\d+ destroy\/replace not reviewed yet in this module\./.test(window.asked[0])) out.push(`asked: ${window.asked.join(" | ")}`);
    if (h.reviewed(h.panel(slug)).length !== 0) out.push("marked although refused");
    out.push(...h.reviewCounts(slug));
    window.confirm = () => true;
    return out;
  }, BIG);
  await press("V", 8);
  await check("review: Shift+V with a filter on marks only the cards shown", (h, slug) => {
    const out = [];
    const p = h.panel(slug);
    const mod = document.querySelector("[data-probe-v]");
    const shown = h.$$(".res", mod).filter((c) => !c.hidden);
    const got = h.reviewed(p);
    if (got.length !== shown.length || shown.some((c) => !got.includes(c))) out.push(`${got.length} marked, want the ${shown.length} shown`);
    out.push(...h.reviewCounts(slug));
    h.chip(slug, "delete").click();
    h.section(slug).querySelector(".js-rv-reset").click();
    delete window.confirm;
    return out;
  }, BIG);

  // Hide reviewed on: the control that marked a group must not take the focus
  // into hiding with it.
  await open();
  await evaluate((h, slug) => {
    window.confirm = () => true;
    h.panel(slug).querySelector(".js-hide-rv").click();
    return [];
  }, BIG);
  await clickOn((h, slug) => {
    const mod = h.$$(".grp-mod", h.panel(slug)).find((g) => h.visible(g) && h.ancestorsOpen(g, h.panel(slug)));
    mod.setAttribute("data-probe-hide", "1");
    return mod.querySelector(":scope > summary .rv-mod");
  }, BIG);
  await check("review: Hide reviewed on, Mark module leaves the focus on something shown", (h, slug) => {
    const out = h.focusShown();
    if (h.visible(document.querySelector("[data-probe-hide]"))) out.push("the marked module still shows");
    return [...out, ...h.reviewCounts(slug)];
  }, BIG);
  await clickOn((h, slug) => h.panel(slug).querySelector(".rv-pat"), BIG);
  await check("review: Hide reviewed on, a repeated change's Mark reviewed leaves the focus on something shown", (h, slug) => {
    return [...h.focusShown(), ...h.reviewCounts(slug)];
  }, BIG);
  await evaluate((h, slug) => {
    h.section(slug).querySelector(".rv-head .js-rv-plan").focus();
    return [];
  }, BIG);
  await key("Enter", "Enter", 13, "\r");
  await check("review: Hide reviewed on, Mark plan by Enter leaves the focus on something shown", (h, slug) => {
    const out = h.focusShown();
    if (h.reviewed(h.panel(slug)).length !== h.$$(".res", h.panel(slug)).length) out.push("Enter did not mark the plan");
    out.push(...h.reviewCounts(slug));
    h.panel(slug).querySelector(".js-hide-rv").click();
    h.section(slug).querySelector(".js-rv-reset").click();
    delete window.confirm;
    return out;
  }, BIG);

  // The same commit planned again: the marks of the two cards that changed
  // lapse, every other mark stays.
  await open();
  const before = await evaluate((h, slug) => {
    window.confirm = () => true;
    h.section(slug).querySelector(".rv-head .js-rv-plan").click();
    return h.$$(".res", h.panel(slug)).map((c) => [c.id, c.getAttribute("data-rv")]);
  }, BIG);
  await open("", "rerun.html");
  await check("review: on a re-run of the commit, the cards that changed come back unreviewed", (h, { slug, before, changed }) => {
    const out = [];
    const p = h.panel(slug);
    const old = new Map(before);
    const cards = h.$$(".res", p);
    const named = changed.map((a) => cards.find((c) => c.querySelector(".rvl input").getAttribute("aria-label") === `Reviewed: ${a}`));
    if (named.some((c) => !c)) return ["a changed resource has no card"];
    const lapsed = cards.filter((c) => old.get(c.id) !== c.getAttribute("data-rv"));
    if (lapsed.length !== 2 || named.some((c) => !lapsed.includes(c))) out.push(`${lapsed.length} fingerprints changed, want the 2 changed resources`);
    if (named[0].getAttribute("data-action") !== "delete") out.push("the re-run did not turn the update into a destroy");
    if (named.some((c) => c.classList.contains("is-rv"))) out.push("a changed card is still marked");
    const kept = cards.filter((c) => !named.includes(c));
    if (kept.some((c) => !c.classList.contains("is-rv"))) out.push("an unchanged card lost its mark");
    const asked = [];
    window.confirm = (text) => { asked.push(text); return false; };
    h.section(slug).querySelector(".rv-head .js-rv-plan").click();
    if (asked[0] !== "1 destroy/replace not reviewed yet. Mark everything reviewed?") out.push(`Mark plan asked: ${asked[0]}`);
    // The next write leaves the lapsed marks out of storage.
    kept[0].querySelector(".rvl input").click();
    kept[0].querySelector(".rvl input").click();
    out.push(...h.reviewCounts(slug));
    h.section(slug).querySelector(".js-rv-reset").click();
    delete window.confirm;
    return out;
  }, { slug: BIG, before, changed: RERUN_CHANGED });
  await evaluate(() => { localStorage.clear(); return []; });

  // A write that fails: the last stored copy goes, so a reload cannot bring
  // back a mark the reader took off.
  await open();
  await evaluate((h, slug) => {
    for (const c of h.$$(".res", h.panel(slug)).slice(0, 5)) c.querySelector(".rvl input").click();
    localStorage.setItem("unrelated", "keep");
    return [];
  }, BIG);
  await check("review: a failed write drops the stored copy, keeps the marks for the page and says so", (h, slug) => {
    const out = [];
    const cards = h.$$(".res", h.panel(slug)).slice(0, 6);
    if (h.stored(slug).length !== 5) out.push(`${h.stored(slug).length} stored before the failure`);
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); };
    try {
      cards[0].querySelector(".rvl input").click();
      cards[5].querySelector(".rvl input").click();
    } finally {
      Storage.prototype.setItem = real;
    }
    if (cards[0].classList.contains("is-rv") || !cards[5].classList.contains("is-rv")) out.push("the page lost the change");
    if (localStorage.getItem(h.section(slug).getAttribute("data-rv-key")) !== null) out.push("the last stored copy is still there");
    if (localStorage.getItem("unrelated") !== "keep") out.push("a key outside the prefix was touched");
    const note = h.$$(".rv-box").find((b) => b.getAttribute("data-ws") === slug).querySelector(".rv-mem");
    if (!note || !h.visible(note)) out.push("no note that the marks last only as long as the page");
    return out;
  }, BIG);
  await open();
  await check("review: after a failed write, a reload brings back no mark", (h, slug) => {
    const out = [];
    if (h.reviewed(document).length !== 0) out.push(`${h.reviewed(document).length} marks came back`);
    if (localStorage.getItem("unrelated") !== "keep") out.push("a key outside the prefix was touched");
    out.push(...h.reviewCounts(slug));
    return out;
  }, BIG);
  // Storage full of other reports' marks: the older half goes, and the write is tried once more.
  await evaluate(() => {
    for (let i = 0; i < 6; i++) localStorage.setItem(`tf-diff-viz:review:x/y:abc1234:w${i}`, JSON.stringify({ t: Date.now() - (6 - i) * 1000, ids: ["a"] }));
    return [];
  });
  await open();
  await check("review: storage full, the older half of other reports' marks makes room", (h, slug) => {
    const out = [];
    const real = Storage.prototype.setItem;
    let fails = 1;
    Storage.prototype.setItem = function (k, v) {
      if (fails-- > 0) throw new DOMException("full", "QuotaExceededError");
      return real.call(this, k, v);
    };
    try {
      h.$$(".res", h.panel(slug))[0].querySelector(".rvl input").click();
    } finally {
      Storage.prototype.setItem = real;
    }
    const left = [0, 1, 2, 3, 4, 5].filter((i) => localStorage.getItem(`tf-diff-viz:review:x/y:abc1234:w${i}`) !== null);
    if (left.join() !== "3,4,5") out.push(`other reports' keys left: ${left.join()}`);
    if (localStorage.getItem("unrelated") !== "keep") out.push("a key outside the prefix was touched");
    if (document.querySelector(".rv-mem")) out.push("says the marks are not kept although the retry stored them");
    out.push(...h.reviewCounts(slug));
    return out;
  }, BIG);
  await open();
  await check("review: and the retried write survives a reload", (h, slug) => {
    const out = h.reviewed(h.panel(slug)).length === 1 ? [] : [`${h.reviewed(h.panel(slug)).length} marked after the reload`];
    out.push(...h.reviewCounts(slug));
    localStorage.clear();
    return out;
  }, BIG);

  /* ---------- inside a card ---------- */

  const LONG = "long-values";
  const POLICY = `${LONG}--aws_iam_role_policy.app`;
  const COPIES = JSON.parse(readFileSync(join(ROOT, ".preview", "copy.json"), "utf8"));
  // Which folds are open, page-wide, as one string.
  const openState = () => evaluate((h) => h.$$("details").map((d) => (d.open ? "1" : "0")).join(""));
  // Updates arrive closed; open the two cards the checks below work in, and
  // wait for their bars.
  const BASTION = `${LONG}--aws_instance.bastion`;
  const openCards = () =>
    evaluate(async (h, ids) => {
      for (const id of ids) document.getElementById(id).open = true;
      await h.waitFor(() => ids.every((id) => document.getElementById(id).querySelector(".ct")), "card bars");
      return [];
    }, [POLICY, BASTION]);

  await open(`#${LONG}/changes`);
  await openCards();
  await check("card: an open card has its bar once, a closed one gets it on opening", async (h, { slug, id }) => {
    const out = [];
    for (const card of h.$$(".res")) {
      const bars = card.querySelectorAll(".ct").length;
      if (bars !== (card.open ? 1 : 0)) out.push(`${card.id}: open ${card.open}, ${bars} bars`);
    }
    const card = document.getElementById(id);
    const labels = [...card.querySelectorAll(".ct button")].map((b) => b.textContent).join();
    if (labels !== "Unified,Split,Wrap long lines,Copy address,Link") out.push(`bar: ${labels}`);
    if (card.querySelector(".ct").parentElement !== card.querySelector(".res-body")) out.push("bar is not at the top of the body");
    card.open = false;
    await new Promise((r) => setTimeout(r, 50));
    card.open = true;
    await h.waitFor(() => card.open, "card to open");
    await new Promise((r) => setTimeout(r, 50));
    if (card.querySelectorAll(".ct").length !== 1) out.push(`${card.querySelectorAll(".ct").length} bars after reopening`);
    const closed = h.$$(".res", h.panel("platform-large")).find((c) => !c.open && c.querySelector(".ldv"));
    closed.open = true;
    await h.waitFor(() => closed.querySelector(".ct"), "a bar on a card opened later");
    closed.open = false;
    return out;
  }, { slug: LONG, id: POLICY });

  const foldsAtSplit = await openState();
  const at = await evaluate((h, id) => {
    const button = document.getElementById(id).querySelector('.ct [data-ld="split"]');
    button.scrollIntoView({ block: "center" });
    return button.getBoundingClientRect().top;
  }, POLICY);
  await clickOn((h, id) => document.getElementById(id).querySelector('.ct [data-ld="split"]'), POLICY);
  await check("card: Split lays out every card, opens or closes nothing and keeps the button in place", (h, { id, before, at }) => {
    const out = [];
    if (!document.documentElement.classList.contains("ld-split")) out.push("no ld-split on the root");
    for (const b of h.$$(".ct [data-ld]")) {
      const want = String(b.getAttribute("data-ld") === "split");
      if (b.getAttribute("aria-pressed") !== want) out.push(`${b.closest(".res").id} ${b.textContent} pressed ${b.getAttribute("aria-pressed")}`);
    }
    if (h.$$("details").map((d) => (d.open ? "1" : "0")).join("") !== before) out.push("folds opened or closed");
    const button = document.getElementById(id).querySelector('.ct [data-ld="split"]');
    if (Math.abs(button.getBoundingClientRect().top - at) > 1) out.push(`button moved from ${at} to ${button.getBoundingClientRect().top}`);
    // A removed line and the line added in its place sit side by side.
    const removed = document.getElementById(id).querySelector(".lh .ld");
    const added = removed.parentElement.querySelector(".la");
    const [a, b] = [removed.getBoundingClientRect(), added.getBoundingClientRect()];
    if (Math.abs(a.top - b.top) > 1 || b.left < a.right - 1) out.push(`removed at ${a.left},${a.top}; added at ${b.left},${b.top}`);
    if (localStorage.getItem("tf-diff-viz:diff-layout") !== "split") out.push("the choice was not kept");
    return out;
  }, { id: POLICY, before: foldsAtSplit, at });

  await open(`#${LONG}/changes`);
  await openCards();
  await check("card: Split survives a reload, and Unified puts the lines back in one column", async (h, id) => {
    const out = [];
    if (!document.documentElement.classList.contains("ld-split")) out.push("not split after the reload");
    const unified = document.getElementById(id).querySelector('.ct [data-ld="unified"]');
    if (unified.getAttribute("aria-pressed") !== "false") out.push("Unified pressed after the reload");
    unified.click();
    if (document.documentElement.classList.contains("ld-split")) out.push("still split");
    if (unified.getAttribute("aria-pressed") !== "true") out.push("Unified not pressed");
    const removed = document.getElementById(id).querySelector(".lh .ld");
    const added = removed.parentElement.querySelector(".la");
    if (added.getBoundingClientRect().top < removed.getBoundingClientRect().bottom - 1) out.push("lines still side by side");
    if (localStorage.getItem("tf-diff-viz:diff-layout") !== "unified") out.push("Unified was not kept");
    return out;
  }, POLICY);

  await clickOn((h, id) => document.getElementById(id).querySelector(".ct .js-ld-wrap"), POLICY);
  await check("card: Wrap wraps every value's lines, and says so on every card", (h, id) => {
    const out = [];
    if (!document.documentElement.classList.contains("ld-wrap")) out.push("no ld-wrap on the root");
    for (const b of h.$$(".ct .js-ld-wrap")) if (b.getAttribute("aria-pressed") !== "true") out.push(`${b.closest(".res").id} not pressed`);
    const line = document.getElementById(id).querySelector(".ldv .lc");
    if (getComputedStyle(line).whiteSpace !== "pre-wrap") out.push(`white-space ${getComputedStyle(line).whiteSpace}`);
    if (localStorage.getItem("tf-diff-viz:diff-wrap") !== "on") out.push("the choice was not kept");
    return out;
  }, POLICY);
  await open(`#${LONG}/changes`);
  await openCards();
  await check("card: Wrap survives a reload and turns off again", (h, id) => {
    const out = [];
    const wrap = document.getElementById(id).querySelector(".ct .js-ld-wrap");
    if (!document.documentElement.classList.contains("ld-wrap") || wrap.getAttribute("aria-pressed") !== "true") out.push("not wrapping after the reload");
    wrap.click();
    const line = document.getElementById(id).querySelector(".ldv .lc");
    if (getComputedStyle(line).whiteSpace !== "pre") out.push(`white-space ${getComputedStyle(line).whiteSpace}`);
    if (wrap.getAttribute("aria-pressed") !== "false") out.push("still pressed");
    return out;
  }, POLICY);

  // A narrow screen stays Unified whatever was chosen, and offers no Split.
  await evaluate(() => {
    localStorage.setItem("tf-diff-viz:diff-layout", "split");
    return [];
  });
  await viewport(390);
  await open(`#${LONG}/changes`);
  await openCards();
  await check("card: at 390px the layout choice is hidden and the lines stay in one column", (h, id) => {
    const out = [];
    const card = document.getElementById(id);
    if (h.visible(card.querySelector(".ct-lay"))) out.push("Unified/Split shown");
    const removed = card.querySelector(".lh .ld");
    const added = removed.parentElement.querySelector(".la");
    if (added.getBoundingClientRect().top < removed.getBoundingClientRect().bottom - 1) out.push("lines side by side");
    if (!h.visible(card.querySelector(".js-copy-addr"))) out.push("Copy address hidden");
    localStorage.clear();
    return out;
  }, POLICY);
  await viewport(1440);

  // Folded unchanged lines: one run, then all of a value's runs at once.
  const folded = await evaluate((h, slug) => h.$$(".res", h.panel(slug)).find((c) => c.querySelector(".js-lv-all")).id, BIG);
  await open(`#${BIG}/changes/${encodeURIComponent(folded)}`);
  await evaluate((h, id) => h.waitFor(() => document.getElementById(id).open, "the card to open").then(() => []), folded);
  const foldsBefore = await openState();
  await clickOn((h, id) => document.getElementById(id).querySelector(".lf > details > summary"), folded);
  await check("card: a folded run opens in place and shows its lines", async (h, { id, before }) => {
    const out = [];
    const value = document.getElementById(id).querySelector(".js-lv-all").closest(".dl-lv");
    const folds = h.$$(".lf > details", value);
    if (!folds[0].open) out.push("the run did not open");
    // The toggle event that numbers the lines and updates Expand all is
    // queued, not synchronous.
    await new Promise((r) => setTimeout(r, 50));
    const first = folds[0].querySelector("li");
    if (!first || !h.visible(first)) out.push("its lines are not shown");
    else if (first.getAttribute("data-o") !== folds[0].parentNode.getAttribute("data-o")) out.push(`numbered from ${first.getAttribute("data-o")}`);
    if (folds[0].querySelector(".lfp")) out.push("the run's text is still there");
    const all = value.querySelector(".js-lv-all").getAttribute("aria-pressed");
    if (all !== String(folds.every((d) => d.open))) out.push(`Expand all pressed ${all}`);
    const now = h.$$("details").map((d) => (d.open ? "1" : "0")).join("");
    const changed = [...now].filter((c, i) => c !== before[i]).length;
    if (changed !== 1) out.push(`${changed} folds changed`);
    return out;
  }, { id: folded, before: foldsBefore });
  // Close the run again, so Expand all starts from nothing open.
  await evaluate(async (h, id) => {
    for (const d of h.$$(".lf > details", document.getElementById(id))) d.open = false;
    const button = document.getElementById(id).querySelector(".js-lv-all");
    await h.waitFor(() => button.getAttribute("aria-pressed") === "false", "Expand all to show nothing open");
    return [];
  }, folded);
  // A value with several folded runs: a runbook with three changes.
  const RUNBOOK = "long-values--aws_ssm_document.runbook";
  await open(`#long-values/changes/${encodeURIComponent(RUNBOOK)}`);
  await evaluate((h, id) => h.waitFor(() => document.getElementById(id).querySelector(".ct"), "the card bar").then(() => []), RUNBOOK);
  await clickOn((h, id) => document.getElementById(id).querySelector(".js-lv-all"), RUNBOOK);
  await check("card: Expand all opens every run of the value, numbers their lines, and again closes them", async (h, id) => {
    const out = [];
    const button = document.getElementById(id).querySelector(".js-lv-all");
    const folds = h.$$(".lf > details", button.closest(".dl-lv"));
    if (folds.length < 3) out.push(`only ${folds.length} runs`);
    if (folds.some((d) => !d.open)) out.push(`${folds.filter((d) => !d.open).length} of ${folds.length} still closed`);
    if (button.getAttribute("aria-pressed") !== "true") out.push("not pressed");
    await new Promise((r) => setTimeout(r, 50));
    for (const fold of folds) {
      const rows = h.$$("li", fold);
      const start = Number(fold.parentNode.getAttribute("data-o"));
      const want = rows.map((_, i) => String(start + i)).join(" ");
      if (rows.length < 2 || rows.map((r) => r.getAttribute("data-o")).join(" ") !== want) out.push(`run at ${start} numbered wrong`);
      if (rows.some((r) => !h.visible(r))) out.push(`run at ${start} hides a line`);
    }
    button.click();
    if (folds.some((d) => d.open)) out.push(`${folds.filter((d) => d.open).length} still open`);
    if (button.getAttribute("aria-pressed") !== "false") out.push("still pressed");
    return out;
  }, RUNBOOK);

  // Copy: the clipboard is stubbed, so the check reads what the page gave it.
  const stubClipboard = () =>
    evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: (text) => (window.copied.push(text), Promise.resolve()) },
      });
      return [];
    });
  const copyKey = (h, button) => {
    const card = button.closest(".res");
    const path = button.querySelector(".sr").textContent.replace(/^ of /, "");
    return `${card.closest(".ws").getAttribute("data-ws")} ${card.querySelector(".addr").textContent} ${path}`;
  };
  await open(`#${LONG}/changes`);
  await openCards();
  await stubClipboard();
  await clickOn((h, id) => document.getElementById(id).querySelector(".js-copy-addr"), POLICY);
  await check("card: Copy address copies the address, and says so", (h, id) => {
    const button = document.getElementById(id).querySelector(".js-copy-addr");
    const out = [];
    if (window.copied.join() !== "aws_iam_role_policy.app") out.push(`copied ${JSON.stringify(window.copied)}`);
    if (button.textContent !== "Copied") out.push(`button says ${button.textContent}`);
    return out;
  }, POLICY);
  for (const [what, id] of [
    ["Copy after of a JSON policy", POLICY],
    ["Copy after of a script", BASTION],
  ]) {
    await stubClipboard();
    const key = await evaluate(`(h, id) => (${copyKey})(h, document.getElementById(id).querySelector(".js-lv-copy"))`, id);
    await clickOn((h, id) => document.getElementById(id).querySelector(".js-lv-copy"), id);
    await check(`card: ${what} gives the plan's string back exactly`, (h, { want, id }) => {
      const out = [];
      if (window.copied.length !== 1 || window.copied[0] !== want) out.push(`copied ${JSON.stringify(window.copied).slice(0, 120)}, want ${JSON.stringify(want).slice(0, 120)}`);
      const label = document.getElementById(id).querySelector(".js-lv-copy .btl");
      if (label.textContent !== "Copied") out.push(`label says ${label.textContent}`);
      return out;
    }, { want: COPIES[key], id });
  }
  // Every Copy button on the page, clicked in turn, against the plan.
  await open();
  await stubClipboard();
  await check("card: every Copy button in the report gives back its value exactly", async (h, copies) => {
    const out = [];
    const keyOf = (button) => {
      // An output's Raw JSON buttons are described by its heading and have no text of their own.
      const path = button.querySelector(".sr")?.textContent.replace(/^ of /, "") ?? "";
      const detail = button.closest(".od");
      if (detail) {
        const ws = detail.closest(".ws").getAttribute("data-ws");
        const name = detail.querySelector(".od-name").lastChild.textContent;
        return `${ws} output ${name} ${button.closest(".od-vr") ? "raw" : path}`;
      }
      const card = button.closest(".res");
      // A drift row's body holds the values from before and after the drift.
      const drift = card.classList.contains("dr-row") ? " drift" : "";
      return `${card.closest(".ws").getAttribute("data-ws")}${drift} ${card.querySelector(".addr").textContent} ${path}`;
    };
    // JSON compared as values, keys in any order.
    const canon = (v) =>
      Array.isArray(v) ? `[${v.map(canon).join(",")}]`
      : v !== null && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}`
      : JSON.stringify(v);
    const buttons = h.$$(".js-lv-copy");
    let outputs = 0;
    let drifts = 0;
    for (const button of buttons) {
      window.copied = [];
      button.click();
      if (button.closest(".dr-row")) drifts++;
      await Promise.resolve();
      const key = keyOf(button);
      if (!(key in copies)) out.push(`no plan value for ${key}`);
      else if (key.endsWith(" raw") && button.closest(".od-vr")) {
        outputs++;
        let same = false;
        try { same = canon(JSON.parse(window.copied[0])) === canon(JSON.parse(copies[key])); } catch { /* not JSON */ }
        if (!same) out.push(`${key}: copied ${JSON.stringify(window.copied[0]).slice(0, 80)}`);
      } else {
        if (button.closest(".od")) outputs++;
        if (window.copied[0] !== copies[key]) out.push(`${key}: copied ${JSON.stringify(window.copied[0]).slice(0, 80)}`);
      }
    }
    if (buttons.length - outputs - drifts < 60) out.push(`only ${buttons.length - outputs - drifts} Copy buttons on cards`);
    if (outputs < 40) out.push(`only ${outputs} Copy buttons on outputs`);
    if (drifts < 1) out.push("no Copy button in a drift row");
    return out;
  }, COPIES);

  // Without the script: no bar, no dead buttons, and the line diff and its
  // folds still work as plain HTML.
  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  await open(`#${LONG}/changes`);
  await check("card: without the script the diff shows, folds open and no button is dead", (h, { id, folded }) => {
    const out = [];
    if (h.$$(".ct").length > 0) out.push("a card bar was drawn");
    const dead = h.$$(".dv-js").filter((el) => getComputedStyle(el).display !== "none");
    if (dead.length > 0) out.push(`${dead.length} script-only controls shown`);
    // The counts under a title are text: the script makes the buttons.
    if (h.$$(".stats button, .stats [tabindex], .stats [aria-pressed]").length > 0) out.push("a count is a control without the script");
    if (h.$$(".stats .stat[data-filter]").length === 0) out.push("no count marked as a filter");
    const card = document.getElementById(id);
    card.open = true;
    const lines = card.querySelectorAll(".ldv li");
    if (lines.length === 0 || !h.visible(lines[0])) out.push("the line diff is not shown");
    const fold = document.getElementById(folded).querySelector(".lf > details");
    for (let el = fold; el; el = el.parentElement) if (el.tagName === "DETAILS") el.open = true;
    const text = fold.querySelector(".lfp");
    if (!text || !h.visible(text) || text.textContent.split("\n").length < 2) out.push("a folded run does not open");
    return out;
  }, { id: POLICY, folded });
  await cdp("Emulation.setScriptExecutionDisabled", { value: false });

  // Paper: every line, wrapped, and none of the controls.
  await open(`#${BIG}/changes/${encodeURIComponent(folded)}`);
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  await check("card: print opens every run, wraps every line and drops the controls", (h, id) => {
    const out = [];
    const card = document.getElementById(id);
    window.dispatchEvent(new Event("beforeprint"));
    const runs = h.$$(".lf > details", card);
    if (runs.some((d) => !d.open)) out.push("a folded run stayed closed");
    for (const sel of [".ct", ".lv-acts", ".lv-raw"]) if (h.$$(sel).some((el) => h.visible(el))) out.push(`${sel} printed`);
    const line = card.querySelector(".ldv .lc");
    if (getComputedStyle(line).whiteSpace !== "pre-wrap") out.push(`white-space ${getComputedStyle(line).whiteSpace}`);
    for (const text of h.$$(".lfp", card)) if (getComputedStyle(text).whiteSpace !== "pre-wrap") out.push(`a run's text white-space ${getComputedStyle(text).whiteSpace}`);
    window.dispatchEvent(new Event("afterprint"));
    if (runs.some((d) => d.open)) out.push("afterprint left runs open");
    return out;
  }, folded);
  await cdp("Emulation.setEmulatedMedia", { media: "" });

  // Nested blocks: a block is a fold of its own, opened and closed alone.
  const nested = await evaluate((h, slug) => {
    const card = h.$$(".res", h.panel(slug)).find((c) => c.querySelector(".nb[open] > summary"));
    return card ? card.id : null;
  }, BIG);
  await open(`#${BIG}/changes/${encodeURIComponent(nested)}`);
  await evaluate((h, id) => h.waitFor(() => document.getElementById(id).querySelector(".ct"), "the card bar").then(() => []), nested);
  const foldsAtBlock = await openState();
  await clickOn((h, id) => document.getElementById(id).querySelector(".nb[open] > summary"), nested);
  await check("card: a nested block folds alone, and says how many rows it holds", (h, { id, before }) => {
    const out = [];
    const card = document.getElementById(id);
    const block = card.querySelector(".nb > summary").parentElement;
    if (block.open) out.push("the block did not close");
    if (!card.open) out.push("the card closed too");
    if (!/\d+ (?:changed|attributes?)/.test(block.querySelector("summary").textContent)) out.push(`summary says ${block.querySelector("summary").textContent}`);
    const now = h.$$("details").map((d) => (d.open ? "1" : "0")).join("");
    const changed = [...now].filter((c, i) => c !== before[i]).length;
    if (changed !== 1) out.push(`${changed} folds changed`);
    block.open = true;
    if (!h.visible(block.querySelector(".dl"))) out.push("an open block hides its rows");
    return out;
  }, { id: nested, before: foldsAtBlock });

  // Regrouping moves the cards themselves: what is inside them comes along.
  await open(`#${LONG}/changes`);
  await openCards();
  await clickOn((h, id) => document.getElementById(id).querySelector('.ct [data-ld="split"]'), POLICY);
  await check("card: regrouping keeps an open card's bar, diff and layout", async (h, { slug, id }) => {
    const out = [];
    const panel = h.panel(slug);
    const card = document.getElementById(id);
    const lines = card.querySelectorAll(".ldv li").length;
    for (const mode of ["type", "flat", "module"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      if (document.getElementById(id) !== card) out.push(`${mode}: the card was rebuilt, not moved`);
      if (!card.open) out.push(`${mode}: the card closed`);
      if (card.querySelectorAll(".ct").length !== 1) out.push(`${mode}: ${card.querySelectorAll(".ct").length} bars`);
      if (card.querySelectorAll(".ldv li").length !== lines) out.push(`${mode}: diff lines changed`);
      const split = card.querySelector('.ct [data-ld="split"]');
      if (split.getAttribute("aria-pressed") !== "true") out.push(`${mode}: Split not pressed`);
    }
    card.querySelector('.ct [data-ld="unified"]').click();
    if (document.documentElement.classList.contains("ld-split")) out.push("Unified did nothing after regrouping");
    localStorage.clear();
    return out;
  }, { slug: LONG, id: POLICY });

  // Shortcuts with the focus inside a card's new controls.
  await open(`#${LONG}/changes`);
  await openCards();
  await evaluate((h, id) => {
    const button = document.getElementById(id).querySelector('.ct [data-ld="unified"]');
    button.scrollIntoView({ block: "center" });
    button.focus();
    return [];
  }, POLICY);
  await press("j");
  const afterJ = await evaluate((h, { slug, id }) => {
    const cards = h.$$(".res", h.panel(slug)).filter((c) => !c.hidden);
    const next = cards[cards.indexOf(document.getElementById(id)) + 1];
    return document.activeElement === next.querySelector("summary") ? [] : [`j from a card button focused ${document.activeElement?.outerHTML.slice(0, 80)}`];
  }, { slug: LONG, id: POLICY });
  await press("k");
  await press("o");
  await check("card: j, k and o work from inside a card's controls", (h, { id, afterJ }) => {
    const out = [...afterJ];
    const card = document.getElementById(id);
    if (document.activeElement !== card.querySelector("summary")) out.push(`k focused ${document.activeElement?.outerHTML.slice(0, 80)}`);
    if (card.open) out.push("o did not close the card");
    return out;
  }, { id: POLICY, afterJ });

  /* ---------- Outputs tab ---------- */

  const outputId = (name) => `${BIG}--output-${name}`;

  await open(`#${BIG}/outputs`);
  await check("outputs: Changed lists the 40 changed, All adds the 3 left alone, Sensitive only narrows either", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    if (p.hidden) out.push("the Outputs tab is not shown");
    // A changed output's name links to its detail; one left alone has no detail, and no link.
    const names = () => h.$$("tr.or", p).filter((r) => !r.hidden).map((r) => r.querySelector(".or-link, .or-nm").textContent);
    const sens = p.querySelector(".js-osens");
    const count = () => sens.querySelector(".n").textContent;
    const selected = () => {
      const sel = h.$$("tr.or.sel", p);
      const details = h.$$(".od", p).filter((d) => h.visible(d));
      if (sel.length !== 1 || sel[0].hidden) return `${sel.length} rows selected`;
      const note = h.visible(p.querySelector(".od-empty"));
      // A row without a detail: none shows, and a note says why.
      if (!sel[0].hasAttribute("data-od")) return details.length === 0 && note ? "" : `${details.length} details shown, note ${note ? "shown" : "hidden"}`;
      if (details.length !== 1 || details[0].id !== sel[0].getAttribute("data-od") || note) return `${details.length} details shown`;
      return "";
    };
    if (names().length !== 40) out.push(`Changed shows ${names().length} rows`);
    if (h.$$("tr.or[data-noop]", p).some((r) => !r.hidden)) out.push("Changed shows an unchanged output");
    if (selected()) out.push(`on arrival: ${selected()}`);
    p.querySelector('[data-of="all"]').click();
    if (names().length !== 43) out.push(`All shows ${names().length} rows`);
    sens.click();
    if (names().sort().join(",") !== "admin_token,db_password") out.push(`All, Sensitive only: ${names().join(",")}`);
    if (count() !== "2") out.push(`Sensitive only counts ${count()} with All`);
    if (selected()) out.push(`All, Sensitive only: ${selected()}`);
    p.querySelector('[data-of="changed"]').click();
    if (names().join(",") !== "db_password") out.push(`Changed, Sensitive only: ${names().join(",")}`);
    if (count() !== "1") out.push(`Sensitive only counts ${count()} with Changed`);
    if (selected()) out.push(`Changed, Sensitive only: ${selected()}`);
    if (!p.querySelector(".ot-none").hidden) out.push("says nothing matches while a row shows");
    sens.click();
    if (names().length !== 40) out.push("Sensitive only did not turn off");
    const pressed = h.$$("[data-of], .js-osens", p).map((b) => `${b.textContent.trim().split(" ")[0]}=${b.getAttribute("aria-pressed")}`).join(" ");
    if (pressed !== "Changed=true All=false Sensitive=false") out.push(`buttons read ${pressed}`);
    return out;
  }, BIG);

  await open(`#${BIG}/outputs`);
  await check("outputs: Size, Output and Change sort the rows, and the header says which", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const rows = () => h.$$("tr.or", p).filter((r) => !r.hidden);
    const names = () => rows().map((r) => r.querySelector(".or-link, .or-nm").textContent);
    const sorted = () => h.$$("th[aria-sort]", p).map((th) => `${th.getAttribute("data-os-col")}=${th.getAttribute("aria-sort")}`).join(" ");
    const bySize = names();
    if (bySize[0] !== "dns_records") out.push(`by size, ${bySize[0]} is first`);
    if (sorted() !== "size=descending") out.push(`on arrival the header says ${sorted()}`);
    p.querySelector('[data-os="name"]').click();
    const byName = names();
    if (byName.some((n, i) => i > 0 && byName[i - 1].toLowerCase() > n.toLowerCase())) out.push(`by name: ${byName.slice(0, 5).join(",")}…`);
    if (sorted() !== "name=ascending") out.push(`by name the header says ${sorted()}`);
    p.querySelector('[data-os="change"]').click();
    const rank = { delete: 0, replace: 1, update: 2, create: 3, "no-op": 4 };
    const actions = rows().map((r) => rank[/tag-([a-z-]+)/.exec(r.querySelector(".or-act .tag").className)[1]]);
    if (actions.some((a, i) => i > 0 && actions[i - 1] > a)) out.push(`by change: ${actions.join("")}`);
    if (sorted() !== "change=other") out.push(`by change the header says ${sorted()}`);
    p.querySelector('[data-os="size"]').click();
    if (names().join() !== bySize.join()) out.push("back to size, the order differs from arrival");
    // The live region names the order.
    if (!/size/.test(p.querySelector(".ot-live").textContent)) out.push(`read out: ${p.querySelector(".ot-live").textContent}`);
    return out;
  }, BIG);

  await open(`#${BIG}/outputs`);
  await clickOn((h, id) => document.querySelector(`tr.or[data-od="${id}"] .or-link`), outputId("node_groups"));
  await check("outputs: a row's link selects it, its detail shows alone, and the address names it", (h, id) => {
    const out = [];
    const slug = id.split("--output-")[0];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const sel = h.$$("tr.or.sel", p);
    if (sel.length !== 1 || sel[0].getAttribute("data-od") !== id) return ["node_groups is not the one selected row"];
    if (sel[0].querySelector(".or-link").getAttribute("aria-current") !== "true") out.push("the link lacks aria-current");
    const shown = h.$$(".od", p).filter((d) => h.visible(d));
    if (shown.length !== 1 || shown[0].id !== id) out.push(`${shown.length} details shown`);
    if (location.hash !== `#${encodeURIComponent(slug)}/outputs/${encodeURIComponent(id)}`) out.push(`address ${location.hash}`);
    const d = document.getElementById(id);
    const type = d.querySelector(".od-ty").textContent;
    if (type !== "map(string)") out.push(`type reads ${type}`);
    // Structure: each key that differs as its row, or in a fold of its own, open, when it is several; the rest on one line.
    const vs = d.querySelector(".od-vs");
    const keys = [
      ...h.$$(":scope > .dl", vs).map((r) => `${r.querySelector(".dl-g").textContent}${r.querySelector(".dl-p").textContent}`),
      ...h.$$(".os-k", vs).map((k) => `${k.querySelector(".os-g").textContent}${k.querySelector(".nb-name").textContent}${k.open ? "" : " closed"}`),
    ];
    if (keys.slice().sort().join(",") !== "+arm,-batch,~gpu,~system") out.push(`keys ${keys.join(",")}`);
    const same = d.querySelector(".os-un");
    if (!same || same.textContent !== "2 unchanged: ingress, spot") out.push(`unchanged line: ${same?.textContent}`);
    const views = () => [".od-vs", ".od-vr"].map((v) => (h.visible(d.querySelector(v)) ? "1" : "0")).join("");
    if (views() !== "10") out.push(`Structure: views shown ${views()}`);
    p.querySelector('[data-ov="raw"]').click();
    if (views() !== "01") out.push(`Raw JSON: views shown ${views()}`);
    const raw = d.querySelector(".od-vr").textContent;
    if (!raw.includes('"arm": "AL2023_ARM_64_STANDARD"') || !raw.includes('"batch": "AL2_x86_64"')) out.push("Raw JSON lacks the added or removed key");
    // The view goes with the table, whichever output is selected next.
    document.querySelector(`tr.or[data-od="${slug}--output-subnet_ids"]`).click();
    if (h.visible(document.getElementById(`${slug}--output-subnet_ids`).querySelector(".od-vs"))) out.push("the next output opened in Structure");
    p.querySelector('[data-ov="structure"]').click();
    return out;
  }, outputId("node_groups"));

  await open(`#${BIG}/outputs`);
  await press("j");
  await press("j");
  await press("k");
  await check("outputs: j and k step through the shown rows, and focus follows", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    if (p.hidden) return ["j or k left the Outputs tab"];
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    const sel = p.querySelector("tr.or.sel");
    if (sel !== rows[1]) out.push(`selected ${sel?.querySelector(".or-link").textContent}, not the second row`);
    if (document.activeElement !== rows[1].querySelector(".or-link")) out.push(`focus on ${document.activeElement.outerHTML.slice(0, 80)}`);
    if (!h.visible(document.getElementById(rows[1].getAttribute("data-od")))) out.push("its detail is not shown");
    return out;
  }, BIG);
  await press("k");
  await press("k");
  await check("outputs: k on the first row stays there and says so", (h, slug) => {
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const first = h.$$("tr.or", p).find((r) => !r.hidden);
    const out = [];
    if (!first.classList.contains("sel")) out.push("the first row is not selected");
    if (p.querySelector(".ot-live").textContent.trim() !== "First output.") out.push(`read out: ${p.querySelector(".ot-live").textContent}`);
    return out;
  }, BIG);

  await open(`#${BIG}/outputs/${encodeURIComponent(outputId("account_id"))}`);
  await check("outputs: a link to an output left alone turns on All and selects it", (h, id) => {
    const out = [];
    const p = h.section(id.split("--output-")[0]).querySelector('[data-panel="outputs"]');
    if (p.hidden) return ["the Outputs tab is not shown"];
    if (p.querySelector('[data-of="all"]').getAttribute("aria-pressed") !== "true") out.push("All is not on");
    const row = document.getElementById(id);
    if (row?.tagName !== "TR" || p.querySelector("tr.or.sel") !== row) out.push("account_id is not selected");
    if (!h.visible(row)) out.push("its row does not show");
    // It has no detail: the row holds all the report keeps of it, and a note in the pane says so.
    if (h.$$(".od", p).some((d) => h.visible(d))) out.push("a detail shows");
    if (!h.visible(p.querySelector(".od-empty"))) out.push("the note does not show");
    return out;
  }, outputId("account_id"));

  await open(`#${BIG}/outputs/${encodeURIComponent(outputId("account_id"))}`);
  await check("outputs: Structure and Raw JSON are off while the selected output has no views to switch", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const views = h.$$("[data-ov]", p);
    const state = () => views.map((b) => `${b.disabled ? "off" : "on"}/${b.getAttribute("aria-disabled")}`).join(" ");
    if (state() !== "off/true off/true") out.push(`an output left alone: ${state()}`);
    document.querySelector(`tr.or[data-od="${slug}--output-node_groups"]`).click();
    if (state() !== "on/null on/null") out.push(`node_groups: ${state()}`);
    // A sensitive output's detail is a note, with no views either.
    document.querySelector(`tr.or[data-od="${slug}--output-db_password"]`).click();
    if (state() !== "off/true off/true") out.push(`db_password: ${state()}`);
    return out;
  }, BIG);

  // Beside the table the pane scrolls on its own; the next output's detail
  // starts at its top, and j leaves focus in the table.
  await open(`#${BIG}/outputs`);
  const scrolled = await evaluate((h, slug) => {
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const pane = p.querySelector(".od-pane");
    if (getComputedStyle(p.querySelector(".ot")).display !== "grid") return ["the detail is not beside the table at 1440px"];
    pane.scrollTop = 300;
    return pane.scrollTop > 0 ? [] : [`the pane does not scroll: ${pane.scrollHeight}px in ${pane.clientHeight}px`];
  }, BIG);
  await press("j");
  await check("outputs: beside the table, j shows the next output's detail from its top", (h, { slug, scrolled }) => {
    const out = [...scrolled];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const pane = p.querySelector(".od-pane");
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    if (p.querySelector("tr.or.sel") !== rows[1]) return [...out, "j did not select the second row"];
    if (pane.scrollTop !== 0) out.push(`the pane is scrolled ${pane.scrollTop}px`);
    const heading = document.getElementById(rows[1].getAttribute("data-od")).querySelector(".od-name").getBoundingClientRect();
    const box = pane.getBoundingClientRect();
    if (heading.top < box.top || heading.bottom > Math.min(box.bottom, innerHeight)) out.push("its heading is out of view");
    if (pane.contains(document.activeElement)) out.push("j moved focus into the pane");
    return out;
  }, { slug: BIG, scrolled });

  // A table of 121 outputs, under its detail at 899px: Enter on a row's link
  // takes focus to the detail's heading, past every row after it; Back to
  // table brings it back; j and k keep it in the table.
  const MANY = "many-outputs";
  await viewport(899);
  await open(`#${MANY}/outputs`, "outputs.html");
  const focused = await evaluate((h, slug) => {
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    if (rows.length !== 120) return [`${rows.length} rows shown`];
    rows[99].querySelector(".or-link").focus();
    return [];
  }, MANY);
  await key("Enter", "Enter", 13, "\r");
  await check("outputs: Enter on the 100th row's link takes focus to its detail's heading, under the table", (h, { slug, focused }) => {
    const out = [...focused];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    if (getComputedStyle(p.querySelector(".ot")).display === "grid") out.push("the detail is beside the table at 899px");
    if (p.querySelector("tr.or.sel") !== rows[99]) return [...out, "the 100th row is not selected"];
    const heading = document.getElementById(rows[99].getAttribute("data-od")).querySelector(".od-name");
    if (document.activeElement !== heading) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    if (heading.getAttribute("tabindex") !== "-1") out.push("the heading is in the tab order");
    const box = heading.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) out.push("the heading is out of view");
    if (location.hash !== `#${encodeURIComponent(slug)}/outputs/${encodeURIComponent(rows[99].getAttribute("data-od"))}`) out.push(`address ${location.hash}`);
    return out;
  }, { slug: MANY, focused });
  await key("Tab", "Tab", 9, "", 8);
  const back = await evaluate(() => (document.activeElement?.classList.contains("js-oback") ? [] : [`Shift+Tab from the heading reached ${document.activeElement?.outerHTML.slice(0, 80)}`]));
  await key("Enter", "Enter", 13, "\r");
  await check("outputs: Back to table, one Shift+Tab from the heading, returns focus to the selected row's link", (h, { slug, back }) => {
    const out = [...back];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const sel = p.querySelector("tr.or.sel");
    if (document.activeElement !== sel?.querySelector(".or-link")) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    const box = sel.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) out.push("the row is out of view");
    return out;
  }, { slug: MANY, back });
  await press("j");
  await press("k");
  await press("j");
  await check("outputs: j and k move the selection with focus in the table, never into the detail", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    if (p.querySelector("tr.or.sel") !== rows[100]) out.push("the 101st row is not selected");
    if (document.activeElement !== rows[100].querySelector(".or-link")) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    if (p.querySelector(".od-pane").contains(document.activeElement)) out.push("focus is in the detail");
    return out;
  }, MANY);
  await viewport(1440);

  await open(`#${MANY}/outputs`, "outputs.html");
  await check("outputs: a filter that hides the selected row selects the first one shown, names it in the address and says so", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    const sens = p.querySelector(".js-osens");
    const state = () => `${sens.disabled ? "off" : "on"}/${sens.getAttribute("aria-disabled")} ${sens.querySelector(".n").textContent} pressed=${sens.getAttribute("aria-pressed")}`;
    const address = (row) => `#${encodeURIComponent(slug)}/outputs/${encodeURIComponent(row.getAttribute("data-od") ?? row.id)}`;
    const said = () => p.querySelector(".ot-live").textContent.trim();
    // The one sensitive output is left alone, so Changed has none to narrow to.
    if (state() !== "off/true 0 pressed=false") out.push(`under Changed, Sensitive only is ${state()}`);
    p.querySelector('[data-of="all"]').click();
    if (state() !== "on/null 1 pressed=false") out.push(`under All, Sensitive only is ${state()}`);
    sens.click();
    const token = document.getElementById(`${slug}--output-token`);
    if (p.querySelector("tr.or.sel") !== token) out.push("Sensitive only did not select the one row it shows");
    if (location.hash !== address(token)) out.push(`address ${location.hash} after Sensitive only`);
    if (said() !== "1 output shown. Selected: token.") out.push(`read out: ${said()}`);
    p.querySelector('[data-of="changed"]').click();
    const rows = h.$$("tr.or", p).filter((r) => !r.hidden);
    if (state() !== "off/true 0 pressed=false") out.push(`back under Changed, Sensitive only is ${state()}`);
    if (rows.length !== 120) out.push(`${rows.length} rows shown under Changed`);
    if (p.querySelector("tr.or.sel") !== rows[0]) return [...out, "the first row shown is not selected"];
    if (location.hash !== address(rows[0])) out.push(`address ${location.hash}`);
    if (said() !== `120 outputs shown. Selected: ${rows[0].querySelector(".or-link").textContent}.`) out.push(`read out: ${said()}`);
    // A filter that keeps the selected row leaves it, and the address, alone.
    rows[5].click();
    p.querySelector('[data-of="all"]').click();
    if (p.querySelector("tr.or.sel") !== rows[5] || location.hash !== address(rows[5])) out.push("All moved the selection");
    if (said() !== "121 outputs shown.") out.push(`read out: ${said()}`);
    return out;
  }, MANY);

  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  await open(`#${BIG}/outputs`);
  await check("outputs: without the script every row and every detail shows, both views, no dead control", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const p = section.querySelector('[data-panel="outputs"]');
    const rows = h.$$("tr.or", p);
    if (rows.length !== 43 || rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => h.visible(r)).length} of 43 rows show`);
    const details = h.$$(".od", p);
    // Each changed output has a detail; the three left alone have none.
    if (details.length !== 40 || details.some((d) => !h.visible(d))) out.push(`${details.filter((d) => h.visible(d)).length} of 40 details show`);
    if (h.visible(p.querySelector(".od-empty"))) out.push("the note on a row without a detail shows");
    const d = document.getElementById(`${slug}--output-node_groups`);
    if (!h.visible(d.querySelector(".od-vs")) || !h.visible(d.querySelector(".od-vr"))) out.push("a view is missing");
    if (h.$$(".od-vh", d).filter((v) => h.visible(v)).length !== 2) out.push("the views are not headed");
    const dead = h.$$("button", p).filter((b) => h.visible(b));
    if (dead.length > 0) out.push(`${dead.length} buttons shown: ${dead[0].outerHTML.slice(0, 80)}`);
    if (h.$$(".ot-nojs", p).filter((el) => h.visible(el)).length !== 3) out.push("the column heads are not plain text");
    // A row's link still reaches its detail, as a plain anchor.
    const href = rows[0].querySelector(".or-link").getAttribute("href");
    if (!href.endsWith(`/outputs/${encodeURIComponent(rows[0].getAttribute("data-od"))}`)) out.push(`link ${href}`);
    return out;
  }, BIG);
  await cdp("Emulation.setScriptExecutionDisabled", { value: false });

  await open(`#${BIG}/outputs`);
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  await check("outputs: print lists every row and every detail with both views, and no control", (h, slug) => {
    const out = [];
    const p = h.section(slug).querySelector('[data-panel="outputs"]');
    window.dispatchEvent(new Event("beforeprint"));
    const rows = h.$$("tr.or", p);
    if (rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => !h.visible(r)).length} rows not printed`);
    const views = h.$$(".od-vs, .od-vr, .od-vn", p);
    if (views.some((v) => !h.visible(v))) out.push(`${views.filter((v) => !h.visible(v)).length} views not printed`);
    for (const sel of [".ot-bar", ".od-bar"]) if (h.$$(sel, p).some((el) => h.visible(el))) out.push(`${sel} printed`);
    window.dispatchEvent(new Event("afterprint"));
    return out;
  }, BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "" });

  /* ---------- Drift tab ---------- */

  // Every outcome the generated plan's drift has. `cut` takes a resource
  // list cut short, which drift.html has.
  const BIG_OUTCOMES = ["touched", "untouched", "unplanned", "deleted-create", "deleted-unplanned", "planned-other", "incomplete", "other"];
  await viewport(1440);
  await open(`#${BIG}/drift`);
  await check("drift: one row per entry, every outcome, and each filter counts its rows", (h, { slug, outcomes }) => {
    const out = [];
    const p = h.driftPanel(slug);
    if (!p || p.hidden) return ["the Drift panel does not show"];
    const tab = h.section(slug).querySelector('[role="tab"][data-tab="drift"]');
    if (tab.getAttribute("aria-selected") !== "true") out.push("the Drift tab is not selected");
    const rows = h.driftRows(slug);
    if (rows.length === 0 || rows.some((r) => !h.visible(r))) out.push("a row is hidden with no filter on");
    if (tab.querySelector(".n").textContent !== String(rows.length)) out.push(`the tab says ${tab.querySelector(".n").textContent}, ${rows.length} rows`);
    const seen = [...new Set(rows.map((r) => /\bdr-badge dr-([a-z-]+)/.exec(r.querySelector(".dr-badge").className)[1]))].sort();
    if (seen.join() !== [...outcomes].sort().join()) out.push(`outcomes ${seen.join()}`);
    const buttons = h.$$("[data-dr-f]", p);
    const values = buttons.map((b) => b.getAttribute("data-dr-f"));
    if (values.join() !== "all,touched,not-touched,deleted,other") out.push(`filters ${values.join()}`);
    for (const b of buttons) {
      const v = b.getAttribute("data-dr-f");
      const want = v === "all" ? rows.length : rows.filter((r) => r.getAttribute("data-dr") === v).length;
      if (b.querySelector(".n").textContent !== String(want)) out.push(`${v} says ${b.querySelector(".n").textContent}, ${want} rows`);
      if (b.getAttribute("aria-pressed") !== String(v === "all")) out.push(`${v} aria-pressed ${b.getAttribute("aria-pressed")}`);
    }
    if (rows.some((r) => !values.includes(r.getAttribute("data-dr")))) out.push("a row no filter reaches");
    const group = p.querySelector('.dr-bar[role="group"]');
    if (!group || !group.getAttribute("aria-label")) out.push("the filters are not a labelled group");
    if (rows.some((r) => r.querySelector(".dr-badge").textContent.trim() === "")) out.push("a badge without words");
    if (!rows.some((r) => /back to the values? before the drift/.test(r.querySelector("summary").textContent))) out.push("no row says it is back to the value before the drift");
    return out;
  }, { slug: BIG, outcomes: BIG_OUTCOMES });

  await check("drift: a filter shows its rows only and says how many; All brings every row back", (h, slug) => {
    const out = [];
    const p = h.driftPanel(slug);
    const rows = h.driftRows(slug);
    const live = p.querySelector(".dr-live");
    for (const b of h.$$("[data-dr-f]", p)) {
      const v = b.getAttribute("data-dr-f");
      b.click();
      const want = rows.filter((r) => v === "all" || r.getAttribute("data-dr") === v);
      const shown = rows.filter((r) => h.visible(r));
      if (shown.length !== want.length || shown.some((r) => !want.includes(r))) out.push(`${v}: ${shown.length} rows show, ${want.length} expected`);
      const pressed = h.$$("[data-dr-f]", p).filter((x) => x.getAttribute("aria-pressed") === "true");
      if (pressed.length !== 1 || pressed[0] !== b) out.push(`${v}: pressed ${pressed.map((x) => x.getAttribute("data-dr-f"))}`);
      const said = `${want.length} drifted resource${want.length === 1 ? "" : "s"} shown.`;
      if (live.textContent.trim() !== said) out.push(`${v}: says "${live.textContent}"`);
      if (h.visible(p.querySelector(".dr-none"))) out.push(`${v}: the empty note shows`);
    }
    p.querySelector('[data-dr-f="all"]').click();
    if (rows.some((r) => !h.visible(r))) out.push("All left rows hidden");
    return out;
  }, BIG);

  await check("drift: Expand all opens the rows the filter shows, then says Collapse all and closes them", async (h, slug) => {
    const out = [];
    const p = h.driftPanel(slug);
    const rows = h.driftRows(slug);
    const all = p.querySelector(".dr-all");
    const said = () => `${all.textContent}/${all.getAttribute("aria-expanded")}`;
    const settle = () => new Promise((r) => setTimeout(r, 80));
    if (!all || !h.visible(all) || all.tagName !== "BUTTON") return ["no Expand all button"];
    if (said() !== "Expand all/false") out.push(`at first: ${said()}`);
    p.querySelector('[data-dr-f="touched"]').click();
    const shown = rows.filter((r) => h.visible(r));
    all.click();
    if (shown.some((r) => !r.open)) out.push("a shown row stays closed");
    if (rows.some((r) => !h.visible(r) && r.open)) out.push("a row the filter hides was opened");
    if (said() !== "Collapse all/true") out.push(`after opening: ${said()}`);
    await settle();
    if (said() !== "Collapse all/true") out.push(`after the toggles settle: ${said()}`);
    // More rows shown, not all open: back to Expand all.
    p.querySelector('[data-dr-f="all"]').click();
    if (said() !== "Expand all/false") out.push(`with every row shown: ${said()}`);
    all.click();
    if (rows.some((r) => !r.open)) out.push("Expand all left a row closed");
    // Closing one row by hand: the control says Expand all again.
    rows[0].open = false;
    await settle();
    if (said() !== "Expand all/false") out.push(`after one row closed: ${said()}`);
    rows[0].open = true;
    await settle();
    all.click();
    if (rows.some((r) => r.open)) out.push("Collapse all left a row open");
    if (said() !== "Expand all/false") out.push(`after closing: ${said()}`);
    return out;
  }, BIG);

  await check("drift: a filter that hides the focused row moves focus to its own button", (h, slug) => {
    const out = [];
    const p = h.driftPanel(slug);
    const row = h.driftRows(slug).find((r) => r.getAttribute("data-dr") === "touched");
    row.firstElementChild.focus();
    const button = p.querySelector('[data-dr-f="deleted"]');
    button.click();
    if (!row.hidden) out.push("the touched row still shows under Deleted");
    if (document.activeElement !== button) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    p.querySelector('[data-dr-f="all"]').click();
    return out;
  }, BIG);

  await check("drift: an outcome no row has shows the empty note, and Other has no button", async (h, slug) => {
    const out = [];
    location.hash = `#${encodeURIComponent(slug)}/drift`;
    const p = h.driftPanel(slug);
    await h.waitFor(() => !p.hidden, `${slug}'s Drift tab`);
    const touched = p.querySelector('[data-dr-f="touched"]');
    if (!touched || touched.querySelector(".n").textContent !== "0") return [`touched filter: ${touched?.outerHTML.slice(0, 120)}`];
    if (p.querySelector('[data-dr-f="other"]')) out.push("an Other filter with no row");
    touched.click();
    if (h.driftRows(slug).some((r) => h.visible(r))) out.push("a row shows");
    const none = p.querySelector(".dr-none");
    if (!h.visible(none) || none.textContent !== "No drifted resource listed here has this outcome.") out.push(`empty note: ${h.visible(none)} ${none.textContent}`);
    if (p.querySelector(".dr-live").textContent.trim() !== "0 drifted resources shown.") out.push(`says "${p.querySelector(".dr-live").textContent}"`);
    p.querySelector('[data-dr-f="all"]').click();
    if (h.visible(none)) out.push("the empty note stays with All");
    return out;
  }, SMALL);

  // The link from a drift row to the planned change it is about.
  await open(`#${BIG}/drift`);
  // Opened first: an opening row gets its toolbar, which moves the link down.
  await evaluate((h, slug) => {
    const row = h.driftRows(slug).find((r) => r.getAttribute("data-dr") === "touched" && r.querySelector(".dr-link"));
    row.open = true;
    window.driftFrom = row.id;
    return [];
  }, BIG);
  await new Promise((r) => setTimeout(r, 50));
  await clickOn(() => document.getElementById(window.driftFrom).querySelector(".dr-link"));
  await check("drift: See planned change opens the planned change's card in Changes", async (h, slug) => {
    const out = [];
    const row = document.getElementById(window.driftFrom);
    const link = row.querySelector(".dr-link");
    const href = link.getAttribute("href");
    await h.waitFor(() => location.hash === href && !h.panel(slug).hidden, `Changes to show at ${href}`);
    const card = document.getElementById(decodeURIComponent(href.split("/").pop()));
    if (!card || !h.panel(slug).contains(card)) return [`no card ${href} in Changes`];
    const tab = h.section(slug).querySelector('[role="tab"][data-tab="changes"]');
    if (tab.getAttribute("aria-selected") !== "true") out.push("Changes is not selected");
    if (!h.shown(card) || !h.ancestorsOpen(card, h.panel(slug)) || !card.open) out.push("the card is not shown open");
    const address = row.querySelector(".addr").textContent;
    if (card.querySelector(".addr").textContent !== address) out.push(`the card is ${card.querySelector(".addr").textContent}`);
    const box = card.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight - 40) out.push(`the card is out of view (${Math.round(box.top)})`);
    // Seen: "See planned change in Changes"; heard: the address too.
    const sr = link.querySelector(".sr");
    if (sr?.textContent !== ` for ${address}`) out.push(`the link's hidden text is ${JSON.stringify(sr?.textContent)}`);
    if (link.textContent.replace(sr?.textContent ?? "", "") !== "See planned change in Changes") out.push(`the link says ${link.textContent}`);
    return out;
  }, BIG);
  await check("drift: back returns to the Drift tab and forward to the card", async (h, slug) => {
    const out = [];
    const there = location.hash;
    const p = h.driftPanel(slug);
    history.back();
    await h.waitFor(() => !p.hidden, "the Drift tab after back");
    if (location.hash !== `#${encodeURIComponent(slug)}/drift`) out.push(`back reached ${location.hash}`);
    if (!document.getElementById(window.driftFrom).open) out.push("the row closed");
    history.forward();
    await h.waitFor(() => location.hash === there && !h.panel(slug).hidden, "Changes after forward");
    return out;
  }, BIG);

  // Deep links to a drift row: the new form, and the id itself, which is
  // what older reports linked to (`#<ws>-drift--<address>`).
  const DRIFT_ROW = await evaluate((h, slug) => h.driftRows(slug).find((r) => r.querySelector(".dr-badge.dr-deleted-create")).id, BIG);
  const rowOpened = async (h, { slug, id }) => {
    const out = [];
    const row = document.getElementById(id);
    const p = h.driftPanel(slug);
    await h.waitFor(() => !p.hidden && row.open, `${id} to open`);
    if (h.section(slug).querySelector('[role="tab"][data-tab="drift"]').getAttribute("aria-selected") !== "true") out.push("Drift is not selected");
    if (!h.visible(row)) out.push("the row is hidden");
    const box = row.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight - 40) out.push(`the row is out of view (${Math.round(box.top)})`);
    return out;
  };
  await open(`#${BIG}/drift/${encodeURIComponent(DRIFT_ROW)}`);
  await check("drift: a #<ws>/drift/<row> link opens the row in the Drift tab", rowOpened, { slug: BIG, id: DRIFT_ROW });
  await open(`#${DRIFT_ROW}`);
  await check("drift: an older #<ws>-drift--<address> link opens the row in the Drift tab", rowOpened, { slug: BIG, id: DRIFT_ROW });
  await check("drift: a link to a row a filter hides brings every row back and opens it", async (h, { slug, id }) => {
    const out = [];
    const p = h.driftPanel(slug);
    const row = document.getElementById(id);
    row.open = false;
    p.querySelector('[data-dr-f="touched"]').click();
    if (!row.hidden) return ["the touched filter does not hide the row"];
    location.hash = `#${encodeURIComponent(slug)}/changes`;
    await h.waitFor(() => !h.panel(slug).hidden, "Changes");
    location.hash = `#${encodeURIComponent(slug)}/drift/${encodeURIComponent(id)}`;
    await h.waitFor(() => !p.hidden && row.open, `${id} to open`);
    if (!h.visible(row)) out.push("the row is still hidden");
    if (p.querySelector('[data-dr-f="all"]').getAttribute("aria-pressed") !== "true") out.push("All is not pressed");
    return out;
  }, { slug: BIG, id: DRIFT_ROW });

  // Keys: j and k step through the rows, o opens one; v marks nothing here.
  await open(`#${BIG}/drift`);
  await press("j");
  await press("j");
  await press("k");
  await press("o");
  await check("drift: j and k step through the rows with focus, o opens the current one", (h, slug) => {
    const out = [];
    const rows = h.driftRows(slug);
    if (document.activeElement !== rows[0].firstElementChild) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    if (h.$$(".kb-cur", h.driftPanel(slug)).length !== 1 || !rows[0].classList.contains("kb-cur")) out.push("the first row is not the one current row");
    if (!rows[0].open) out.push("o did not open the row");
    if (rows.slice(1).some((r) => r.open)) out.push("another row opened");
    window.storedBefore = JSON.stringify(h.stored(slug));
    return out;
  }, BIG);
  await press("o");
  await press("v");
  await check("drift: o closes it again, and v marks nothing in the Drift tab", (h, slug) => {
    const out = [];
    const rows = h.driftRows(slug);
    if (rows[0].open) out.push("o did not close the row");
    if (!h.driftPanel(slug).contains(document.activeElement)) out.push("focus left the Drift tab");
    if (h.$$(".is-rv", h.driftPanel(slug)).length > 0) out.push("v marked a drift row");
    if (JSON.stringify(h.stored(slug)) !== window.storedBefore) out.push("v changed the stored marks");
    if (!h.driftPanel(slug).hidden === false) out.push("v left the Drift tab");
    return out;
  }, BIG);
  await clickOn((h, slug) => h.driftPanel(slug).querySelector('[data-dr-f="deleted"]'), BIG);
  await press("j");
  await press("j");
  await press("j");
  await check("drift: with a filter on, j steps through the rows it shows, and says so at the end", (h, slug) => {
    const out = [];
    const p = h.driftPanel(slug);
    const rows = h.driftRows(slug).filter((r) => !r.hidden);
    if (rows.length !== 2) out.push(`${rows.length} deleted rows`);
    if (document.activeElement !== rows[rows.length - 1].firstElementChild) out.push(`focus on ${document.activeElement?.outerHTML.slice(0, 80)}`);
    if (p.querySelector(".dr-live").textContent.trim() !== "Last drifted resource.") out.push(`says "${p.querySelector(".dr-live").textContent}"`);
    return out;
  }, BIG);
  await open(`#${BIG}/changes`);
  await press("j");
  await check("drift: j in the Changes tab moves through its cards, never drift rows", (h, slug) => {
    const out = [];
    if (h.driftPanel(slug).contains(document.activeElement)) out.push("focus went into the Drift tab");
    if (h.$$(".kb-cur", h.driftPanel(slug)).length > 0) out.push("a drift row is current");
    if (!h.panel(slug).querySelector(".kb-cur")) out.push("no Changes card is current");
    const legend = document.querySelector(".keys").textContent;
    if (!legend.includes("next / previous drifted resource, in the Drift tab")) out.push("the legend leaves out the Drift tab's keys");
    return out;
  }, BIG);

  // Print: every row open, those a filter hides too; no filters, no links.
  await open(`#${BIG}/drift`);
  await evaluate((h, slug) => (h.driftPanel(slug).querySelector('[data-dr-f="touched"]').click(), []), BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  await check("drift: print shows every row open, filtered ones too, without filters or links", (h, slug) => {
    const out = [];
    const p = h.driftPanel(slug);
    window.dispatchEvent(new Event("beforeprint"));
    const rows = h.driftRows(slug);
    if (rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => !h.visible(r)).length} rows not printed`);
    if (rows.some((r) => !r.open)) out.push("a row is printed closed");
    if (!h.visible(p.querySelector(".dr-fact"))) out.push("a row's fact is not printed");
    for (const sel of [".dr-bar", ".dr-all", ".dr-none", ".dr-link"]) if (h.$$(sel, p).some((el) => h.visible(el))) out.push(`${sel} printed`);
    window.dispatchEvent(new Event("afterprint"));
    if (rows.some((r) => r.open)) out.push("rows stay open after printing");
    return out;
  }, BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "" });

  // Without the script: every row, closed, no filter bar, no dead control;
  // the link to the planned change is a plain anchor.
  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  await open(`#${BIG}/drift`);
  await check("drift: without the script every row shows, closed, with no filter bar and no dead control", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const p = h.driftPanel(slug);
    const rows = h.driftRows(slug);
    const count = Number(section.querySelector('[data-tab="drift"] .n').textContent);
    if (rows.length !== count || rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => h.visible(r)).length} of ${count} rows show`);
    if (rows.some((r) => r.open)) out.push("a row is open on arrival");
    if (h.visible(p.querySelector(".dr-bar"))) out.push("the filter bar shows");
    if (h.visible(p.querySelector(".dr-all"))) out.push("Expand all shows");
    if (h.visible(p.querySelector(".dr-none"))) out.push("the empty note shows");
    for (const r of rows) r.open = true;
    const dead = h.$$("button", p).filter((b) => h.visible(b));
    if (dead.length > 0) out.push(`${dead.length} buttons shown: ${dead[0].outerHTML.slice(0, 80)}`);
    if (!rows.some((r) => r.querySelector(".ld, .ldv, .lv"))) out.push("no long value in any row's body");
    const link = p.querySelector(".dr-link");
    if (!link || !h.visible(link) || !/^#[^/]+\/changes\/./.test(link.getAttribute("href"))) out.push(`link ${link?.getAttribute("href")}`);
    return out;
  }, BIG);
  await cdp("Emulation.setScriptExecutionDisabled", { value: false });

  // The plan's resource list cut short: drift past the cut says so.
  await open("#cut-short/drift", "drift.html");
  await check("drift: with the resource list cut, drift past the cut says the plan's change is not in this report", (h, slug) => {
    const out = [];
    const rows = h.driftRows(slug).filter((r) => r.querySelector(".dr-badge.dr-cut"));
    if (rows.length === 0) return ["no cut row"];
    for (const r of rows) {
      if (r.getAttribute("data-dr") !== "other") out.push(`${r.id} filtered as ${r.getAttribute("data-dr")}`);
      const badge = r.querySelector(".dr-badge").textContent;
      if (badge !== "?Planned change not in this report (list cut at 40)") out.push(`badge ${badge}`);
      if (r.querySelector(".dr-link")) out.push(`${r.id} links to Changes`);
    }
    if (!h.$$(".banner", h.section(slug)).some((b) => h.visible(b) && b.textContent.includes("max-resources"))) out.push("no banner says the list was cut");
    return out;
  }, "cut-short");

  /* ---------- modules ---------- */

  // The Modules tab exists only for a workspace given a modules.json: in the
  // preview, platform-large and platform. A deep link opens it.
  await open(`#${BIG}/modules`);
  await check("modules: a tab and panel only where the workspace was given a modules.json; a deep link opens it", (h, slug) => {
    const out = [];
    const have = h.$$(".ws").filter((s) => s.querySelector('[role="tab"][data-tab="modules"]')).map((s) => s.getAttribute("data-ws"));
    if (have.join(",") !== "platform-large,platform") out.push(`Modules tabs in ${have.join(", ")}`);
    for (const s of h.$$(".ws")) {
      const tab = !!s.querySelector('[role="tab"][data-tab="modules"]');
      const panel = !!s.querySelector('[role="tabpanel"][data-panel="modules"]');
      if (tab !== panel) out.push(`${s.getAttribute("data-ws")}: tab ${tab}, panel ${panel}`);
    }
    const section = h.section(slug);
    const tab = section.querySelector('[role="tab"][data-tab="modules"]');
    const panel = section.querySelector('[data-panel="modules"]');
    if (tab.getAttribute("aria-selected") !== "true") out.push("the Modules tab is not selected");
    if (!h.shown(panel) || !h.visible(panel)) out.push("the Modules panel is not shown");
    for (const other of h.$$('[role="tabpanel"]', section)) if (other !== panel && !other.hidden) out.push(`${other.getAttribute("data-panel")} shows too`);
    const rows = h.$$(".mt-table tbody > tr.mr", panel);
    const count = Number(tab.querySelector(".n").textContent.replace(/,/g, ""));
    // The tab counts the plan's modules; a row only in the base file is listed, as removed, but counted apart.
    const baseOnly = rows.filter((r) => h.$$(".mr-mod .mr-note", r).some((n) => n.textContent === "only in the base modules.json"));
    if (baseOnly.length === 0) out.push("no row only in base, so the count apart is not checked");
    if (rows.length !== count + baseOnly.length) out.push(`${rows.length} rows, the tab counts ${count}, ${baseOnly.length} only in base`);
    if (baseOnly.some((r) => !r.querySelector(".mb-removed"))) out.push("a row only in base is not marked removed");
    if (!panel.querySelector("h2").textContent.endsWith(`(${count.toLocaleString("en-US")})`)) out.push(`the heading says ${panel.querySelector("h2").textContent}, the tab ${count}`);
    const sum = panel.querySelector(".mt-sum").textContent;
    if (!sum.startsWith(`${count.toLocaleString("en-US")} modules`) || !sum.includes(`, and ${baseOnly.length} only in base`)) out.push(`the summary says ${JSON.stringify(sum)}`);
    if (rows.some((r) => !h.visible(r))) out.push("a row is hidden on arrival");
    if (!h.visible(panel.querySelector(".mt-major"))) out.push("no major-version banner");
    return out;
  }, BIG);

  await check("modules: each filter shows exactly the rows it counts, presses only its button and says how many", async (h, slug) => {
    const out = [];
    const panel = h.section(slug).querySelector('[data-panel="modules"]');
    const rows = h.$$(".mt-table tbody > tr.mr", panel);
    const live = panel.querySelector(".mt-live");
    const none = panel.querySelector(".mt-none");
    const buttons = h.$$("[data-mf-f]", panel);
    if (buttons.map((b) => b.getAttribute("data-mf-f")).join(",") !== "all,changed,major,unversioned") out.push(`filters ${buttons.map((b) => b.getAttribute("data-mf-f"))}`);
    // No version is what modules.json says: no `Version` in the entry, a git ref or not.
    const noVersion = buttons.find((b) => b.getAttribute("data-mf-f") === "unversioned");
    if (!noVersion || noVersion.firstChild.textContent !== "No version") out.push(`the No version filter reads ${JSON.stringify(noVersion?.textContent)}`);
    for (const r of rows.filter((r) => ` ${r.getAttribute("data-mf") ?? ""} `.includes(" unversioned "))) {
      if (r.querySelector(".mr-v").textContent !== "no version in modules.json") out.push(`${r.querySelector(".mr-own").textContent}: its version reads ${JSON.stringify(r.querySelector(".mr-v").textContent)}`);
    }
    for (const button of buttons) {
      const f = button.getAttribute("data-mf-f");
      button.click();
      const want = rows.filter((r) => f === "all" || ` ${r.getAttribute("data-mf") ?? ""} `.includes(` ${f} `));
      const seen = rows.filter((r) => h.visible(r));
      if (seen.length !== want.length || seen.some((r, i) => r !== want[i])) out.push(`${f}: ${seen.length} rows show, ${want.length} carry it`);
      const n = Number(button.querySelector(".n").textContent.replace(/,/g, ""));
      if (n !== want.length) out.push(`${f}: the button counts ${n}, ${want.length} rows`);
      for (const b of buttons) if ((b.getAttribute("aria-pressed") === "true") !== (b === button)) out.push(`${f}: ${b.getAttribute("data-mf-f")} pressed ${b.getAttribute("aria-pressed")}`);
      const said = `${want.length} ${want.length === 1 ? "module" : "modules"} shown.`;
      if (live.textContent.trim() !== said) out.push(`${f}: the live region says ${JSON.stringify(live.textContent)}`);
      if (none.hidden !== want.length > 0) out.push(`${f}: the empty note is ${none.hidden ? "hidden" : "shown"}`);
      // A row whose parent row the filter hides spells out its whole address.
      for (const r of seen) {
        const at = r.getAttribute("data-mp");
        const parent = at === null ? null : rows[Number(at)];
        const orphan = !!parent && parent.hidden;
        if (r.classList.contains("mr-up") !== orphan) out.push(`${f}: ${r.querySelector(".mr-own").textContent} mr-up ${!orphan}`);
        const anc = r.querySelector(".mr-anc");
        if (orphan && anc.textContent && anc.getBoundingClientRect().width < 2) out.push(`${f}: ${r.querySelector(".mr-own").textContent} hides its parent's address`);
      }
    }
    panel.querySelector('[data-mf-f="all"]').click();
    return out;
  }, BIG);

  await check("modules: a filter that hides the focused row moves focus to its button", async (h, slug) => {
    const panel = h.section(slug).querySelector('[data-panel="modules"]');
    const link = h.$$(".mt-table tbody > tr.mr", panel).find((r) => !` ${r.getAttribute("data-mf") ?? ""} `.includes(" major ")).querySelector("a, .mr-addr");
    if (!link.matches("a")) link.setAttribute("tabindex", "-1");
    link.focus();
    const major = panel.querySelector('[data-mf-f="major"]');
    major.click();
    const out = document.activeElement === major ? [] : [`focus on ${document.activeElement.outerHTML.slice(0, 80)}`];
    panel.querySelector('[data-mf-f="all"]').click();
    if (!link.matches("a")) link.removeAttribute("tabindex");
    return out;
  }, BIG);

  await check("modules: Tree and Flat change only how rows are drawn", async (h, slug) => {
    const out = [];
    const panel = h.section(slug).querySelector('[data-panel="modules"]');
    const table = panel.querySelector(".mt-table");
    const nested = h.$$("tr.mr-d1", table)[0];
    if (!nested) return ["no nested row"];
    const pad = () => parseFloat(getComputedStyle(nested.querySelector(".mr-mod")).paddingLeft);
    const anc = () => nested.querySelector(".mr-anc").getBoundingClientRect().width;
    const tree = panel.querySelector('[data-mv="tree"]');
    const flat = panel.querySelector('[data-mv="flat"]');
    const treePad = pad();
    if (tree.getAttribute("aria-pressed") !== "true" || flat.getAttribute("aria-pressed") !== "false") out.push("Tree is not the pressed default");
    if (anc() > 1) out.push("the tree draws the parent's address");
    if (!h.visible(nested.querySelector(".mr-tree"))) out.push("the tree draws no branch");
    flat.click();
    if (!table.classList.contains("mt-flat") || flat.getAttribute("aria-pressed") !== "true" || tree.getAttribute("aria-pressed") !== "false") out.push("Flat did not press");
    if (!(pad() < treePad)) out.push(`flat indent ${pad()}px, tree ${treePad}px`);
    if (anc() < 2) out.push("flat hides the parent's address");
    if (h.visible(nested.querySelector(".mr-tree"))) out.push("flat draws a branch");
    const rowsFlat = h.$$("tr.mr", table).filter((r) => h.visible(r)).length;
    tree.click();
    if (table.classList.contains("mt-flat") || pad() !== treePad) out.push("Tree did not come back");
    if (h.$$("tr.mr", table).filter((r) => h.visible(r)).length !== rowsFlat) out.push("the views show different rows");
    // Heard in the tree too: the parent's address is read out, not drawn.
    if (!nested.querySelector(".mr-mod").textContent.includes(nested.querySelector(".mr-anc").textContent + nested.querySelector(".mr-own").textContent)) out.push("the row's text lacks its full address");
    return out;
  }, BIG);

  // Open in Changes, with a real click: Changes, at the module's group, and
  // back returns to the Modules tab as it was left.
  await open(`#${BIG}/modules`);
  await evaluate((h, slug) => (h.section(slug).querySelector('[data-panel="modules"] [data-mv="flat"]').click(), []), BIG);
  await clickOn((h, slug) => h.section(slug).querySelector('[data-panel="modules"] .mt-table a.js-jump'), BIG);
  await check("modules: a module's link opens its group in Changes, and back returns to Modules", async (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const panel = section.querySelector('[data-panel="modules"]');
    const link = panel.querySelector(".mt-table a.js-jump");
    const href = link.getAttribute("href");
    await h.waitFor(() => location.hash === href && !h.panel(slug).hidden, `Changes to show at ${href}`);
    const group = document.getElementById(decodeURIComponent(href.split("/").pop()));
    if (!group || !h.panel(slug).contains(group)) return [`no group ${href} in Changes`];
    if (section.querySelector('[role="tab"][data-tab="changes"]').getAttribute("aria-selected") !== "true") out.push("Changes is not selected");
    if (!h.shown(group) || !h.ancestorsOpen(group, h.panel(slug)) || (group.tagName === "DETAILS" && !group.open)) out.push("the group is not shown open");
    const own = link.querySelector(".mr-own").textContent;
    if (!group.textContent.includes(own)) out.push(`the group is not ${own}'s`);
    const box = group.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight - 40) out.push(`the group is out of view (${Math.round(box.top)})`);
    if (link.querySelector(".sr")?.textContent !== " (open in Changes)") out.push("the link's hidden text");
    history.back();
    await h.waitFor(() => !panel.hidden, "the Modules tab after back");
    if (location.hash !== `#${encodeURIComponent(slug)}/modules`) out.push(`back reached ${location.hash}`);
    if (!panel.querySelector(".mt-table").classList.contains("mt-flat")) out.push("the view changed on the way back");
    // The banner's link goes to the same place as its row's.
    const banner = panel.querySelector(".mt-major a.js-jump");
    const address = panel.querySelector(".mt-major .mt-addr").textContent;
    const row = h.$$(".mt-table tr.mr", panel).find((r) => r.querySelector(".mr-own").textContent === address.split(".").slice(-2).join("."));
    if (!banner || !row || banner.getAttribute("href") !== row.querySelector("a.js-jump")?.getAttribute("href")) out.push("the banner's link and its row's differ");
    const registry = panel.querySelector('.mt-major a[href^="https://registry.terraform.io/modules/"]');
    if (registry && registry.getAttribute("rel") !== "noopener noreferrer") out.push(`registry link rel ${registry.getAttribute("rel")}`);
    panel.querySelector('[data-mv="tree"]').click();
    return out;
  }, BIG);

  // Shortcuts in the Modules tab: j, k, o, [, ], v and V do nothing there;
  // n and / go to Changes, as from any tab but Outputs and Drift.
  await open(`#${BIG}/modules`);
  for (const k of ["j", "k", "o", "[", "]", "v"]) await press(k);
  await press("V", 8);
  await check("modules: j, k, o, [, ], v and Shift+V leave the Modules tab as it was", (h, slug) => {
    const out = [];
    const panel = h.section(slug).querySelector('[data-panel="modules"]');
    if (panel.hidden || location.hash !== `#${encodeURIComponent(slug)}/modules`) out.push(`now at ${location.hash}`);
    if (h.$$(".mt-table tr.mr", panel).some((r) => r.hidden)) out.push("a row was hidden");
    if (panel.querySelector('[data-mf-f="all"]').getAttribute("aria-pressed") !== "true") out.push("the filter changed");
    if (h.reviewed(h.panel(slug)).length > 0) out.push("a card was marked reviewed");
    return out;
  }, BIG);
  await press("/");
  await check("modules: / goes to the Changes tab's search", (h, slug) => {
    return !h.panel(slug).hidden && document.activeElement === h.panel(slug).querySelector(".search") ? [] : [`focus on ${document.activeElement.outerHTML.slice(0, 60)}`];
  }, BIG);

  // Print: every row, filtered ones too; no filters or views.
  await open(`#${BIG}/modules`);
  await evaluate((h, slug) => (h.section(slug).querySelector('[data-panel="modules"] [data-mf-f="major"]').click(), []), BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  await check("modules: print shows every row, filtered ones too, without filters or views", (h, slug) => {
    const out = [];
    const panel = h.section(slug).querySelector('[data-panel="modules"]');
    const rows = h.$$(".mt-table tbody > tr.mr", panel);
    if (rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => !h.visible(r)).length} rows not printed`);
    if (h.visible(panel.querySelector(".mt-tools"))) out.push("the filters print");
    const scroll = panel.querySelector(".mt-scroll");
    if (scroll.scrollWidth > scroll.clientWidth + 1) out.push(`the table is cut: ${scroll.scrollWidth}px in ${scroll.clientWidth}px`);
    return out;
  }, BIG);
  await cdp("Emulation.setEmulatedMedia", { media: "" });

  // Without the script: every row as a tree, no filters, no dead control; the
  // links are plain anchors.
  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  await open(`#${BIG}/modules`);
  await check("modules: without the script every row shows, with no filters or views and no dead control", (h, slug) => {
    const out = [];
    const section = h.section(slug);
    const panel = section.querySelector('[data-panel="modules"]');
    const rows = h.$$(".mt-table tbody > tr.mr", panel);
    if (rows.length === 0 || rows.some((r) => !h.visible(r))) out.push(`${rows.filter((r) => h.visible(r)).length} of ${rows.length} rows show`);
    const dead = h.$$("button", panel).filter((b) => h.visible(b));
    if (dead.length > 0) out.push(`${dead.length} buttons shown: ${dead[0].outerHTML.slice(0, 80)}`);
    if (h.visible(panel.querySelector(".mt-none"))) out.push("the empty note shows");
    for (const a of h.$$("a.js-jump", panel)) if (!/^#[^/]+\/changes\/./.test(a.getAttribute("href"))) out.push(`link ${a.getAttribute("href")}`);
    return out;
  }, BIG);
  await cdp("Emulation.setScriptExecutionDisabled", { value: false });

  // Overflow, per skin and theme, at each width, with every workspace fully
  // expanded. Mobile emulation is off: it would widen the layout viewport to
  // fit whatever overflows, and the check would see no overflow at all.
  const shots = process.env.BROWSER_CHECK_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  for (const width of [1440, 1280, 1024, 900, 899, 390]) {
    await viewport(width, false);
    for (const skin of ["terraform", "github", "aws"]) {
      for (const theme of ["light", "dark"]) {
        // The system's scheme too, whatever the machine running this uses.
        await cdp("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: theme }] });
        await open();
        await evaluate((h, { skin, theme }) => {
          const select = document.getElementById("skin-select");
          select.value = skin;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          if (document.documentElement.getAttribute("data-theme") !== theme) document.getElementById("theme-toggle").click();
          return [];
        }, { skin, theme });
        if (shots) {
          const { data } = await cdp("Page.captureScreenshot", { format: "png" });
          writeFileSync(join(shots, `${skin}-${theme}-${width}.png`), Buffer.from(data, "base64"));
        }
        // The sticky toolbar keeps to two rows: the search box, then the
        // views. The action filters are the counts above the tabs.
        if (width === 1440) {
          await check(`toolbar keeps to two rows (${skin}, ${theme})`, async (h, slug) => {
            location.hash = `#${encodeURIComponent(slug)}/changes`;
            await h.waitFor(() => h.shown(h.panel(slug)), `${slug} to show`);
            const bar = h.panel(slug).querySelector(".toolbar");
            const centres = h.$$("input, button, select", bar)
              .filter((el) => h.visible(el))
              .map((el) => el.getBoundingClientRect())
              .map((r) => r.top + r.height / 2)
              .sort((a, b) => a - b);
            let rows = 0;
            let start = -Infinity;
            for (const y of centres) {
              if (y - start > 12) {
                rows++;
                start = y;
              }
            }
            const out = rows <= 2 ? [] : [`${rows} rows, ${Math.round(bar.getBoundingClientRect().height)}px tall`];
            if (h.$$(".pill, .js-expand", bar).length > 0) out.push("pills or Expand all in the toolbar");
            return out;
          }, BIG);
          // Filter pills and the counts that filter Changes, pressed or not,
          // every part of them: 4.5:1 on what is
          // behind them, alpha and opacity composited.
          await check(`filter pills, action counts and Modules text keep 4.5:1, pressed or not (${skin}, ${theme})`, async (h, slug) => {
            const parse = (c) => {
              const p = /rgba?\(([^)]+)\)/.exec(c)[1].split(/[ ,/]+/).filter(Boolean).map(Number);
              return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
            };
            const over = (top, under) => {
              const a = top[3] + under[3] * (1 - top[3]);
              return [0, 1, 2].map((i) => (a === 0 ? 0 : (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a)).concat([a]);
            };
            const lum = (c) => {
              const v = c.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
              return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
            };
            const ratio = (el) => {
              const chain = [];
              for (let n = el; n; n = n.parentElement) chain.push(n);
              let bg = [255, 255, 255, 1];
              let owner = chain.length;
              for (let i = chain.length - 1; i >= 0; i--) {
                const b = parse(getComputedStyle(chain[i]).backgroundColor);
                if (b[3] > 0) {
                  bg = over(b, bg);
                  owner = i;
                }
              }
              const fg = parse(getComputedStyle(el).color);
              for (let k = 0; k < owner; k++) fg[3] *= Number(getComputedStyle(chain[k]).opacity);
              const [l1, l2] = [lum(over(fg, bg)), lum(bg)];
              return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            };
            const out = [];
            const measure = (where, pills) => {
              for (const pill of pills.filter((el) => h.visible(el))) {
                const state = pill.getAttribute("aria-pressed") === "true" ? "pressed" : "not pressed";
                for (const el of [pill, pill.querySelector(".n")]) {
                  const r = ratio(el);
                  if (r < 4.5) out.push(`${where} ${state} ${el === pill ? "label" : "count"} ${r.toFixed(2)}:1`);
                }
              }
            };
            location.hash = `#${encodeURIComponent(slug)}/drift`;
            await h.waitFor(() => h.shown(h.driftPanel(slug)), `${slug} drift to show`);
            measure("drift", h.$$(".dr-bar .pill", h.driftPanel(slug)));
            location.hash = `#${encodeURIComponent(slug)}/modules`;
            const modules = h.section(slug).querySelector('[data-panel="modules"]');
            await h.waitFor(() => h.shown(modules), `${slug} modules to show`);
            modules.querySelector('[data-mf-f="major"]').click();
            measure("modules", h.$$(".mt-bar .pill", modules));
            // Modules text on its own: badges, notes, the banner, the footnote.
            for (const el of h.$$(".mb, .mr-none, .mr-form, .mr-ref, .mr-tree, .mt-sum, .mt-foot li, .mt-major li, .mt-n, .mr-tally span, [data-mv]", modules).filter((x) => h.visible(x))) {
              const r = ratio(el);
              if (r < 4.5) out.push(`modules ${el.className || el.tagName} "${el.textContent.slice(0, 20)}" ${r.toFixed(2)}:1`);
            }
            modules.querySelector('[data-mf-f="all"]').click();
            location.hash = `#${encodeURIComponent(slug)}/changes`;
            await h.waitFor(() => h.shown(h.panel(slug)), `${slug} to show`);
            // The counts: glyph, number and verb, one pressed and the rest
            // not, "to read" among them where the plan reads.
            const chip = h.chips(slug)[0];
            chip.click();
            for (const stat of h.$$(".stats button.stat", h.section(slug))) {
              const state = stat.getAttribute("aria-pressed") === "true" ? "pressed" : "not pressed";
              for (const el of stat.querySelectorAll(".glyph, b, span:not(.glyph)")) {
                const r = ratio(el);
                if (r < 4.5) out.push(`count ${stat.getAttribute("data-filter") ?? "read"} ${state} "${el.textContent}" ${r.toFixed(2)}:1`);
              }
            }
            chip.click();
            return [...new Set(out)];
          }, BIG);
        }
        await check(`no horizontal overflow (${skin}, ${theme}, ${width}px)`, async (h, { skin, theme, width }) => {
          const out = [];
          const root = document.documentElement;
          if (root.getAttribute("data-skin") !== skin || root.getAttribute("data-theme") !== theme) out.push("skin or theme not applied");
          if (innerWidth !== width) out.push(`the window is ${innerWidth}px wide, not ${width}px`);
          for (const section of h.$$(".ws")) {
            location.hash = `#${encodeURIComponent(section.getAttribute("data-ws"))}/changes`;
            await h.waitFor(() => h.shown(section), `${section.getAttribute("data-ws")} to show`);
            section.querySelector('[data-level="attributes"]')?.click();
            // Every folded run of every value open too: the widest the cards get.
            for (const fold of h.$$(".lf > details", section)) fold.open = true;
            await new Promise((r) => setTimeout(r, 30));
            const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
            if (wide > width) out.push(`${section.getAttribute("data-ws")}: page is ${wide}px wide in ${width}px`);
          }
          return out;
        }, { skin, theme, width });

        // Outputs: All on, a changed map in each view, then a sensitive output.
        // Beside the table on a wide screen, under it on a narrow one.
        const outputShot = async (name, view) => {
          await evaluate(async (h, { id, view }) => {
            const slug = id.split("--output-")[0];
            location.hash = `#${encodeURIComponent(slug)}/outputs/${encodeURIComponent(id)}`;
            const p = h.section(slug).querySelector('[data-panel="outputs"]');
            await h.waitFor(() => !p.hidden && document.getElementById(id).classList.contains("sel"), `${id} to be selected`);
            p.querySelector('[data-of="all"]').click();
            p.querySelector(`[data-ov="${view}"]`).click();
            const detail = document.getElementById(id);
            if (getComputedStyle(p.querySelector(".ot")).display === "grid") window.scrollTo(0, 0);
            else detail.scrollIntoView({ block: "start" });
            await new Promise((r) => setTimeout(r, 30));
            return [];
          }, { id: outputId(name), view });
          if (shots) {
            const { data } = await cdp("Page.captureScreenshot", { format: "png" });
            writeFileSync(join(shots, `${skin}-${theme}-${width}-outputs-${name}-${view}.png`), Buffer.from(data, "base64"));
          }
        };
        await open();
        await evaluate((h, { skin, theme }) => {
          const select = document.getElementById("skin-select");
          select.value = skin;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          if (document.documentElement.getAttribute("data-theme") !== theme) document.getElementById("theme-toggle").click();
          return [];
        }, { skin, theme });
        await outputShot("node_groups", "structure");
        await outputShot("node_groups", "raw");
        await outputShot("db_password", "structure");
        // Beside the table only where both fit: never under 900px, always at
        // 1440px; between, whichever the panel's width allows.
        const layout = width >= 1440 ? "beside" : width < 900 ? "under" : "";
        await check(`Outputs: no horizontal overflow, detail ${layout || "beside or under"} the table (${skin}, ${theme}, ${width}px)`, async (h, { layout, width }) => {
          const out = [];
          const root = document.documentElement;
          for (const section of h.$$(".ws")) {
            const p = section.querySelector('[data-panel="outputs"]');
            if (!p) continue;
            location.hash = `#${encodeURIComponent(section.getAttribute("data-ws"))}/outputs`;
            await h.waitFor(() => !p.hidden, `${section.getAttribute("data-ws")} Outputs to show`);
            p.querySelector('[data-of="all"]')?.click();
            for (const row of h.$$("tr.or", p)) {
              row.click();
              // A row without a detail carries the output's id itself.
              const id = row.getAttribute("data-od") ?? row.id;
              for (const view of ["structure", "raw"]) {
                p.querySelector(`[data-ov="${view}"]`).click();
                for (const fold of h.$$(".lf > details", document.getElementById(id))) fold.open = true;
                const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
                if (wide > width) out.push(`${id} (${view}): page is ${wide}px wide in ${width}px`);
              }
            }
            const grid = getComputedStyle(p.querySelector(".ot")).display === "grid";
            const slug = section.getAttribute("data-ws");
            if (layout && grid !== (layout === "beside")) out.push(`${slug}: detail ${grid ? "beside" : "under"} the table`);
            // Beside the detail, the table still has the width it needs.
            const frame = p.querySelector(".ot-scroll");
            if (grid && frame.scrollWidth > frame.clientWidth) out.push(`${slug}: the table is ${frame.scrollWidth}px wide in a ${frame.clientWidth}px frame`);
          }
          return out.slice(0, 6);
        }, { layout, width });

        // Drift: every row of every workspace open, with every fold.
        await check(`Drift: no horizontal overflow with every row open (${skin}, ${theme}, ${width}px)`, async (h, width) => {
          const out = [];
          const root = document.documentElement;
          for (const section of h.$$(".ws")) {
            const slug = section.getAttribute("data-ws");
            const p = h.driftPanel(slug);
            if (!p) continue;
            location.hash = `#${encodeURIComponent(slug)}/drift`;
            await h.waitFor(() => !p.hidden, `${slug} Drift to show`);
            p.querySelector(".dr-defs").open = true;
            for (const row of h.driftRows(slug)) row.open = true;
            for (const fold of h.$$(".lf > details", p)) fold.open = true;
            await new Promise((r) => setTimeout(r, 30));
            const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
            if (wide > width) out.push(`${slug}: page is ${wide}px wide in ${width}px`);
          }
          return out;
        }, width);
        // Modules: as a tree and flat, with each filter, in every workspace that has the tab.
        await check(`Modules: no horizontal overflow, tree or flat, any filter (${skin}, ${theme}, ${width}px)`, async (h, width) => {
          const out = [];
          const root = document.documentElement;
          for (const section of h.$$(".ws")) {
            const slug = section.getAttribute("data-ws");
            const p = section.querySelector('[data-panel="modules"]');
            if (!p) continue;
            location.hash = `#${encodeURIComponent(slug)}/modules`;
            await h.waitFor(() => !p.hidden, `${slug} Modules to show`);
            for (const view of ["tree", "flat"]) {
              p.querySelector(`[data-mv="${view}"]`).click();
              for (const f of h.$$("[data-mf-f]", p)) {
                f.click();
                await new Promise((r) => setTimeout(r, 10));
                const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
                if (wide > width) out.push(`${slug} ${view} ${f.getAttribute("data-mf-f")}: page is ${wide}px wide in ${width}px`);
              }
            }
            p.querySelector('[data-mv="tree"]').click();
            p.querySelector('[data-mf-f="all"]').click();
            // The table scrolls inside its own frame, which a keyboard can reach.
            const frame = p.querySelector(".mt-scroll");
            if (frame.scrollWidth > frame.clientWidth && frame.getAttribute("tabindex") !== "0") out.push(`${slug}: the table scrolls but its frame is not focusable`);
          }
          return out;
        }, width);
        if (shots && (width === 1440 || width === 390)) {
          // The tab with its banner, as a tree; flat; the Major filter on.
          const modulesShot = async (name, fn) => {
            await evaluate(fn, BIG);
            await new Promise((r) => setTimeout(r, 30));
            const { data } = await cdp("Page.captureScreenshot", { format: "png" });
            writeFileSync(join(shots, `${skin}-${theme}-${width}-modules-${name}.png`), Buffer.from(data, "base64"));
          };
          await modulesShot("tree", async (h, slug) => {
            location.hash = `#${encodeURIComponent(slug)}/modules`;
            await h.waitFor(() => !h.section(slug).querySelector('[data-panel="modules"]').hidden, "Modules");
            window.scrollTo(0, 0);
            return [];
          });
          await modulesShot("flat", (h, slug) => {
            const p = h.section(slug).querySelector('[data-panel="modules"]');
            p.querySelector('[data-mv="flat"]').click();
            p.querySelector(".mt-tools").scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            return [];
          });
          await modulesShot("major", (h, slug) => {
            const p = h.section(slug).querySelector('[data-panel="modules"]');
            p.querySelector('[data-mv="tree"]').click();
            p.querySelector('[data-mf-f="major"]').click();
            p.querySelector(".mt-tools").scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            return [];
          });
          await evaluate((h, slug) => (h.section(slug).querySelector('[data-panel="modules"] [data-mf-f="all"]').click(), []), BIG);
        }
        if (shots && (width === 1440 || width === 390)) {
          // The tab as it opens; a row with a line diff open; a filter on.
          const driftShot = async (name, fn) => {
            await evaluate(fn, BIG);
            await new Promise((r) => setTimeout(r, 30));
            const { data } = await cdp("Page.captureScreenshot", { format: "png" });
            writeFileSync(join(shots, `${skin}-${theme}-${width}-drift-${name}.png`), Buffer.from(data, "base64"));
          };
          await driftShot("top", async (h, slug) => {
            location.hash = `#${encodeURIComponent(slug)}/drift`;
            await h.waitFor(() => !h.driftPanel(slug).hidden, "Drift");
            h.driftPanel(slug).querySelector(".dr-defs").open = false;
            for (const row of h.driftRows(slug)) row.open = false;
            window.scrollTo(0, 0);
            return [];
          });
          await driftShot("diff", (h, slug) => {
            const row = h.driftRows(slug).find((r) => r.querySelector(".ldv"));
            row.open = true;
            row.scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            return [];
          });
          await driftShot("touched", (h, slug) => {
            for (const row of h.driftRows(slug)) row.open = false;
            h.driftPanel(slug).querySelector('[data-dr-f="touched"]').click();
            const row = h.driftRows(slug).find((r) => !r.hidden);
            row.open = true;
            h.driftPanel(slug).scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            return [];
          });
          await driftShot("defs", (h, slug) => {
            h.driftPanel(slug).querySelector('[data-dr-f="all"]').click();
            h.driftPanel(slug).querySelector(".dr-defs").open = true;
            h.driftPanel(slug).scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            return [];
          });
          // The `cut` outcome, on the page with the resource list cut short.
          await open("#cut-short/drift", "drift.html");
          await evaluate((h, { skin, theme }) => {
            const select = document.getElementById("skin-select");
            select.value = skin;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            if (document.documentElement.getAttribute("data-theme") !== theme) document.getElementById("theme-toggle").click();
            return [];
          }, { skin, theme });
          const { data } = await cdp("Page.captureScreenshot", { format: "png" });
          writeFileSync(join(shots, `${skin}-${theme}-${width}-drift-cut.png`), Buffer.from(data, "base64"));
        }
      }
    }
  }

  // A report drawn with sensitive values shown says so in the top bar, pinned
  // wherever the bar is; its marks and banner keep 4.5:1, in
  // every skin and theme, without widening the page. A masked report has none.
  await cdp("Emulation.setEmulatedMedia", { media: "", features: [] });
  await viewport(1440, false);
  await open();
  await check("a masked report has no unmasked banner or marks", (h) => {
    const out = [];
    if (document.documentElement.hasAttribute("data-sensitive")) out.push("the page says it is unmasked");
    const drawn = h.$$(".unmasked, .sens").length;
    if (drawn > 0) out.push(`${drawn} banner or marks drawn`);
    return out;
  });
  for (const width of [1440, 390]) {
    await viewport(width, false);
    for (const skin of ["terraform", "github", "aws"]) {
      for (const theme of ["light", "dark"]) {
        await cdp("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: theme }] });
        await open("#prod/changes", "unmasked.html");
        await evaluate((h, { skin, theme }) => {
          const select = document.getElementById("skin-select");
          select.value = skin;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          if (document.documentElement.getAttribute("data-theme") !== theme) document.getElementById("theme-toggle").click();
          return [];
        }, { skin, theme });
        await check(`unmasked: banner in view, values and marks readable, no overflow (${skin}, ${theme}, ${width}px)`, async (h, { skin, theme, width }) => {
          const out = [];
          const root = document.documentElement;
          if (root.getAttribute("data-skin") !== skin || root.getAttribute("data-theme") !== theme) out.push("skin or theme not applied");
          if (root.getAttribute("data-sensitive") !== "unmasked") out.push("the page does not say it is unmasked");
          const parse = (c) => {
            const p = /rgba?\(([^)]+)\)/.exec(c)[1].split(/[ ,/]+/).filter(Boolean).map(Number);
            return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
          };
          const over = (top, under) => {
            const a = top[3] + under[3] * (1 - top[3]);
            return [0, 1, 2].map((i) => (a === 0 ? 0 : (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a)).concat([a]);
          };
          const lum = (c) => {
            const v = c.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
            return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
          };
          const ratio = (el) => {
            const chain = [];
            for (let n = el; n; n = n.parentElement) chain.push(n);
            let bg = [255, 255, 255, 1];
            let owner = chain.length;
            for (let i = chain.length - 1; i >= 0; i--) {
              const b = parse(getComputedStyle(chain[i]).backgroundColor);
              if (b[3] > 0) {
                bg = over(b, bg);
                owner = i;
              }
            }
            const fg = parse(getComputedStyle(el).color);
            for (let k = 0; k < owner; k++) fg[3] *= Number(getComputedStyle(chain[k]).opacity);
            const [l1, l2] = [lum(over(fg, bg)), lum(bg)];
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          };

          const banner = document.querySelector(".topbar .unmasked");
          if (!banner || !h.visible(banner)) return [...out, "no banner in the top bar"];
          if (!banner.textContent.includes("This report shows sensitive values unmasked.")) out.push(`banner says ${JSON.stringify(banner.textContent.slice(0, 60))}`);
          for (const el of [banner, banner.querySelector("strong"), banner.querySelector(".sens")]) {
            const r = ratio(el);
            if (r < 4.5) out.push(`banner ${el.tagName.toLowerCase()}${el.className ? `.${el.className}` : ""} ${r.toFixed(2)}:1`);
          }

          // Every attribute row, every fold open: the widest the cards get.
          const section = h.section("prod");
          section.querySelector('[data-level="attributes"]')?.click();
          for (const fold of h.$$(".lf > details", section)) fold.open = true;
          await new Promise((r) => setTimeout(r, 30));
          const changes = h.panel("prod");
          for (const value of ["SECRET-create-password", "SECRET-update-new", "SECRET-map-new", "SECRET-list-new"]) {
            if (!changes.innerText.includes(value)) out.push(`${value} is not shown on Changes`);
          }
          // Long secrets are drawn whole, and nothing on the page copies one.
          for (const value of ["SECRETNewline11", "-tail-old", "-tail-new", "SECRET-policy-new", "SECRET-settings-new"]) {
            if (!changes.innerText.includes(value)) out.push(`${value} is not shown on Changes`);
          }
          // The one long value that is not secret is the `endpoint` output's.
          const copies = h.$$(".js-lv-copy").filter((b) => !b.closest(".od")?.querySelector(".od-name").textContent.endsWith("endpoint"));
          if (copies.length > 0) out.push(`${copies.length} Copy buttons on sensitive values`);
          const marks = h.$$(".sens", changes).filter((el) => h.visible(el));
          if (marks.length < 6) out.push(`only ${marks.length} sensitive marks shown on Changes`);
          for (const mark of marks) {
            const r = ratio(mark);
            if (r < 4.5) {
              out.push(`mark ${r.toFixed(2)}:1`);
              break;
            }
          }
          const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
          if (wide > width) out.push(`Changes: page is ${wide}px wide in ${width}px`);

          // The banner is the first thing on the page; where the top bar is
          // pinned (over 620px) it is still in view at the bottom of the page.
          window.scrollTo(0, 0);
          await new Promise((r) => setTimeout(r, 30));
          const first = banner.getBoundingClientRect();
          if (first.top < 0 || first.bottom > innerHeight || first.height === 0) out.push(`banner not in view on load: ${Math.round(first.top)}..${Math.round(first.bottom)}`);
          if (width > 620) {
            window.scrollTo(0, document.body.scrollHeight);
            await new Promise((r) => setTimeout(r, 30));
            const box = banner.getBoundingClientRect();
            if (box.top < 0 || box.bottom > innerHeight || box.height === 0) out.push(`banner out of view after scrolling: ${Math.round(box.top)}..${Math.round(box.bottom)}`);
          }
          // It must leave room for the page: the top bar holds under half the window.
          const bar = document.querySelector(".topbar").getBoundingClientRect();
          if (bar.height > innerHeight / 2) out.push(`top bar is ${Math.round(bar.height)}px of ${innerHeight}px`);

          // Outputs: a changed sensitive output shows its values, marked.
          location.hash = "#prod/outputs";
          const outputs = section.querySelector('[data-panel="outputs"]');
          await h.waitFor(() => !outputs.hidden, "Outputs to show");
          outputs.querySelector('[data-of="all"]')?.click();
          await new Promise((r) => setTimeout(r, 30));
          const row = h.$$("tr.or[data-sens]", outputs).find((r) => r.textContent.includes("db_password"));
          if (!row) out.push("no sensitive row for db_password on Outputs");
          else {
            if (!row.textContent.includes("SECRET-output-new")) out.push("db_password does not show its value");
            const mark = row.querySelector(".sens");
            if (!mark || !h.visible(mark)) out.push("db_password is not marked sensitive");
            else if (ratio(mark) < 4.5) out.push(`output mark ${ratio(mark).toFixed(2)}:1`);
          }
          // The object's detail, with a long secret in it, in both views.
          h.$$("tr.or[data-sens]", outputs).find((r) => r.textContent.includes("credentials"))?.querySelector("a")?.click();
          await new Promise((r) => setTimeout(r, 30));
          for (const view of ["structure", "raw"]) {
            outputs.querySelector(`[data-ov="${view}"]`).click();
            await new Promise((r) => setTimeout(r, 30));
            if (!outputs.innerText.includes("SECRET-object-new")) out.push(`credentials does not show its value in ${view}`);
          }
          const wideOutputs = Math.max(root.scrollWidth, document.body.scrollWidth);
          if (wideOutputs > width) out.push(`Outputs: page is ${wideOutputs}px wide in ${width}px`);
          return out;
        }, { skin, theme, width });
        if (shots) {
          await evaluate(() => (window.scrollTo(0, 0), []));
          const { data } = await cdp("Page.captureScreenshot", { format: "png" });
          writeFileSync(join(shots, `${skin}-${theme}-${width}-unmasked.png`), Buffer.from(data, "base64"));
        }
      }
    }
  }

  await cdp("Emulation.setEmulatedMedia", { media: "", features: [] });

  /* ---------- without the script ---------- */

  // Switched off, or refused by a policy: everything is there to read, and
  // nothing that only the script can work.
  const unscripted = (h) => {
    const out = [];
    const note = h.$$("main > .ns");
    if (note.length !== 1 || !h.visible(note[0]) || !note[0].textContent.includes("script did not run")) out.push("no note says so");
    if (h.$$(".ws").length < 3) out.push("the page has too few workspaces to tell");
    for (const el of h.$$(".ws, .stats, [role=tabpanel]")) if (!h.visible(el)) out.push(`not shown: ${el.id || el.className}`);
    for (const ws of h.$$(".ws")) {
      const tabs = h.$$('[role="tab"]', ws);
      h.$$('[role="tabpanel"]', ws).forEach((p, i) => {
        const own = p.previousElementSibling.matches(".ns-h") ? p.previousElementSibling : null;
        const head = own ?? p.querySelector("h2");
        if (!head || !h.visible(head)) out.push(`${p.id}: no heading`);
        else if (own && own.textContent !== tabs[i].textContent.replace(/ (\d+)$/, " ($1)")) out.push(`${p.id}: headed ${own.textContent}`);
      });
    }
    for (const el of h.$$(".grp-mod > summary")) if (!h.visible(el)) out.push("a module's line is not shown");
    for (const d of h.$$("details")) d.open = true;
    for (const el of h.$$(".res > summary, .res .dl-rep")) if (!h.visible(el)) out.push(`not shown: ${el.parentElement.id || el.textContent.slice(0, 60)}`);
    if (h.$$(".rep-note").some((el) => h.visible(el))) out.push("a card says it folded rows");
    for (const el of h.$$("button, select, input")) if (h.visible(el)) out.push(`dead control: ${el.outerHTML.slice(0, 80)}`);
    if (document.documentElement.scrollWidth > innerWidth) out.push(`${document.documentElement.scrollWidth - innerWidth}px wider than the window`);
    // As wide as it may be: the hidden sidebar keeps no column.
    const main = document.querySelector("main");
    const room = Math.min(document.querySelector(".app").clientWidth, parseFloat(getComputedStyle(main).maxWidth) || Infinity);
    if (Math.abs(main.offsetWidth - room) > 1) out.push(`the plan is ${main.offsetWidth}px wide where ${room}px are free`);
    if (h.$$(".rep-hint").some((el) => el.innerText.includes("Fold repeated changes"))) out.push("the Repeated changes card names a control that is not there");
    return [...new Set(out)];
  };
  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  for (const width of [1440, 390]) {
    await viewport(width, false);
    await open(`#${SMALL}/outputs`);
    await check(`no script: with scripts off the whole plan shows and no dead control, at ${width}px`, unscripted);
  }
  await cdp("Emulation.setScriptExecutionDisabled", { value: false });

  await viewport(1440);
  // The policies below are there to refuse something, so Chrome reports it.
  const quiet = problems.length;
  await open("", "refused.html");
  await check("no script: refused by a policy, the same", unscripted);
  await open("", "bare.html");
  await check("no script: with the stylesheet refused as well, every section still shows", (h) => {
    const out = [];
    if (getComputedStyle(document.querySelector(".topbar")).display === "flex") out.push("the stylesheet was applied");
    for (const el of h.$$("main > .ns, .ws, [role=tabpanel]")) if (!h.visible(el)) out.push(`not shown: ${el.id || el.className}`);
    return out;
  });
  const refusals = problems.splice(quiet);
  const other = refusals.filter((text) => !/Content Security Policy|CSP violation/.test(text));
  await check("no script: the two policies did refuse, and nothing else went wrong", (h, [n, other]) => (n === 0 ? ["nothing was refused"] : other), [refusals.length, other]);

  // While an ordinary report loads, none of that flashes by.
  const loadedSlowly = nextEvent("Page.loadEventFired");
  await cdp("Page.navigate", { url: `${base}slow.html?load=${++loads}` });
  await check("no script: nothing of it shows before the script had its turn", async (h) => {
    await h.waitFor(() => document.querySelector("footer"), "the page up to its script");
    return h.$$(".ns, .ws").filter((el) => h.visible(el)).map((el) => `shown: ${el.outerHTML.slice(0, 80)}`);
  });
  sendRest();
  await loadedSlowly;
  await check("no script: nor once it ran, and one workspace on its first tab is left", (h) => {
    const out = h.$$(".ns").filter((el) => h.visible(el)).map((el) => `shown: ${el.outerHTML.slice(0, 80)}`);
    const open = h.$$(".ws, [role=tabpanel]").filter((el) => h.visible(el)).map((el) => el.getAttribute("data-panel") ?? "ws");
    if (open.join() !== "ws,changes") out.push(`open: ${open.join()}`);
    for (const ws of h.$$(".ws")) if (h.$$('[role="tabpanel"]:not([hidden])', ws).length !== 1) out.push(`${ws.getAttribute("data-ws")}: not one panel`);
    return out;
  });

  // A script that fails once it has folded the page still leaves a page that
  // works as far as it got, not one that says the whole plan is below.
  const [far] = await evaluate((h, slug) => [h.$$(`.ws[data-ws="${slug}"] [data-panel="changes"] .res`).at(-1).id], BIG);
  const beforeFailure = problems.length;
  await open(`#${BIG}/changes/${encodeURIComponent(far)}`, "broken.html");
  await check("no script: one that fails after it opened a link leaves that workspace, its tabs and no note", (h, [slug, id]) => {
    const out = h.$$(".ns").filter((el) => h.visible(el)).map((el) => `shown: ${el.outerHTML.slice(0, 80)}`);
    const open = h.$$(".ws, [role=tabpanel]").filter((el) => h.visible(el)).map((el) => el.getAttribute("data-panel") ?? el.getAttribute("data-ws"));
    if (open.join() !== `${slug},changes`) out.push(`open: ${open.join()}`);
    if (!h.$$(`.ws[data-ws="${slug}"] [role="tab"]`).every((el) => h.visible(el))) out.push("its tabs are not shown");
    if (!h.visible(document.getElementById(id))) out.push("the linked card is not shown");
    if (!(window.scrolledTo > 0)) out.push(`scrolled to ${window.scrolledTo} by the end of the script`);
    return out;
  }, [BIG, far]);
  const injected = problems.splice(beforeFailure);
  await check("no script: it failed where it was made to, and nowhere else", (h, seen) => (seen.length === 1 && seen[0].includes("injected") ? [] : [`problems: ${seen.join(" | ") || "none"}`]), injected);

  /* ---------- the browser bundle, in a Web Worker ---------- */

  await viewport(1440);
  await open("", "host.html");
  requests.length = 0;
  const fixture = (name) => join(ROOT, "fixtures", name);
  const untimed = (html) => html.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "<time>");
  const jobs = [
    ...readdirSync(join(ROOT, "fixtures")).filter((name) => name.startsWith("plan-")).map((plan) => ({ plan })),
    // Last, because its page is the one opened below: the Modules tab has a stylesheet and script of its own.
    { plan: "plan-multi-provider.json", modules: "modules-multi-provider.json", base: "modules-multi-provider-base.json" },
  ];
  for (const { plan, modules, base: baseModules } of jobs) {
    const out = join(ROOT, ".preview", "cli.html");
    const flags = modules ? ["--modules", fixture(modules), "--base-modules", fixture(baseModules)] : [];
    execFileSync(process.execPath, ["bin/tf-diff-viz.mjs", `prod=${fixture(plan)}`, ...flags, "-q", "-o", out], { cwd: ROOT, stdio: "ignore" });
    const options = {
      label: "prod",
      directory: "fixtures",
      ...(modules ? { modules: readFileSync(fixture(modules), "utf8"), baseModules: readFileSync(fixture(baseModules), "utf8") } : {}),
    };
    const answer = await evaluate(
      (h, job) =>
        new Promise((resolve) => {
          const worker = new Worker("worker.mjs", { type: "module" });
          const done = (value) => (worker.terminate(), resolve(value));
          worker.onmessage = (event) => done(event.data);
          worker.onerror = (event) => done({ error: event.message || "the worker did not load" });
          setTimeout(() => done({ error: "no answer from the worker" }), 10_000);
          worker.postMessage(job);
        }),
      { plan: readFileSync(fixture(plan), "utf8"), options },
    );
    rendered = answer.html ?? "";
    const failures = [];
    if (answer.html === undefined) failures.push(answer.error ?? String(answer));
    else if (untimed(rendered) !== untimed(readFileSync(out, "utf8"))) failures.push("not the page the CLI writes");
    if (answer.dom) failures.push("ran with a DOM, not in a worker");
    const name = `Web Worker: draws ${plan}${modules ? ` with ${modules}` : ""} as the CLI does`;
    results.push({ name, failures });
    console.log(`${failures.length === 0 ? "ok  " : "FAIL"} ${name}${failures.length ? `\n       ${failures.join("\n       ")}` : ""}`);
  }
  const extra = [...new Set(requests)].filter((path) => path !== "/worker.mjs" && path !== "/renderer.mjs");
  await check("Web Worker: requests nothing but its own two scripts", (h, extra) => extra, extra);

  // A page whose policy did not name its own stylesheet and script would be unstyled and inert.
  await open("", "rendered.html");
  await check("Web Worker: the page it draws is styled and runs", async (h) => {
    const out = [];
    if (getComputedStyle(document.querySelector(".topbar")).display !== "flex") out.push("the stylesheet is not applied");
    const root = document.documentElement;
    const before = root.getAttribute("data-theme");
    document.getElementById("theme-toggle").click();
    if (root.getAttribute("data-theme") === before) out.push("the theme button does nothing");
    document.querySelector('[data-tab="modules"]').click();
    if (h.section("prod").querySelector('[data-panel="modules"]').hidden) out.push("the Modules tab does not open");
    return out;
  });

  /* ---------- a report in a sandboxed frame ---------- */

  // The frame has an opaque origin: no storage, and from srcdoc no address
  // that can be written either. It takes the policy of the page around it.
  await cdp("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  async function openFrame(html, how) {
    await open("", "frames.html");
    const attached = [];
    const contexts = [];
    const listener = (msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === "Target.attachedToTarget" && msg.params.targetInfo.type === "iframe") attached.push(msg.params.sessionId);
      if (msg.method === "Runtime.executionContextCreated") contexts.push(msg.params.context.id);
    };
    listeners.add(listener);
    await evaluate(
      (h, { html, how }) =>
        new Promise((resolve) => {
          const frame = document.createElement("iframe");
          frame.setAttribute("sandbox", "allow-scripts allow-modals");
          frame.width = 1300;
          frame.height = 800;
          frame.onload = () => resolve([]);
          if (how === "srcdoc") frame.srcdoc = html;
          else frame.src = URL.createObjectURL(new Blob([html], { type: "text/html" }));
          document.body.append(frame);
        }),
      { html, how },
    );
    listeners.delete(listener);
    const own = attached.at(-1);
    if (!own) return { contextId: contexts.at(-1) };
    frameSessions.add(own);
    for (const domain of ["Page", "Runtime", "Log"]) await send(`${domain}.enable`, {}, own);
    return { sessionId: own };
  }

  const framed = readFileSync(fixture("plan-mixed.json"), "utf8");
  await open("", "frames.html");
  await check("the page around the frames: its policy lets the worker run", (h, plan) =>
    new Promise((resolve) => {
      const worker = new Worker("worker.mjs", { type: "module" });
      const done = (failures) => (worker.terminate(), resolve(failures));
      worker.onmessage = ({ data }) => done(data.html ? [] : [data.error]);
      worker.onerror = (event) => done([event.message || "the worker did not load"]);
      setTimeout(() => done(["no answer from the worker"]), 10_000);
      worker.postMessage({ plan });
    }), framed);
  for (const how of ["srcdoc", "blob:"]) {
    for (const modules of [undefined, readFileSync(fixture("modules-multi-provider.json"), "utf8")]) {
      const where = `sandboxed ${how} frame${modules ? ", with Modules" : ""}`;
      const frame = await openFrame(renderPlan(framed, { label: "prod", modules }), how);

      await check(`${where}: the page's policy lets the report's style and script in`, () => {
        const out = [];
        if (window.parent === window) out.push("not in the frame");
        if (window.origin !== "null") out.push(`origin ${window.origin}`);
        if (getComputedStyle(document.querySelector(".topbar")).display !== "flex") out.push("the stylesheet is not applied");
        if (!document.querySelector(".stats button")) out.push("the script did not run");
        return out;
      }, null, frame);

      await check(`${where}: a count, "/" and an output work from another tab`, (h) => {
        const out = [];
        const section = h.section("prod");
        const tab = (name) => section.querySelector(`[role="tab"][data-tab="${name}"]`);
        const shown = () => section.querySelector('[role="tab"][aria-selected="true"]').getAttribute("data-tab");

        tab("outputs").click();
        h.chip("prod", "delete").click();
        const cards = h.$$(".res", h.panel("prod")).filter((c) => !c.hidden);
        if (shown() !== "changes") out.push("the count did not open Changes");
        if (cards.length === 0 || cards.some((c) => c.getAttribute("data-action") !== "delete")) out.push("the count did not filter");
        h.chip("prod", "delete").click();

        tab("outputs").click();
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
        if (shown() !== "changes" || document.activeElement !== h.panel("prod").querySelector(".search")) out.push('"/" did not focus the filter');
        document.activeElement.blur();

        tab("outputs").click();
        section.querySelector(".or-link").click();
        if (!document.activeElement.classList.contains("od-name")) out.push("following an output did not focus its detail");
        return out;
      }, null, frame);

      await check(`${where}: links inside the page go where they say, twice over`, async (h) => {
        const out = [];
        const section = h.section("prod");
        const before = window.location.href.split("#")[0];
        for (const [name, pick] of [
          ["risk banner", () => section.querySelector(".risk-link")],
          ["outline", () => document.querySelector(".outline .ol-link")],
        ]) {
          const link = pick();
          if (!link) {
            out.push(`no ${name} link`);
            continue;
          }
          const id = link.getAttribute("data-target") ?? decodeURIComponent(link.getAttribute("href").split("/").pop());
          for (const turn of ["first", "second"]) {
            section.querySelector('[role="tab"][data-tab="outputs"]').click();
            link.click();
            const there = () => !h.panel("prod").hidden && h.visible(document.getElementById(id)) && h.ancestorsOpen(document.getElementById(id), section);
            await h.waitFor(there, `the ${name} link, ${turn} time`);
          }
        }
        if (window.location.href.split("#")[0] !== before) out.push(`the frame went to ${window.location.href}`);
        return out;
      }, null, frame);

      confirms = [];
      await check(`${where}: marking the plan asks first`, (h) => {
        const out = [];
        document.querySelector(".rv-box .js-rv-plan").click();
        if (h.reviewed(h.panel("prod")).length !== h.$$(".res", h.panel("prod")).length) out.push("the plan is not marked");
        return out;
      }, null, frame);
      if (confirms.length !== 1) problems.push(`${where}: ${confirms.length} confirms, not one`);
      confirms = null;
    }
  }

  results.push({ name: "no console, CSP or script errors", failures: problems });
  console.log(`${problems.length === 0 ? "ok  " : "FAIL"} no console, CSP or script errors${problems.length ? `\n       ${problems.slice(0, 8).join("\n       ")}` : ""}`);
} finally {
  clearTimeout(watchdog);
  socket.close();
  await cleanup();
}

const failed = results.filter((r) => r.failures.length > 0).length;
console.log(`browser-check: ${results.length - failed} passed, ${failed} failed (${chrome})`);
process.exit(failed === 0 ? 0 : 1);
