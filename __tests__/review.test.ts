import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlan } from "../src/core/parse";
import { CLIENT_SCRIPT, CLIENT_SOURCE } from "../src/core/render/client";
import { renderHtml } from "../src/core/render/html";
import { REVIEW_PREFIX, reviewKey } from "../src/core/render/review";
import { SKINS, skinPalette } from "../src/core/render/skins";
import { addCounts, emptyCounts, type AggregateReport, type ReportMeta, type WorkspaceReport } from "../src/core/types";
import { sanitizeWorkspaceReport } from "../src/core/validate";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

function aggregate(workspaces: WorkspaceReport[], meta: ReportMeta = {}): AggregateReport {
  return {
    schema: 1,
    generatedAt: "2026-09-08T10:00:00.000Z",
    workspaces,
    counts: workspaces.reduce((acc, ws) => addCounts(acc, ws.counts), emptyCounts()),
    meta,
  };
}

const mixed = (label = "dev") => parsePlan(fixture("plan-mixed.json"), { label });
const none = () => parsePlan(fixture("plan-no-changes.json"), { label: "idle" });
const count = (text: string, needle: string) => text.split(needle).length - 1;
const keys = (html: string) => [...html.matchAll(/data-rv-key="([^"]*)"/g)].map((m) => m[1]);
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Address → card fingerprint, for one workspace of a rendered page. */
function fingerprints(html: string, slug: string): Map<string, string> {
  const start = html.indexOf(`<section class="ws" data-ws="${slug}"`);
  const section = html.slice(start, html.indexOf("</section>", start));
  const out = new Map<string, string>();
  for (const card of section.split('<details class="res ').slice(1)) {
    const fp = /^[^>]* data-rv="([^"]*)"/.exec(card)?.[1];
    const address = /aria-label="Reviewed: ([^"]*)"/.exec(card)?.[1];
    if (fp !== undefined && address !== undefined) out.set(address, fp);
  }
  return out;
}

/** A client function, with the review constants it may read. */
function clientFn<T>(name: string): T {
  const take = (fn: string) =>
    new RegExp(`\\n {2}function ${fn}\\([^)]*\\) \\{[\\s\\S]*?\\n {2}\\}\\n`).exec(CLIENT_SOURCE)?.[0] ?? "";
  const vars = [...CLIENT_SOURCE.matchAll(/^ {2}var REVIEW_MAX_[A-Z]+ = [^\n]+$/gm)].map((m) => `${m[0]}\n`).join("");
  const body = take(name);
  expect(body).not.toBe("");
  return new Function(`${vars}${body}; return ${name};`)() as T;
}

describe("reviewKey", () => {
  const content = () => "panel";

  it("uses repo and sha when both are well formed", () => {
    expect(reviewKey({ repo: "acme/infra", sha: "ABCDEF1234567" }, "dev", content)).toBe(
      `${REVIEW_PREFIX}acme/infra:abcdef1234567:dev`,
    );
  });

  it("falls back to a digest of the content without both", () => {
    const a = reviewKey({ repo: "acme/infra" }, "dev", () => "one");
    const b = reviewKey({}, "dev", () => "two");
    expect(a).toMatch(new RegExp(`^${REVIEW_PREFIX}~:~[0-9a-f]{16}:dev$`));
    expect(a).not.toBe(b);
    expect(reviewKey({}, "dev", () => "one")).toBe(a);
  });

  it("never lets a hostile part add a separator or leave the alphabet", () => {
    const hostile = ["a:b/c", "acme/infra:x", "../../x", "<script>/x", "a/b\nc", "x".repeat(101) + "/y"];
    for (const repo of hostile) {
      const key = reviewKey({ repo, sha: "abcdef1" }, "dev", content);
      expect(key.startsWith(`${REVIEW_PREFIX}~:~`)).toBe(true);
    }
    for (const sha of ["xyz1234", "abc", "a".repeat(65), "abcdef1:dev"]) {
      expect(reviewKey({ repo: "acme/infra", sha }, "dev", content).startsWith(`${REVIEW_PREFIX}~:~`)).toBe(true);
    }
    for (const slug of ["a:b", "", "x".repeat(101), "a b", "é"]) {
      const key = reviewKey({ repo: "acme/infra", sha: "abcdef1" }, slug, content);
      expect(key).toMatch(new RegExp(`^${REVIEW_PREFIX}acme/infra:abcdef1:~[0-9a-f]{16}$`));
    }
  });

  it("only calls for the content when it needs it", () => {
    let calls = 0;
    reviewKey({ repo: "acme/infra", sha: "abcdef1" }, "dev", () => String(++calls));
    expect(calls).toBe(0);
    reviewKey({}, "dev", () => String(++calls));
    expect(calls).toBe(1);
  });
});

describe("review markup", () => {
  it("gives every Changes card a Reviewed box naming its address, and nothing else one", () => {
    const ws = mixed();
    const html = renderHtml(aggregate([ws]));
    const boxes = [...html.matchAll(/<label class="rvl" title="Reviewed"><input type="checkbox" aria-label="Reviewed: ([^"]*)"><\/label>/g)];
    expect(boxes.length).toBe(ws.resources.length);
    expect(boxes.map((m) => m[1]).sort()).toEqual(ws.resources.map((r) => r.address.replace(/"/g, "&quot;")).sort());
    // Drift and data reads are not reviewed.
    const drift = html.slice(html.indexOf('data-panel="drift"'));
    expect(drift.slice(0, drift.indexOf('role="tabpanel"', 1))).not.toContain('class="rvl"');
  });

  it("counts every group and outline node, from zero", () => {
    const ws = mixed();
    const html = renderHtml(aggregate([ws]));
    const groups = count(html, '<summary class="grp-sum">');
    expect(count(html, '<span class="rv-n rv-ui">0 of ')).toBe(groups);
    expect(count(html, 'class="icon-btn rv-tog rv-mod rv-ui"')).toBe(count(html, '<details class="grp grp-mod"'));
    expect(count(html, '<span class="ol-rv rv-ui">0')).toBe(count(html, 'class="ol-link"'));
    expect(html).toContain(`<b class="rv-d">0</b> of ${ws.resources.length} reviewed`);
    expect(html).toContain(`<progress class="rv-bar" max="${ws.resources.length}" value="0" aria-label="Review progress"></progress>`);
  });

  it("asks to confirm only where there is a destroy or replace", () => {
    const html = renderHtml(aggregate([mixed()]));
    const risky = mixed().resources.filter((r) => r.action === "delete" || r.action === "replace").length;
    expect(risky).toBeGreaterThan(0);
    expect(html).toContain(`(<span class="rv-dn">${risky}</span> now)`);
    expect(html).toContain('class="icon-btn js-rv-risky"');
  });

  it("leaves a workspace without changes alone, and the whole page when no workspace has any", () => {
    const one = renderHtml(aggregate([mixed(), none()]));
    expect(keys(one).length).toBe(1);
    expect(count(one, 'class="rv-box rv-ui"')).toBe(1);
    expect(count(one, 'class="rv-head rv-ui"')).toBe(1);

    const idle = renderHtml(aggregate([none()]));
    expect(keys(idle)).toEqual([]);
    // The markup only: the stylesheet and the script name these classes whatever the plan.
    const markup = idle.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, "");
    for (const marker of ["rv-ui", "rvl", "js-keys", "rv-live"]) expect(markup).not.toContain(marker);
  });

  it("draws the shortcut legend and its switch once, after every workspace", () => {
    const html = renderHtml(aggregate([mixed("a"), mixed("b")]));
    expect(count(html, '<details class="keys kb-ui" open>')).toBe(1);
    expect(count(html, 'class="js-keys"')).toBe(1);
    expect(count(html, 'role="status"></div>')).toBeGreaterThanOrEqual(1);
    expect(html.indexOf('class="keys kb-ui"')).toBeGreaterThan(html.lastIndexOf('<section class="ws"'));
    expect(html.indexOf('class="keys kb-ui"')).toBeLessThan(html.indexOf("</main>"));
  });

  it("keys each workspace on its own, and on the plan when the metadata cannot say which", () => {
    const html = renderHtml(aggregate([mixed("a"), mixed("b")], { repo: "acme/infra", sha: "abcdef1" }));
    expect(keys(html)).toEqual([`${REVIEW_PREFIX}acme/infra:abcdef1:a`, `${REVIEW_PREFIX}acme/infra:abcdef1:b`]);

    const bare = keys(renderHtml(aggregate([mixed("a")])));
    const other = keys(renderHtml(aggregate([parsePlan(fixture("plan-multi-provider.json"), { label: "a" })])));
    expect(bare[0]).toMatch(new RegExp(`^${REVIEW_PREFIX}~:~[0-9a-f]{16}:a$`));
    expect(other[0]).not.toBe(bare[0]);
    // The same plan rendered again gets the same key.
    expect(keys(renderHtml(aggregate([mixed("a")])))).toEqual(bare);
  });

  it("keeps hostile metadata and labels out of the key", () => {
    const model = JSON.parse(JSON.stringify(mixed()));
    model.label = 'x"><script>alert(1)</script>:';
    model.slug = 'x"><b>:y';
    const ws = sanitizeWorkspaceReport(model);
    const html = renderHtml(aggregate([ws], { repo: 'a/b"><i>', sha: "abcdef1" }));
    for (const key of keys(html)) expect(key).toMatch(/^tf-diff-viz:review:[A-Za-z0-9_./~-]+:[~0-9a-f]+:[A-Za-z0-9._~-]+$/);
  });
});

describe("review client and theme", () => {
  it("embeds the storage prefix the server keys under", () => {
    expect(CLIENT_SCRIPT).toContain(`var REVIEW_PREFIX = ${JSON.stringify(REVIEW_PREFIX)};`);
  });

  it("never builds markup or selectors from storage", () => {
    const review = CLIENT_SCRIPT.slice(CLIENT_SCRIPT.indexOf("var REVIEW_PREFIX"), CLIENT_SCRIPT.indexOf("function openFromHash"));
    expect(review).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
    expect(review).not.toMatch(/querySelector(All)?\([^)"]*\+/);
  });

  it("gives every skin and mode the review colours", () => {
    for (const skin of SKINS) {
      for (const mode of ["light", "dark"] as const) {
        expect(skinPalette(skin, mode).ok).toMatch(/^#[0-9a-f]{6}$/);
        expect(skinPalette(skin, mode)["ok-bg"]).toBeTruthy();
      }
    }
  });
});

describe("card fingerprints", () => {
  const target = (ws: WorkspaceReport) => ws.resources.find((r) => r.action === "update" && r.attrs.length > 1)!;
  const fpOf = (ws: WorkspaceReport, address: string, report = aggregate([ws])) =>
    fingerprints(renderHtml(report), ws.slug).get(address.replace(/"/g, "&quot;"));
  const changed = (edit: (ws: WorkspaceReport) => void) => {
    const ws = clone(mixed());
    edit(ws);
    return sanitizeWorkspaceReport(ws);
  };

  it("gives every Changes card a short hex digest of its own, and no other card one", () => {
    const ws = mixed();
    const html = renderHtml(aggregate([ws]));
    const fps = [...fingerprints(html, ws.slug).values()];
    expect(fps.length).toBe(ws.resources.length);
    for (const fp of fps) expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(new Set(fps).size).toBe(fps.length);
    expect(count(html, " data-rv=")).toBe(ws.resources.length);
  });

  it("stays the same across renders, versions, themes, aggregates and fold state", () => {
    const ws = mixed("a");
    const base = fingerprints(renderHtml(aggregate([ws])), "a");
    const later = { ...aggregate([clone(ws)]), generatedAt: "2031-01-01T00:00:00.000Z" };
    later.workspaces[0]!.generatedAt = "2031-01-01T00:00:00.000Z";
    expect(fingerprints(renderHtml(later, { version: "9.9.9", theme: "aws", title: "x" }), "a")).toEqual(base);
    expect(fingerprints(renderHtml(aggregate([mixed("b"), parsePlan(fixture("plan-long-values.json"), { label: "c" }), ws])), "a")).toEqual(base);
    expect(fingerprints(renderHtml(aggregate([ws], { repo: "acme/infra", sha: "abcdef1" })), "a")).toEqual(base);
  });

  it("changes with what the reader reviews on the card", () => {
    const ws = mixed();
    const res = target(ws);
    const at = ws.resources.indexOf(res);
    const before = fpOf(ws, res.address);
    expect(before).toBeDefined();
    const edits: Array<(w: WorkspaceReport) => void> = [
      (w) => { w.resources[at]!.action = "delete"; },
      (w) => { w.resources[at]!.attrs[0]!.after = "something else"; },
      (w) => { w.resources[at]!.attrs[0]!.afterSensitive = !w.resources[at]!.attrs[0]!.afterSensitive; },
      (w) => { w.resources[at]!.attrs[0]!.forcesReplacement = !w.resources[at]!.attrs[0]!.forcesReplacement; },
      (w) => { w.resources[at]!.unchangedCount += 1; },
      (w) => {
        w.resources[at]!.attrs.push({
          path: "zz_added", segments: ["zz_added"], kind: "add", before: undefined, after: "x",
          beforeSensitive: false, afterSensitive: false, unknown: false, forcesReplacement: false,
        });
      },
    ];
    for (const edit of edits) expect(fpOf(changed(edit), res.address)).not.toBe(before);
  });

  it("ignores other resources, including the folding they cause", () => {
    const ws = mixed();
    const res = target(ws);
    const before = fpOf(ws, res.address);
    const others = changed((w) => {
      for (const other of w.resources) if (other.address !== res.address && other.attrs[0]) other.attrs[0].after = "moved on";
    });
    expect(fpOf(others, res.address)).toBe(before);
    // Five copies make every row of it a repeated change, folded by default.
    const repeated = changed((w) => {
      const copy = w.resources.find((r) => r.address === res.address)!;
      for (let i = 0; i < 5; i++) w.resources.push({ ...clone(copy), address: `${copy.address}_copy${i}`, name: `${copy.name}_copy${i}` });
    });
    const html = renderHtml(aggregate([repeated]));
    expect(html).toContain("only repeated changes");
    expect(fingerprints(html, repeated.slug).get(res.address)).toBe(before);
  });
});

describe("review client logic", () => {
  const marksValue = clientFn<(ids: string[], now: number) => string>("marksValue");
  const writeTime = clientFn<(raw: unknown) => number>("writeTime");
  const marksIn = clientFn<(raw: string) => string[]>("marksIn");
  const staleKeys = clientFn<(found: { key: string; t: number }[], now: number) => string[]>("staleKeys");
  const shortcutOf = clientFn<(event: Partial<KeyboardEvent>) => string>("shortcutOf");
  const markText = clientFn<(text: string, left: number, shownLeft: number) => string>("markText");

  it("stores the write time first, where pruning reads it without parsing", () => {
    const now = 1_760_000_000_000;
    const raw = marksValue(["a1b2", "c3d4"], now);
    expect(raw.startsWith(`{"t":${now},`)).toBe(true);
    expect(writeTime(raw)).toBe(now);
    expect(marksIn(raw)).toEqual(["a1b2", "c3d4"]);
    expect(writeTime("junk")).toBe(0);
    expect(writeTime(null)).toBe(0);
  });

  it("reads back only an array of strings", () => {
    expect(marksIn('{"t":1,"ids":["a",3,null,{"x":1},["b"],"c"]}')).toEqual(["a", "c"]);
    for (const raw of ['{"t":1,"ids":"abc"}', '{"ids":{"0":"a","length":1}}', "not json", "null", "[]", '"ids"', '{"t":1}']) {
      expect(marksIn(raw)).toEqual([]);
    }
  });

  it("drops other reports' keys past 90 days or past 200 keys", () => {
    const now = 2_000_000_000_000;
    const day = 24 * 3600 * 1000;
    const fresh = Array.from({ length: 250 }, (_, i) => ({ key: `k${i}`, t: now - i * 1000 }));
    // Newest first; this report's own key is the 200th.
    expect(staleKeys(fresh, now)).toEqual(fresh.slice(199).map((f) => f.key));
    expect(staleKeys([{ key: "new", t: now - 89 * day }, { key: "old", t: now - 91 * day }], now)).toEqual(["old"]);
    expect(staleKeys([], now)).toEqual([]);
  });

  it("takes letters without modifiers and [ ] / also with Option or AltGr", () => {
    const k = (key: string, mods: Partial<KeyboardEvent> = {}) => shortcutOf({ key, ...mods });
    for (const key of ["j", "k", "J", "o", "v", "n", "[", "]", "/"]) expect(k(key)).toBe(key);
    expect(k("V", { shiftKey: true })).toBe("V");
    expect(k("J", { shiftKey: true })).toBe("");
    for (const key of ["[", "]", "/"]) {
      expect(k(key, { altKey: true })).toBe(key);
      expect(k(key, { ctrlKey: true, altKey: true })).toBe(key);
      expect(k(key, { shiftKey: true })).toBe(key);
      expect(k(key, { ctrlKey: true })).toBe("");
      expect(k(key, { metaKey: true })).toBe("");
    }
    for (const mods of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { ctrlKey: true, altKey: true }]) {
      expect(k("j", mods)).toBe("");
    }
    expect(k("j", { isComposing: true })).toBe("");
    expect(k("[", { isComposing: true })).toBe("");
    for (const key of ["x", "Enter", "ArrowDown", " ", "{"]) expect(k(key)).toBe("");
  });

  it("says when a filter leaves some of a group's unreviewed cards out", () => {
    expect(markText("Mark module reviewed", 4, 4)).toBe("Mark module reviewed");
    expect(markText("Mark module reviewed", 4, 1)).toBe("Mark 1 shown reviewed");
    expect(markText("Mark module reviewed", 4, 0)).toBe("All shown reviewed");
  });
});
