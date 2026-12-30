/**
 * The worker's one stylesheet, served from `/assets/style-<version>.css`.
 * Colours follow the report's "github" skin (src/core/render/skins.ts), light
 * or dark by `prefers-color-scheme`. No fonts, images or other assets.
 */
export const STYLESHEET = `
:root {
  color-scheme: light dark;
  --font-ui: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
  --bg: #ffffff;
  --surface-alt: #f6f8fa;
  --border: #d1d9e0;
  --text: #1f2328;
  --muted: #59636e;
  --link: #0969da;
  --focus: #0969da;
  --current: #fd8c73;
  --create: #1a7f37;
  --update: #9a6700;
  --delete: #d1242f;
  --replace: #8250df;
  --create-bg: #dafbe1;
  --update-bg: #fff8c5;
  --delete-bg: #ffebe9;
  --replace-bg: #fbefff;
  --top-bg: #f6f8fa;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d1117;
    --surface-alt: #151b23;
    --border: #3d444d;
    --text: #f0f6fc;
    --muted: #9198a1;
    --link: #4493f8;
    --focus: #1f6feb;
    --create: #3fb950;
    --update: #d29922;
    --delete: #f85149;
    --replace: #ab7df8;
    --create-bg: rgba(46, 160, 67, 0.15);
    --update-bg: rgba(187, 128, 9, 0.15);
    --delete-bg: rgba(248, 81, 73, 0.15);
    --replace-bg: rgba(171, 125, 248, 0.15);
    --top-bg: #010409;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; }
body { background: var(--bg); color: var(--text); font: 14px/1.5 var(--font-ui); }
a { color: var(--link); text-decoration: none; }
a:hover { text-decoration: underline; }
a:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; border-radius: 3px; }
code { font-family: var(--font-mono); font-size: 12px; }
h1 { font-size: 20px; font-weight: 600; margin: 4px 0 16px; }
h2 { font-size: 16px; font-weight: 600; margin: 24px 0 8px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.skip { position: absolute; left: -9999px; }
.skip:focus { left: 8px; top: 8px; z-index: 10; padding: 4px 8px; background: var(--bg); }
.muted { color: var(--muted); }

.top { display: flex; align-items: center; gap: 16px; min-height: 48px; padding: 0 16px; background: var(--top-bg); border-bottom: 1px solid var(--border); }
.brand { display: flex; align-items: center; gap: 8px; color: var(--text); font-weight: 600; }
.brand-mark { width: 14px; height: 14px; border-radius: 3px; background: var(--replace); }
.top nav { display: flex; flex-wrap: wrap; gap: 2px; }
.top nav a { padding: 12px 8px; color: var(--text); }
.top nav a[aria-current="page"] { font-weight: 600; box-shadow: inset 0 -2px 0 var(--current); }
.top nav a:hover { text-decoration: none; background: var(--surface-alt); }

.wrap { max-width: 1080px; margin: 0 auto; padding: 16px; }
.note { margin: 0 0 12px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface-alt); color: var(--muted); }

.run { margin: 0 0 12px; border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
.run .note { margin: 8px 12px; }
.run-head { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; padding: 8px 12px; background: var(--surface-alt); border-bottom: 1px solid var(--border); }
.run-head .scope { font-weight: 600; color: var(--text); }
.run-head .when { margin-left: auto; color: var(--muted); }
.run-head .who { color: var(--muted); }
.run-head .branch { font-family: var(--font-mono); font-size: 12px; padding: 0 6px; border-radius: 6px; background: var(--bg); border: 1px solid var(--border); max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
table.ws { width: 100%; border-collapse: collapse; }
.ws td { padding: 6px 12px; border-top: 1px solid var(--border); vertical-align: middle; }
.ws tr:first-child td { border-top: 0; }
.ws td.name { width: 38%; font-weight: 500; overflow-wrap: anywhere; }
.ws td.flags { text-align: right; }
.ws td.time { width: 1%; white-space: nowrap; color: var(--muted); text-align: right; }

.n { display: inline-block; min-width: 30px; margin-right: 4px; padding: 0 6px; border-radius: 2em; font: 500 12px/20px var(--font-mono); text-align: center; }
.n.create { color: var(--create); background: var(--create-bg); }
.n.update { color: var(--update); background: var(--update-bg); }
.n.delete { color: var(--delete); background: var(--delete-bg); }
.n.replace { color: var(--replace); background: var(--replace-bg); }
.flag { display: inline-block; margin: 1px 0 1px 4px; padding: 0 7px; border: 1px solid var(--border); border-radius: 2em; font-size: 12px; font-weight: 500; line-height: 18px; color: var(--muted); white-space: nowrap; }
.flag.destructive { color: var(--delete); border-color: var(--delete); }
.flag.unmasked { color: var(--update); border-color: var(--update); background: var(--update-bg); }

.pager { display: flex; justify-content: space-between; gap: 8px; margin: 16px 0; }
.btn { display: inline-block; padding: 3px 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface-alt); color: var(--text); font-weight: 500; }
.btn:hover { text-decoration: none; border-color: var(--muted); }

ul.names { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
ul.names a { display: block; padding: 6px 12px; border: 1px solid var(--border); border-radius: 6px; overflow-wrap: anywhere; }
table.commits { border-collapse: collapse; margin: 0 0 8px; }
.commits td { padding: 2px 16px 2px 0; }

body.view { display: flex; flex-direction: column; height: 100vh; }
.viewbar { padding: 8px 16px 0; border-bottom: 1px solid var(--border); }
.crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.crumbs .sep { color: var(--muted); }
.crumbs .here { font-weight: 600; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin: 6px 0; color: var(--muted); }
.meta .end { margin-left: auto; display: flex; gap: 12px; }
.tabs { display: flex; overflow-x: auto; }
.tabs a { padding: 6px 12px; color: var(--text); border-bottom: 2px solid transparent; white-space: nowrap; }
.tabs a:hover { text-decoration: none; border-bottom-color: var(--border); }
.tabs a[aria-current="page"] { font-weight: 600; border-bottom-color: var(--current); }
iframe.report { display: block; flex: 1; width: 100%; border: 0; background: var(--bg); }
.missing { padding: 24px 16px; }

@media (max-width: 720px) {
  .run-head .when { margin-left: 0; }
  .ws td.time { display: none; }
  .ws td.name { width: auto; }
}
`;

/** FNV-1a of the stylesheet: a cache-busting version, not a security measure. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export const STYLESHEET_PATH = `/assets/style-${fnv1a(STYLESHEET)}.css`;
