/**
 * Dev helper: check the HTML report's client behaviour in a real browser.
 *
 * Renders a fresh `.preview/index.html`, serves it on 127.0.0.1 and drives the
 * locally installed Chrome over the DevTools protocol: grouping, folding,
 * filtering, the outline, the risk banner, the skip link, deep links, console
 * and CSP errors, and horizontal overflow per skin and theme. Node built-ins
 * only. Chrome comes from `CHROME_BIN` or the usual macOS/Linux paths; with
 * none installed the check is skipped and exits 0, which is why it is not part
 * of `npm run all` or CI.
 *
 *   npm run browser-check
 *   BROWSER_CHECK_SHOTS=/tmp/shots npm run browser-check   # also save screenshots
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

const server = createServer((req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  if (path === "/" || path === "/index.html") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page);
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
listeners.add((msg) => {
  if (msg.sessionId !== sessionId) return;
  const p = msg.params;
  if (msg.method === "Runtime.exceptionThrown") problems.push(`exception: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
  if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning", "assert"].includes(p.type)) {
    problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(" ")}`);
  }
  if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(p.entry.level)) problems.push(`${p.entry.source}: ${p.entry.text}`);
});
await cdp("Page.enable");
await cdp("Page.bringToFront");
await cdp("Runtime.enable");
await cdp("Log.enable");
await cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: `document.addEventListener("securitypolicyviolation", (e) => console.error("CSP violation: " + e.violatedDirective));`,
});

async function viewport(width) {
  await cdp("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
}

let loads = 0;
async function open(hash = "") {
  const loaded = nextEvent("Page.loadEventFired");
  // A fresh query string each time, so a hash-only change is still a full load.
  await cdp("Page.navigate", { url: `${base}?load=${++loads}${hash}` });
  await loaded;
}

async function key(name, code, keyCode, text) {
  const extra = text ? { text } : {};
  await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: keyCode, ...extra });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode });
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
  return { $$, section, panel, shown, risky, input, escape, waitFor, ancestorsOpen, emptyGroupsHidden };
}

/** Run `fn(h, arg)` in the page; it returns a list of failures. */
async function evaluate(fn, arg) {
  const expression = `(async () => (${fn})((${helpers})(), ${JSON.stringify(arg ?? null)}))()`;
  const { result, exceptionDetails } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) return [exceptionDetails.exception?.description ?? exceptionDetails.text];
  return result.value;
}

const results = [];
async function check(name, fn, arg) {
  let failures;
  try {
    failures = await evaluate(fn, arg);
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
      }
    }
    panel.querySelector('[data-group="module"]').click();
    const expand = panel.querySelector(".js-expand");
    if (expand.textContent !== "Collapse all") out.push(`expand button reads ${expand.textContent} at attributes level`);
    expand.click();
    if (h.$$(".grp, .res", panel).some((d) => d.open)) out.push("Collapse all left a fold open");
    return out;
  }, BIG);

  await open();
  await check("search and pills hide empty groups", (h, slug) => {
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
    for (const mode of ["module", "type"]) {
      panel.querySelector(`[data-group="${mode}"]`).click();
      for (const pill of h.$$(".pill", panel)) {
        const action = pill.getAttribute("data-filter");
        pill.click();
        const n = Number(pill.querySelector(".n").textContent);
        if (pill.getAttribute("aria-pressed") !== "true") out.push(`${mode}/${action}: pill not pressed`);
        if (visible().length !== n || visible().some((c) => c.getAttribute("data-action") !== action)) out.push(`${mode}/${action}: ${visible().length} shown, pill says ${n}`);
        if (!h.emptyGroupsHidden(panel)) out.push(`${mode}/${action}: group visibility`);
        pill.click();
      }
      if (visible().length !== cards.length) out.push(`${mode}: pills did not reset`);
    }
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
    for (const link of h.$$(".risk-link", section)) {
      const card = document.getElementById(decodeURIComponent(link.getAttribute("href").split("/").pop()));
      link.click();
      await h.waitFor(() => card.open && h.ancestorsOpen(card, panel), `${card.id} to open`);
      if (location.hash !== link.getAttribute("href")) out.push(`hash ${location.hash}`);
    }
    return out;
  }, BIG);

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
    const pill = h.$$(".pill", panel).find((p) => !h.$$(".res", document.getElementById(links[0].getAttribute("data-target"))).some((c) => c.getAttribute("data-action") === p.getAttribute("data-filter")));
    if (pill) {
      pill.click();
      follow(links[0], "filtered view");
      if (h.section(slug).getAttribute("data-filter") !== "all") out.push("filtered view: filter kept while it hides the target");
    }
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
  await check("repeated changes: fold toggle, List, pills and Clear", (h, slug) => {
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

        // A pill narrows the listed resources by action and keeps the list.
        const action = visible()[0].getAttribute("data-action");
        const pill = panel.querySelector(`.pill[data-filter="${action}"]`);
        pill.click();
        const both = cards.filter((c) => has(c) && c.getAttribute("data-action") === action).length;
        if (visible().length !== both || active.hidden) out.push(`${where}: pill ${action} shows ${visible().length}, want ${both}`);
        // List again takes the change out and keeps the pill.
        list.click();
        if (section.getAttribute("data-filter") !== action || !active.hidden || list.getAttribute("aria-pressed") !== "false") out.push(`${where}: second List click left ${section.getAttribute("data-filter")}`);
        pill.click();
        // Clear, from the toolbar, drops the list alone.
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

  // Overflow, per skin and theme, at both widths, with every workspace fully expanded.
  const shots = process.env.BROWSER_CHECK_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  for (const width of [1440, 390]) {
    await viewport(width);
    for (const skin of ["terraform", "github", "aws"]) {
      for (const theme of ["light", "dark"]) {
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
        await check(`no horizontal overflow (${skin}, ${theme}, ${width}px)`, async (h, { skin, theme }) => {
          const out = [];
          const root = document.documentElement;
          if (root.getAttribute("data-skin") !== skin || root.getAttribute("data-theme") !== theme) out.push("skin or theme not applied");
          for (const section of h.$$(".ws")) {
            location.hash = `#${encodeURIComponent(section.getAttribute("data-ws"))}/changes`;
            await h.waitFor(() => h.shown(section), `${section.getAttribute("data-ws")} to show`);
            section.querySelector('[data-level="attributes"]')?.click();
            const wide = Math.max(root.scrollWidth, document.body.scrollWidth);
            if (wide > innerWidth) out.push(`${section.getAttribute("data-ws")}: page is ${wide}px wide in ${innerWidth}px`);
          }
          return out;
        }, { skin, theme });
      }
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
