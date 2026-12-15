/**
 * Stylesheet for the standalone HTML report.
 *
 * Inlined into the document because reports are served from wildly different
 * places (GitHub Pages, a private S3 bucket, `file://` after downloading an
 * artifact) and must never depend on a network fetch.
 */
import { skinLayouts, skinStylesheet } from "./skins";
import { stripComments } from "./strip";

const SKIN_VARIABLES = skinStylesheet();
const SKIN_LAYOUTS = skinLayouts();

/** Embedded and hashed without comments or indentation; see `stripComments`. */
export const STYLESHEET = stripComments(
  String.raw`
*, *::before, *::after { box-sizing: border-box; }

:root {
  color-scheme: light dark;

  /* Kept in sync with the real element by the client script: the top bar grows
     when its contents wrap, and every sticky offset below depends on it. */
  --topbar-h: 54px;
  --main-pad: 28px;
}

${SKIN_VARIABLES}

body {
  margin: 0;
  font-family: var(--font-ui);
  font-size: 14px;
  line-height: 1.5;
  background: var(--bg-sunken);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}

a { color: var(--link); }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; border-radius: 4px; }

/* Read out by a screen reader, never drawn. */
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* First stop for the keyboard, past the sidebar: hidden like .sr until it
   has focus, then drawn over the top bar. */
.skip-link:not(:focus) {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.skip-link:focus {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 40;
  padding: 8px 14px;
  background: var(--surface);
  color: var(--link);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-btn);
  font-weight: 600;
}
/* The skip link's target takes focus only so Tab carries on from there. */
main:focus { outline: none; }

/* Counts coloured by the action they count. */
.c-create { color: var(--create); }
.c-update { color: var(--update); }
.c-replace { color: var(--replace); }
.c-delete { color: var(--delete); }
.c-read { color: var(--read); }
.c-forget { color: var(--forget); }

/* ---------- top bar ---------- */

.topbar {
  display: flex;
  align-items: center;
  /* Must wrap: on a 320px screen the wordmark, metadata and theme button do
     not fit on one line, and the sticky offsets below track the real height. */
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 20px;
  background: var(--topbar-bg);
  color: var(--topbar-text);
  border-bottom: 1px solid var(--topbar-border);
  position: sticky;
  top: 0;
  z-index: 30;
}
.brand { display: flex; align-items: baseline; gap: 8px; font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; }
.brand .mark { color: var(--mark); font-family: var(--font-mono); font-size: 16px; }
.topbar .meta { color: var(--topbar-muted); font-size: 12px; display: flex; gap: 14px; flex-wrap: wrap; }
.topbar .meta code { font-family: var(--font-mono); }
.topbar .meta a { color: var(--topbar-link); }
.topbar .spacer { margin-left: auto; }
.topbar .controls { display: flex; align-items: center; gap: 8px; }
.topbar .icon-btn {
  background: transparent;
  color: var(--topbar-text);
  border-color: var(--topbar-border);
  border-radius: var(--radius-btn);
}
.topbar .icon-btn:hover { background: rgba(127, 127, 127, 0.18); color: var(--topbar-text); }
.topbar select.icon-btn option { background: var(--surface); color: var(--text); }

.icon-btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  border-radius: var(--radius-sm);
  padding: 5px 10px;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
}
.icon-btn:hover { background: var(--surface-alt); color: var(--text); }

/* ---------- layout ---------- */

.app { display: grid; grid-template-columns: 264px minmax(0, 1fr); align-items: start; }

/* Compact workspace switcher, used wherever the sidebar does not fit. */
.ws-picker-wrap { display: none; align-items: center; gap: 8px; margin-bottom: 16px; }
.ws-picker-wrap label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.ws-picker {
  flex: 1 1 auto;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
}


.sidebar {
  position: sticky;
  top: var(--topbar-h);
  max-height: calc(100vh - var(--topbar-h));
  overflow-y: auto;
  padding: 16px 12px 32px;
  border-right: 1px solid var(--border);
  background: var(--bg-sunken);
}
.sidebar h2 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
  margin: 0 8px 8px;
  font-weight: 600;
}
.ws-link {
  display: block;
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: none;
  border-radius: var(--radius-sm);
  padding: 8px 10px;
  margin-bottom: 2px;
  cursor: pointer;
  font: inherit;
  color: var(--text);
}
.ws-link:hover { background: var(--surface-alt); }
.ws-link.active { background: var(--surface); border-color: var(--border); box-shadow: var(--shadow); }
.ws-link .name { font-weight: 600; font-size: 13px; display: block; word-break: break-word; }
.ws-link .dir { font-family: var(--font-mono); font-size: 11px; color: var(--text-faint); display: block; word-break: break-all; }
.ws-link .mini { display: flex; gap: 8px; margin-top: 4px; font-size: 11px; font-family: var(--font-mono); }
.ws-link .mini .zero { color: var(--text-faint); }
.anchor-btn { margin-top: 10px; }

/* Outline: module › type tree of the workspace on screen. */
.outline-box { margin-top: 22px; }
.sidebar > .outline-box:first-child { margin-top: 0; }
.ol-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 8px 8px; }
.sidebar .ol-head h2 { margin: 0; }
.ol-sub { font-size: 11px; color: var(--text-faint); white-space: nowrap; }
.ol-filter {
  width: 100%;
  font: inherit;
  font-size: 12.5px;
  padding: 6px 9px;
  margin-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
}
.ol-filter::placeholder { color: var(--text-faint); }
.outline ul { list-style: none; margin: 0; padding: 0; }
.outline .ol-types { padding-left: 20px; }
.ol-row { display: flex; align-items: flex-start; }
.ol-toggle {
  flex: none;
  width: 20px;
  height: 26px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--text-faint);
}
.ol-toggle:focus-visible { outline-offset: -2px; }
.ol-toggle[aria-expanded="true"] .chev { transform: rotate(90deg); }
.ol-link {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 4px 6px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  font: inherit;
  font-size: 12px;
  text-align: left;
  color: var(--text);
  cursor: pointer;
}
.ol-link:hover { background: var(--surface-alt); }
.ol-types .ol-link { color: var(--text-muted); }
.ol-name { font-family: var(--font-mono); min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.ol-mark { font-family: var(--font-mono); font-size: 11px; flex: none; }
.ol-n { margin-left: auto; padding-left: 4px; color: var(--text-faint); font-size: 11px; font-variant-numeric: tabular-nums; flex: none; }
.ol-note { font-size: 11px; color: var(--text-faint); margin: 10px 8px 0; }

main { padding: 24px var(--main-pad) 96px; max-width: 1180px; min-width: 0; }

/* ---------- workspace header ---------- */

/* The title shares its line with review progress when there is room. */
.ws-head { margin-bottom: 18px; display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 14px; }
.ws-head h1 { font-size: 22px; margin: 0 0 6px; letter-spacing: -0.02em; flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.ws-head .sub { color: var(--text-muted); font-size: 12.5px; display: flex; gap: 14px; flex-wrap: wrap; flex: 1 1 100%; }
.ws-head .sub code { font-family: var(--font-mono); }

.stats { display: flex; gap: 8px; flex-wrap: wrap; margin: 14px 0 18px; }
.stat {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 7px 13px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  font-size: 12.5px;
}
.stat b { font-size: 15px; font-variant-numeric: tabular-nums; }
.stat.is-zero { opacity: 0.5; }
.stat .glyph { font-family: var(--font-mono); font-weight: 700; }
.stat-create .glyph, .stat-create b { color: var(--create); }
.stat-update .glyph, .stat-update b { color: var(--update); }
.stat-delete .glyph, .stat-delete b { color: var(--delete); }
.stat-replace .glyph, .stat-replace b { color: var(--replace); }
.stat-read .glyph, .stat-read b { color: var(--read); }
.stat-forget .glyph, .stat-forget b { color: var(--forget); }

.banner {
  border: 1px solid var(--border);
  border-left: 3px solid var(--update);
  background: var(--update-bg);
  border-radius: var(--radius);
  padding: 10px 14px;
  margin-bottom: 16px;
  font-size: 13px;
}
.banner.danger { border-left-color: var(--delete); background: var(--delete-bg); }
.banner strong { font-weight: 600; }

/* Destroys and replaces: what they are, a few links, and a filter to see all. */
.risk { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.risk-text { flex: 1 1 100%; }
.risk-list { flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 12.5px; }
.risk-link { font-family: var(--font-mono); word-break: break-all; }
.risk-sep { color: var(--text-faint); }
.risk-more { color: var(--text-muted); white-space: nowrap; }
.risk-only { margin-left: auto; flex: none; }

/* ---------- tabs ---------- */

/* Six sections do not fit across a phone, so the row scrolls sideways rather
   than widening the page. A scrolling box clips whatever hangs over its edge,
   which rules out the usual negative margin over a bottom border: the rule
   under the row is an inset shadow, and the selected tab's border covers it. */
.tabs {
  display: flex;
  gap: 4px;
  box-shadow: inset 0 -1px 0 var(--border);
  margin: 18px 0 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  /* Offset parent of the tabs, for the script that scrolls one into view. */
  position: relative;
}
.tab {
  flex: none;
  white-space: nowrap;
  border: none;
  background: none;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 8px 14px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}
/* Drawn inside: the scrolling row would clip a ring around the button. */
.tab:focus-visible { outline-offset: -2px; }
.tab:hover { color: var(--text); background: var(--surface-alt); }
.tab[aria-selected="true"] { color: var(--accent); border-bottom-color: var(--accent); }
.tab .n {
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  opacity: 0.7;
  margin-left: 6px;
  font-size: 12px;
}
/* Read out between label and count, but takes no room. */
.tab-sep { font-size: 0; }
.tabpanel { padding-top: 4px; }
/* A panel that opens with a heading or a note needs air under the tab row;
   the Changes toolbar brings its own. */
.tabpanel > section.block:first-child,
.tabpanel > .prov-note:first-child { margin-top: 18px; }

/* ---------- providers ---------- */

.prov {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius);
  padding: 12px 14px;
  margin-bottom: 8px;
}
.prov-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.prov-name { font-family: var(--font-mono); font-size: 14px; font-weight: 600; }
.prov-badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  font-family: var(--font-mono);
  background: var(--surface-alt);
  color: var(--text-muted);
  border: 1px solid var(--border);
}
.prov-badge.alias { color: var(--accent); border-color: var(--accent); }
.prov-count { margin-left: auto; color: var(--text-muted); font-size: 12px; white-space: nowrap; }
.prov-source {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-faint);
  margin-top: 3px;
  word-break: break-all;
}
.prov-settings { margin-top: 10px; display: grid; gap: 2px; }
.ps {
  display: flex;
  gap: 7px;
  align-items: baseline;
  flex-wrap: wrap;
  font-family: var(--font-mono);
  font-size: 12.5px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--surface-alt);
}
.ps-k { font-weight: 600; }
.prov-none { color: var(--text-faint); font-style: italic; font-size: 12.5px; margin-top: 8px; }
.prov-note {
  color: var(--text-muted);
  font-size: 12px;
  margin: 0 0 14px;
}

/* ---------- toolbar ---------- */

.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  position: sticky;
  top: var(--topbar-h);
  z-index: 20;
  /* Bleed into the page gutters so nothing scrolls past it at the edges. */
  margin: 0 calc(var(--main-pad) * -1) 16px;
  padding: 10px var(--main-pad);
  background: var(--bg-sunken);
  border-bottom: 1px solid var(--border);
}
.search {
  flex: 1 1 260px;
  min-width: 200px;
  padding: 7px 11px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}
.search::placeholder { color: var(--text-faint); }
.pills { display: flex; gap: 6px; flex-wrap: wrap; }
.pill {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  border-radius: 999px;
  padding: 5px 12px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.pill:hover { border-color: var(--border-strong); color: var(--text); }
.pill[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }
.pill .n { font-variant-numeric: tabular-nums; opacity: 0.75; margin-left: 4px; }

/* Group by and Expand to: segmented rows of toggle buttons, on a line of their own. */
.views { flex: 1 1 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.seg-wrap { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; min-width: 0; }
.seg-label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.seg {
  display: inline-flex;
  flex-wrap: wrap;
  max-width: 100%;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  overflow: hidden;
}
.seg button {
  border: none;
  border-left: 1px solid var(--border);
  background: none;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  padding: 5px 10px;
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
}
.seg button:first-child { border-left: none; }
.seg button:hover { background: var(--surface-alt); color: var(--text); }
/* The row clips anything drawn outside it, so the focus ring goes inside. */
.seg button:focus-visible { outline-offset: -2px; }
.seg button[aria-pressed="true"] { background: var(--read-bg); color: var(--accent); font-weight: 600; }
/* Fold repeated changes: a lone toggle in a segmented frame, with a box that
   is ticked while it is on. currentColor keeps the box legible on every skin. */
.fold-btn::before {
  content: "";
  display: inline-block;
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  vertical-align: -2px;
  border: 1px solid currentColor;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 700;
  line-height: 10px;
  text-align: center;
}
.fold-btn[aria-pressed="true"]::before { content: "\2713"; }
/* Which repeated change a List button filtered the cards down to. */
.rep-active {
  flex: 1 1 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--text-muted);
}
.rep-active-what {
  font-family: var(--font-mono);
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 1px 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* ---------- module and type groups ---------- */

.grp {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 12px;
  overflow: hidden;
}
.grp > summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 10px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.grp > summary::-webkit-details-marker { display: none; }
.grp > summary:hover { background: var(--surface-alt); }
.grp > summary:focus-visible, .res > summary:focus-visible { outline-offset: -2px; }
.grp[open] > summary { border-bottom: 1px solid var(--border); }
.grp[open] > summary > .chev { transform: rotate(90deg); }
.grp-name { font-family: var(--font-mono); font-size: 13.5px; font-weight: 600; min-width: 0; word-break: break-all; }
.badge {
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  flex: none;
}
.grp-sum .mini { display: inline-flex; flex-wrap: wrap; gap: 0 8px; font-family: var(--font-mono); font-size: 12px; }
.hint { color: var(--text-muted); font-size: 12px; min-width: 0; overflow-wrap: anywhere; }
.grp-body { padding: 10px 10px 2px; }
.grp .grp { border-radius: var(--radius-sm); margin-bottom: 8px; }
.grp .grp > summary { padding: 7px 12px; }
.grp .grp .grp-name { font-size: 12.5px; }
.grp .grp > .grp-body { padding: 8px 8px 0; }

/* ---------- repeated changes ---------- */

.rep-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 14px;
  overflow: hidden;
}
.rep-card > summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 10px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.rep-card > summary::-webkit-details-marker { display: none; }
.rep-card > summary:hover { background: var(--surface-alt); }
.rep-card > summary:focus-visible { outline-offset: -2px; }
.rep-card[open] > summary { border-bottom: 1px solid var(--border); }
.rep-card[open] > summary > .chev { transform: rotate(90deg); }
.rep-title { font-weight: 600; font-size: 13.5px; }
.rep-cap { margin: 0; padding: 8px 14px; font-size: 12px; color: var(--text-muted); }
.rep-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
}
.rep-body > .rep-row:first-child { border-top: none; }
.rep-diff { flex: 1 1 360px; min-width: 0; }
.rep-n { font-size: 12px; color: var(--text-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rep-n b { color: var(--text); font-weight: 600; }
.rep-acts { display: flex; gap: 6px; margin-left: auto; flex: none; }
.icon-btn.rep-list[aria-pressed="true"] { background: var(--read-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
.rep-full { margin-top: 2px; }
.rep-full > summary, .rep-more > summary {
  cursor: pointer;
  font-size: 12px;
  color: var(--link);
}
.rep-full > summary { padding: 2px 8px; width: max-content; max-width: 100%; }
.rep-full[open] > summary { margin-bottom: 4px; }
.rep-more > summary { padding: 8px 14px; border-top: 1px solid var(--border); }
.rep-same { display: block; margin-top: 2px; font-size: 12px; color: var(--text-muted); }

/* ---------- resource cards ---------- */

.module { margin-bottom: 26px; }
.module > h3 {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
  margin: 0 0 8px;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--border);
}

.res {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left-width: 3px;
  border-radius: var(--radius);
  margin-bottom: 8px;
  overflow: hidden;
}
.res-create { border-left-color: var(--create); }
.res-update { border-left-color: var(--update); }
.res-delete { border-left-color: var(--delete); }
.res-replace { border-left-color: var(--replace); }
.res-read { border-left-color: var(--read); }
.res-forget { border-left-color: var(--forget); }

.res > summary {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
  /* The type badge drops to its own line rather than overflowing a narrow card. */
  flex-wrap: wrap;
}
.res > summary::-webkit-details-marker { display: none; }
.res > summary:hover { background: var(--surface-alt); }
.res[open] > summary { border-bottom: 1px solid var(--border); }

.chev { display: inline-block; color: var(--text-faint); font-size: 10px; transition: transform 0.12s ease; flex: none; }
.res[open] .chev { transform: rotate(90deg); }

.tag {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 999px;
  flex: none;
  font-family: var(--font-mono);
}
.tag-create { color: var(--create); background: var(--create-bg); }
.tag-update { color: var(--update); background: var(--update-bg); }
.tag-delete { color: var(--delete); background: var(--delete-bg); }
.tag-replace { color: var(--replace); background: var(--replace-bg); }
.tag-read { color: var(--read); background: var(--read-bg); }
.tag-forget { color: var(--forget); background: var(--forget-bg); }

.res .addr { font-family: var(--font-mono); font-size: 13px; word-break: break-all; min-width: 0; }
.addr-mod { color: var(--text-faint); font-weight: 400; }
.addr-own { font-weight: 600; }
.chips { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.chip {
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 16px;
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-alt);
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}
.chip-forces { color: var(--replace); border-color: currentColor; background: var(--replace-bg); }
.chip-more { border-style: dashed; background: none; }
.chip-rep { border-style: dashed; background: none; font-family: var(--font-ui); }
.acnt { margin-left: auto; display: flex; gap: 6px; font-family: var(--font-mono); font-size: 11.5px; flex: none; }
.res .kind { color: var(--text-faint); font-size: 11.5px; font-family: var(--font-mono); flex: none; }
.acnt + .kind { margin-left: 4px; }
.res > summary > .kind:first-of-type { margin-left: auto; }
.flag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid currentColor;
  flex: none;
}
.flag-replace, .flag-forces { color: var(--replace); }
.flag-import { color: var(--read); }
.flag-move { color: var(--text-muted); }

.res-body { padding: 10px 14px 12px; }
.reason { font-size: 12px; color: var(--text-muted); margin: 0 0 10px; font-style: italic; }

/* ---------- diff lines ---------- */

.dl {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 8px;
  padding: 3px 8px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.6;
}
.dl + .dl { margin-top: 1px; }
.dl-add { background: var(--create-bg); }
.dl-remove { background: var(--delete-bg); }
.dl-update { background: var(--update-bg); }
.dl-g { font-weight: 700; text-align: center; }
.dl-add .dl-g { color: var(--create); }
.dl-remove .dl-g { color: var(--delete); }
.dl-update .dl-g { color: var(--update); }

.dl-body { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; min-width: 0; }
.dl-p { font-weight: 600; word-break: break-all; }
.dl-eq { color: var(--text-faint); }
.val { word-break: break-all; }
.val-before { color: var(--delete); }
.val-after { color: var(--create); }
.val-only { color: var(--text); }
.val-special { color: var(--text-faint); font-style: italic; }
.arrow { color: var(--text-faint); }
.forces {
  color: var(--replace);
  font-weight: 600;
  font-size: 11px;
  white-space: nowrap;
}
.dl pre {
  grid-column: 2;
  margin: 4px 0 0;
  padding: 8px 10px;
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.45;
  max-height: 320px;
}
.dl pre .val-before { display: block; }
.dl pre .val-after { display: block; }

.hidden-note {
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 4px 8px;
  font-style: italic;
}

/* Fold repeated changes: the panel's class hides the rows the Repeated
   changes card already shows, and each card says what it left out. A search
   pauses folding so a hit can show, and paper always shows every row. */
.rep-note { display: none; }
@media screen {
  .fold-rep:not(.fold-paused) .rep-note { display: block; }
  .fold-rep:not(.fold-paused) .dl-rep { display: none; }
}

/* ---------- review ---------- */

/* Review controls work only with the script, which marks the page once they
   are wired; until then, and with scripting off, none of them is drawn. */
:root:not(.rv-on) .rv-ui, :root:not(.rv-on) .rvl { display: none !important; }

/* The Reviewed checkbox ends the row, after the attribute counts. */
.rvl {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  margin-left: auto;
  font-size: 12px;
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
}
.acnt ~ .rvl { margin-left: 0; }
.rvl input, .keys-on input { margin: 0; width: 14px; height: 14px; accent-color: var(--ok); cursor: pointer; }
/* Native boxes follow the page's light or dark theme, not the system's. */
[data-theme="dark"] .rvl input, [data-theme="dark"] .keys-on input { color-scheme: dark; }
[data-theme="light"] .rvl input, [data-theme="light"] .keys-on input { color-scheme: light; }

/* Screen only: on paper nothing is dimmed or hidden for being reviewed. */
@media screen {
  /* Reviewed reads from the checked box, a green edge and tint, and dimmed
     chips; the address, tags and counts keep their colours and contrast. */
  .res.is-rv > summary { background: var(--ok-bg); box-shadow: inset 3px 0 0 var(--ok); }
  .res.is-rv > summary:hover { background: var(--surface-alt); }
  .res.is-rv > summary > .chips { opacity: 0.7; }
  /* The box ends a Changes row in the room its tighter gaps and right edge
     give back, so a row is no wider than it was without it. */
  :root.rv-on .tree .res > summary { column-gap: 6px; padding-right: 8px; }
  /* Hide reviewed is a class on the panel; a group goes once every card of
     it that the filter shows is reviewed. */
  .hide-rv .res.is-rv, .hide-rv .grp.rv-full { display: none; }
  /* Where j and k are, kept while focus is elsewhere; drawn once the
     keyboard has been used to move. */
  :root.kb-used:not(.kb-off) .kb-cur > summary { box-shadow: inset 3px 0 0 var(--focus); }
}

/* "14 of 87 reviewed" in a group summary, green once the group is done. */
.rv-n { margin-left: auto; font-size: 12px; color: var(--text-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rv-n.rv-all { color: var(--ok); font-weight: 600; }
.grp-sum > .rv-tog { flex: none; }
/* Mark module / plan / repeated change reviewed: pressed once all are. */
.icon-btn.rv-tog[aria-pressed="true"] { background: var(--ok-bg); border-color: var(--ok); color: var(--ok); font-weight: 600; }
.rv-tog[aria-pressed="true"] .rv-bl::before { content: "\2713\00a0"; content: "\2713\00a0" / ""; }
.rep-acts { flex-shrink: 1; flex-wrap: wrap; align-items: center; justify-content: flex-end; min-width: 0; }
.rep-skip { font-size: 12px; color: var(--text-muted); }

/* Outline nodes read "6/24", drawn as one word: the link's gap is taken back.
   "24/24" already says done, so the colour adds no check mark and no width
   for the long type names the sidebar barely fits. */
.ol-rv { margin-left: auto; padding-left: 4px; color: var(--text-faint); font-size: 11px; font-variant-numeric: tabular-nums; flex: none; }
.rv-on .ol-rv + .ol-n { margin-left: -6px; padding-left: 0; }
.ol-link.rv-all .ol-rv, .ol-link.rv-all .ol-n { color: var(--ok); font-weight: 600; }

/* Next to the workspace title: count and Mark plan reviewed. */
.rv-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 6px auto; font-size: 12px; color: var(--text-muted); }
.rv-count b { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
.rv-narrow { display: none; }

/* Sidebar Review box. */
.rv-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 18px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}
.sidebar > .rv-box:first-child { margin-top: 0; }
.rv-top { display: flex; align-items: baseline; gap: 6px; }
.sidebar .rv-box .rv-top > h2 { margin: 0; padding: 0; border: none; }
.rv-top .rv-count { margin-left: auto; font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.rv-bar {
  display: block;
  width: 100%;
  height: 8px;
  border: none;
  border-radius: 4px;
  background: var(--border);
  overflow: hidden;
  -webkit-appearance: none;
  appearance: none;
}
.rv-bar::-webkit-progress-bar { background: var(--border); border-radius: 4px; }
.rv-bar::-webkit-progress-value { background: var(--ok); border-radius: 4px; }
.rv-bar::-moz-progress-bar { background: var(--ok); border-radius: 4px; }
.rv-mods { margin: 0; font-size: 12px; color: var(--text-muted); }
.rv-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.rv-box > .rv-tog { width: 100%; }
.rv-note { margin: 0; font-size: 11px; color: var(--text-faint); }
.link-btn { padding: 0; border: none; background: none; font: inherit; color: var(--link); text-decoration: underline; cursor: pointer; }
.link-btn:disabled { color: var(--text-faint); text-decoration: none; cursor: default; }
.kbd {
  display: inline-block;
  padding: 0 5px;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 16px;
  color: var(--text);
  background: var(--surface-alt);
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 4px;
}
.icon-btn .kbd { margin-left: 6px; }
:root.kb-off .kb-hint { display: none; }

/* Hide reviewed left nothing to show, though cards do match. */
.rv-empty { padding: 28px; text-align: center; color: var(--text-muted); }

/* Shortcut legend and its switch, at the end of the page. */
.keys { margin-top: 32px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 12px; color: var(--text-muted); }
.keys > summary { cursor: pointer; width: max-content; max-width: 100%; font-weight: 600; color: var(--text); }
.keys-on { display: inline-flex; align-items: center; gap: 6px; margin: 10px 0 8px; cursor: pointer; }
.keys-list { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0; padding: 0; list-style: none; }
:root.kb-off .keys-list { opacity: 0.55; }

/* ---------- outputs, drift, empty ---------- */

section.block { margin-top: 32px; }
section.block > h2 {
  font-size: 14px;
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
  letter-spacing: -0.01em;
}
.panel-note {
  color: var(--text-muted);
  font-size: 12px;
  margin: 0 0 14px;
}
.empty {
  text-align: center;
  padding: 44px 20px;
  color: var(--text-muted);
  background: var(--surface);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}
.empty .big { font-size: 28px; margin-bottom: 6px; }
.no-results { display: none; padding: 28px; text-align: center; color: var(--text-muted); }

footer {
  padding: 20px 28px 40px;
  color: var(--text-faint);
  font-size: 12px;
  border-top: 1px solid var(--border);
  margin-top: 32px;
}

[hidden] { display: none !important; }

/* ---------- per-theme shapes ---------- */

${SKIN_LAYOUTS}

/* ---------- responsive ---------- *
 * These must come last: the overrides below share their specificity with the
 * base rules, so source order is what decides the winner.
 */
@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); }
  .sidebar { display: none; }
  /* Without the sidebar this is the only way to reach the other workspaces. */
  .ws-picker-wrap { display: flex; }
  /* Nor to the Review box's Next unreviewed. */
  .rv-narrow { display: inline-block; }
}

@media (max-width: 620px) {
  :root { --main-pad: 14px; }
  /* The bar wraps to three lines at this width; pinning it would eat a fifth
     of the screen. Nothing below is sticky here either, so let it scroll away. */
  .topbar { position: static; padding: 10px 14px; gap: 10px; }
  main { padding-top: 16px; }
  /* The search box plus the filter pills wrap to three rows here; pinning that
     would permanently cost a quarter of a phone screen. */
  .toolbar { position: static; margin-bottom: 12px; }
  .ws-head h1 { font-size: 19px; }
  .stat { padding: 6px 11px; font-size: 12px; }
  .res > summary { padding: 9px 10px; }
  .res-body { padding: 10px; }
  .grp > summary { padding: 9px 10px; }
  .grp-body, .grp .grp > .grp-body { padding: 8px 6px 0; }
  .risk-only { margin-left: 0; }
  /* Long addresses fill a line each here, which would strand the dots
     between them on lines of their own. */
  .risk-list { flex-direction: column; align-items: flex-start; }
  .risk-sep { display: none; }
  .dl { padding: 3px 6px; }
}


@media print {
  .sidebar, .toolbar, .topbar .spacer, .icon-btn { display: none; }
  /* Review state is the reader's own: paper shows the plan, not the marks. */
  .rv-ui, .rvl, .keys { display: none !important; }
  /* Paper has no tabs: print every section of the workspace in turn. */
  .tabs { display: none; }
  .tabpanel[hidden] { display: block !important; }
  .app { grid-template-columns: 1fr; }
  .res { break-inside: avoid; }
  .res-body, .grp-body { display: block !important; }
  /* The client opens every closed fold before printing; without it, a
     browser that draws closed content through this pseudo-element shows it. */
  details::details-content { content-visibility: visible; }
}
`,
  false,
);
