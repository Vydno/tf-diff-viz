/**
 * Colour themes for the HTML report.
 *
 * A theme ("skin" internally, because `data-theme` already means light or
 * dark) is nothing but a set of CSS custom properties. All of them ship in
 * every report, so a reviewer can switch in the page, and the `theme` input
 * only decides which one a report opens with.
 */

export const SKINS = ["terraform", "github", "aws"] as const;
export type Skin = (typeof SKINS)[number];
export const DEFAULT_SKIN: Skin = "github";

export const SKIN_LABELS: Record<Skin, string> = {
  terraform: "Terraform",
  github: "GitHub",
  aws: "AWS",
};

export function parseSkin(value: string | undefined): Skin {
  const normalised = (value ?? "").trim().toLowerCase();
  if (normalised === "") return DEFAULT_SKIN;
  if ((SKINS as readonly string[]).includes(normalised)) return normalised as Skin;
  throw new Error(`Invalid theme "${value}". Expected one of: ${SKINS.join(", ")}.`);
}

type Palette = Record<string, string>;

const MONO = `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;

const SANS = `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`;

/**
 * HCP Terraform, after HashiCorp's Helios design system: black navigation,
 * white surfaces on a faint grey page, blue for anything interactive and
 * Terraform purple kept for the product mark and replacements.
 */
const TERRAFORM_LIGHT: Palette = {
  "font-ui": SANS,
  "font-mono": MONO,
  bg: "#ffffff",
  "bg-sunken": "#fafafa",
  surface: "#ffffff",
  "surface-alt": "#f1f2f3",
  border: "#dedfe3",
  "border-strong": "#b1b2b7",
  text: "#0c0c0e",
  "text-muted": "#3b3d45",
  "text-faint": "#656a76",
  accent: "#1060ff",
  "accent-contrast": "#ffffff",
  focus: "#1060ff",
  link: "#1060ff",
  create: "#00781e",
  update: "#9e4b00",
  delete: "#c00005",
  replace: "#911ced",
  read: "#0c56e9",
  forget: "#656a76",
  "create-bg": "#f2fbf6",
  // Review state ("Reviewed", fully reviewed counts and buttons): the theme's
  // green, as its own pair of tokens so it can part from "create" later.
  ok: "#00781e",
  "ok-bg": "#f2fbf6",
  "update-bg": "#fff9e8",
  "delete-bg": "#fff5f5",
  "replace-bg": "#f9f2ff",
  "read-bg": "#f2f8ff",
  "forget-bg": "#f1f2f3",
  "rep-bg": "#fafafa",
  "rep-border": "#b1b2b7",
  "topbar-bg": "#0c0c0e",
  "topbar-text": "#efeff1",
  "topbar-muted": "#b2b6bd",
  "topbar-border": "#3b3d45",
  "topbar-link": "#8ac5ff",
  mark: "#a067da",
  shadow: "0 1px 1px rgba(101, 106, 118, 0.05), 0 2px 2px rgba(101, 106, 118, 0.05)",
  radius: "6px",
  "radius-sm": "5px",
  "radius-btn": "5px",
};

const TERRAFORM_DARK: Palette = {
  ...TERRAFORM_LIGHT,
  bg: "#15181e",
  "bg-sunken": "#0d0e12",
  surface: "#15181e",
  "surface-alt": "#1e2128",
  border: "#373a42",
  "border-strong": "#656a76",
  text: "#efeff1",
  "text-muted": "#c2c5cb",
  "text-faint": "#8c909c",
  accent: "#2b89ff",
  // White on this blue is 3.4:1; the sunken background on it is 5.6:1.
  "accent-contrast": "#0d0e12",
  focus: "#2b89ff",
  link: "#6aa9ff",
  create: "#4cc45a",
  update: "#f0a030",
  delete: "#ff6b70",
  replace: "#c18bff",
  read: "#6aa9ff",
  forget: "#8c909c",
  "create-bg": "rgba(76, 196, 90, 0.12)",
  ok: "#4cc45a",
  // Half the create tint: faint text on a reviewed row keeps 4.5:1.
  "ok-bg": "rgba(76, 196, 90, 0.06)",
  "update-bg": "rgba(240, 160, 48, 0.12)",
  "delete-bg": "rgba(255, 107, 112, 0.12)",
  "replace-bg": "rgba(193, 139, 255, 0.12)",
  "read-bg": "rgba(106, 169, 255, 0.12)",
  "forget-bg": "rgba(140, 144, 156, 0.16)",
  "rep-bg": "#0d0e12",
  "rep-border": "#656a76",
  "topbar-bg": "#000000",
  "topbar-border": "#373a42",
  "topbar-link": "#6aa9ff",
  shadow: "0 1px 2px rgba(0, 0, 0, 0.5)",
};

/** GitHub Primer: white canvas, grey header and box headers, 6px corners. */
const GITHUB_LIGHT: Palette = {
  "font-ui": SANS,
  "font-mono": MONO,
  bg: "#ffffff",
  "bg-sunken": "#ffffff",
  surface: "#ffffff",
  "surface-alt": "#f6f8fa",
  border: "#d1d9e0",
  "border-strong": "#818b98",
  text: "#1f2328",
  "text-muted": "#59636e",
  "text-faint": "#6e7781",
  accent: "#0969da",
  "accent-contrast": "#ffffff",
  focus: "#0969da",
  link: "#0969da",
  create: "#1a7f37",
  update: "#9a6700",
  delete: "#d1242f",
  replace: "#8250df",
  read: "#0969da",
  forget: "#59636e",
  "create-bg": "#dafbe1",
  ok: "#1a7f37",
  "ok-bg": "#dafbe1",
  "update-bg": "#fff8c5",
  "delete-bg": "#ffebe9",
  "replace-bg": "#fbefff",
  "read-bg": "#ddf4ff",
  "forget-bg": "#f6f8fa",
  "rep-bg": "#f6f8fa",
  "rep-border": "#afb8c1",
  "topbar-bg": "#f6f8fa",
  "topbar-text": "#1f2328",
  "topbar-muted": "#59636e",
  "topbar-border": "#d1d9e0",
  "topbar-link": "#0969da",
  mark: "#1f2328",
  shadow: "0 1px 0 rgba(31, 35, 40, 0.04)",
  radius: "6px",
  "radius-sm": "6px",
  "radius-btn": "6px",
};

const GITHUB_DARK: Palette = {
  ...GITHUB_LIGHT,
  bg: "#0d1117",
  "bg-sunken": "#0d1117",
  surface: "#0d1117",
  "surface-alt": "#151b23",
  border: "#3d444d",
  "border-strong": "#656c76",
  text: "#f0f6fc",
  "text-muted": "#9198a1",
  "text-faint": "#7d8590",
  accent: "#4493f8",
  focus: "#1f6feb",
  link: "#4493f8",
  create: "#3fb950",
  update: "#d29922",
  delete: "#f85149",
  replace: "#ab7df8",
  read: "#4493f8",
  forget: "#9198a1",
  "create-bg": "rgba(46, 160, 67, 0.15)",
  ok: "#3fb950",
  "ok-bg": "rgba(46, 160, 67, 0.15)",
  "update-bg": "rgba(187, 128, 9, 0.15)",
  "delete-bg": "rgba(248, 81, 73, 0.15)",
  "replace-bg": "rgba(171, 125, 248, 0.15)",
  "read-bg": "rgba(56, 139, 253, 0.15)",
  "forget-bg": "rgba(101, 108, 118, 0.2)",
  "rep-bg": "#010409",
  "rep-border": "#3d444d",
  "topbar-bg": "#010409",
  "topbar-text": "#f0f6fc",
  "topbar-muted": "#9198a1",
  "topbar-border": "#3d444d",
  "topbar-link": "#4493f8",
  mark: "#f0f6fc",
  shadow: "0 0 0 transparent",
};

/** AWS console (Cloudscape): squid-ink navigation, blue actions, round containers. */
const AWS_LIGHT: Palette = {
  "font-ui": `"Amazon Ember", "Open Sans", "Helvetica Neue", Roboto, Arial, sans-serif`,
  "font-mono": `Monaco, Menlo, Consolas, "Courier Prime", Courier, "Courier New", monospace`,
  bg: "#ffffff",
  "bg-sunken": "#ffffff",
  surface: "#ffffff",
  "surface-alt": "#f9f9fa",
  border: "#c6c6cd",
  "border-strong": "#8c8c94",
  text: "#0f141a",
  "text-muted": "#424650",
  "text-faint": "#656871",
  accent: "#006ce0",
  "accent-contrast": "#ffffff",
  focus: "#006ce0",
  link: "#006ce0",
  create: "#00802f",
  update: "#855900",
  delete: "#db0000",
  replace: "#7300e5",
  read: "#006ce0",
  forget: "#656871",
  "create-bg": "#effff1",
  ok: "#00802f",
  "ok-bg": "#effff1",
  "update-bg": "#fffef0",
  "delete-bg": "#fff5f5",
  "replace-bg": "#f7f0ff",
  "read-bg": "#f0fbff",
  "forget-bg": "#f3f3f7",
  "rep-bg": "#f6f6f9",
  "rep-border": "#b4b4bb",
  "topbar-bg": "#161d26",
  "topbar-text": "#dedee3",
  "topbar-muted": "#a4a4ad",
  "topbar-border": "#424650",
  "topbar-link": "#75cfff",
  mark: "#ff9900",
  shadow: "0 0 0 transparent",
  radius: "16px",
  "radius-sm": "8px",
  "radius-btn": "20px",
};

const AWS_DARK: Palette = {
  ...AWS_LIGHT,
  bg: "#161d26",
  "bg-sunken": "#161d26",
  surface: "#161d26",
  "surface-alt": "#1b232d",
  border: "#424650",
  "border-strong": "#656871",
  text: "#dedee3",
  "text-muted": "#c6c6cd",
  "text-faint": "#8c8c94",
  accent: "#42b4ff",
  "accent-contrast": "#0f141a",
  focus: "#42b4ff",
  link: "#42b4ff",
  create: "#2bb534",
  update: "#fbd332",
  delete: "#ff7a7a",
  replace: "#bf80ff",
  read: "#42b4ff",
  forget: "#a4a4ad",
  "create-bg": "rgba(43, 181, 52, 0.12)",
  ok: "#2bb534",
  // Half the create tint: faint text on a reviewed row keeps 4.5:1.
  "ok-bg": "rgba(43, 181, 52, 0.06)",
  "update-bg": "rgba(251, 211, 50, 0.1)",
  "delete-bg": "rgba(255, 122, 122, 0.12)",
  "replace-bg": "rgba(191, 128, 255, 0.12)",
  "read-bg": "rgba(66, 180, 255, 0.12)",
  "forget-bg": "rgba(164, 164, 173, 0.12)",
  "rep-bg": "#0f141a",
  "rep-border": "#656871",
  "topbar-bg": "#0f141a",
};

const PALETTES: Record<Skin, { light: Palette; dark: Palette }> = {
  terraform: { light: TERRAFORM_LIGHT, dark: TERRAFORM_DARK },
  github: { light: GITHUB_LIGHT, dark: GITHUB_DARK },
  aws: { light: AWS_LIGHT, dark: AWS_DARK },
};

/**
 * Colours alone do not make a page read as GitHub or the AWS console: the
 * shape of tabs, labels, buttons and containers does. These rules restyle the
 * shared markup per theme. Every selector is prefixed with the theme
 * attribute, so each block is inert under the other two.
 */
const TERRAFORM_LAYOUT = String.raw`
[data-skin="terraform"] .tab .n { opacity: 1; background: var(--forget-bg); border-radius: 5px; padding: 1px 6px; }
[data-skin="terraform"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; border-radius: 5px; }
[data-skin="terraform"] .pill, [data-skin="terraform"] .stat { border-radius: 5px; }
[data-skin="terraform"] .icon-btn { font-weight: 500; }
[data-skin="terraform"] .banner { border-left-width: 1px; border-radius: 6px; border-color: rgba(187, 90, 0, 0.35); }
[data-skin="terraform"] .banner.danger { border-color: rgba(229, 34, 40, 0.35); }
[data-skin="terraform"] .module > h3 { border-bottom-style: solid; }
[data-skin="terraform"] .badge { border-color: transparent; background: var(--forget-bg); border-radius: 5px; }
[data-skin="terraform"] .seg { border-radius: 5px; }
[data-skin="terraform"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); font-weight: 500; }
`;

const GITHUB_LAYOUT = String.raw`
[data-skin="github"] .ws-head h1 { font-weight: 600; letter-spacing: 0; }
[data-skin="github"] .tab { font-size: 14px; font-weight: 400; color: var(--text); border-radius: 0; }
[data-skin="github"] .tab:hover { background: none; border-bottom-color: var(--border); }
[data-skin="github"] .tab[aria-selected="true"] { color: var(--text); font-weight: 600; background: none; border-bottom-color: #fd8c73; }
[data-skin="github"][data-theme="dark"] .tab[aria-selected="true"] { border-bottom-color: #f78166; }
[data-skin="github"] .tab .n { opacity: 1; display: inline-block; min-width: 20px; padding: 0 6px; font-size: 12px; font-weight: 500; line-height: 18px; text-align: center; color: var(--text); background: rgba(129, 139, 152, 0.12); border-radius: 2em; }
[data-skin="github"] .tag { font-family: var(--font-ui); font-size: 12px; font-weight: 500; letter-spacing: 0; text-transform: capitalize; line-height: 18px; padding: 0 7px; border: 1px solid currentColor; border-radius: 2em; background: transparent; }
[data-skin="github"] .flag { border-radius: 2em; font-weight: 500; }
[data-skin="github"] .res, [data-skin="github"] .prov { border-left: 1px solid var(--border); }
/* Reviewed rows keep this grey header rather than the green tint, which
   would take the faint text below 4.5:1; the green edge and box remain. */
[data-skin="github"] .res > summary { background: var(--surface-alt); }
[data-skin="github"] .res > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .res .addr { font-weight: 600; }
[data-skin="github"] .dl { grid-template-columns: 28px minmax(0, 1fr); gap: 0; padding: 0; border-radius: 0; font-size: 12px; line-height: 20px; }
[data-skin="github"] .dl + .dl { margin-top: 0; }
[data-skin="github"] .dl-g { padding: 1px 0; }
[data-skin="github"] .dl-body { padding: 1px 10px; }
[data-skin="github"] .dl-add .dl-g { background: #aceebb; }
[data-skin="github"] .dl-remove .dl-g { background: #ffcecb; }
[data-skin="github"] .dl-update .dl-g { background: #fae17d; }
[data-skin="github"][data-theme="dark"] .dl-add .dl-g { background: rgba(46, 160, 67, 0.4); }
[data-skin="github"][data-theme="dark"] .dl-remove .dl-g { background: rgba(248, 81, 73, 0.4); }
[data-skin="github"][data-theme="dark"] .dl-update .dl-g { background: rgba(187, 128, 9, 0.4); }
[data-skin="github"] .stat { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .pill, [data-skin="github"] .icon-btn { border-radius: 6px; background: var(--surface-alt); color: var(--text); font-weight: 500; }
[data-skin="github"] .pill:hover, [data-skin="github"] .icon-btn:hover { border-color: var(--border-strong); }
[data-skin="github"] .pill[aria-pressed="true"] { background: var(--read-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
[data-skin="github"] button.stat[aria-pressed="true"] { background: var(--read-bg); color: var(--accent); }
/* Faint text on a row measures 4.27:1 in the light theme here; muted keeps 4.5:1. */
[data-skin="github"] .res .kind { color: var(--text-muted); }
[data-skin="github"] .banner { border-left-width: 1px; border-color: rgba(212, 167, 44, 0.4); }
[data-skin="github"] .banner.danger { border-color: rgba(255, 129, 130, 0.4); }
[data-skin="github"] .sidebar { background: var(--surface); }
[data-skin="github"] .sidebar h2 { font-size: 12px; text-transform: none; letter-spacing: 0; color: var(--text-muted); }
[data-skin="github"] .ws-link { position: relative; }
[data-skin="github"] .ws-link:hover { background: rgba(129, 139, 152, 0.1); }
[data-skin="github"] .ws-link.active { background: rgba(129, 139, 152, 0.1); border-color: transparent; box-shadow: none; }
[data-skin="github"] .ws-link.active::before { content: ""; position: absolute; left: -1px; top: 8px; bottom: 8px; width: 4px; border-radius: 6px; background: var(--accent); }
[data-skin="github"] .module > h3 { font-family: var(--font-ui); font-size: 14px; color: var(--text); border-bottom: 1px solid var(--border); }
[data-skin="github"] .grp > summary, [data-skin="github"] .grp > summary:hover { background: var(--surface-alt); }
[data-skin="github"] .rep-card > summary:hover { background: rgba(129, 139, 152, 0.12); }
/* On the card's grey ground faint text falls under 4.5:1 in the light theme, and an action
   colour on its tinted gutter does in both; GitHub draws a diff marker in the text colour. */
[data-skin="github"] .rep-card { --text-faint: var(--text-muted); }
[data-skin="github"] .rep-card .dl-g { color: var(--text); }
[data-skin="github"] .badge { border: none; background: rgba(129, 139, 152, 0.12); color: var(--text); font-weight: 500; border-radius: 2em; }
[data-skin="github"] .seg { border-radius: 6px; background: var(--surface-alt); }
[data-skin="github"] .seg button { color: var(--text); font-weight: 500; }
[data-skin="github"] .chip { border-radius: 6px; background: var(--surface); }
`;

const AWS_LAYOUT = String.raw`
[data-skin="aws"] .ws-head h1 { font-size: 24px; font-weight: 700; letter-spacing: 0; }
[data-skin="aws"] .tab { position: relative; font-size: 16px; font-weight: 700; border-bottom-width: 4px; border-radius: 0; }
[data-skin="aws"] .tab:hover { background: none; color: var(--accent); }
[data-skin="aws"] .tab[aria-selected="true"] { background: none; color: var(--accent); border-bottom-color: var(--accent); }
[data-skin="aws"] .tab + .tab::before { content: ""; position: absolute; left: 0; top: 25%; height: 50%; border-left: 1px solid var(--border); }
[data-skin="aws"] .tab .n { opacity: 1; font-size: 14px; font-weight: 400; color: var(--text-faint); }
[data-skin="aws"] .tag { font-family: var(--font-ui); font-size: 14px; font-weight: 400; letter-spacing: 0; text-transform: capitalize; padding: 0; border-radius: 0; background: transparent; }
[data-skin="aws"] .res, [data-skin="aws"] .prov { border-left: 1px solid var(--border); }
[data-skin="aws"] .res .addr { font-weight: 700; }
[data-skin="aws"] .stat { border-radius: 8px; }
[data-skin="aws"] .pill, [data-skin="aws"] .icon-btn { border: 2px solid var(--accent); background: var(--surface); color: var(--accent); font-weight: 700; border-radius: 20px; }
[data-skin="aws"] .pill { padding: 3px 14px; font-size: 13px; }
[data-skin="aws"] .pill:hover, [data-skin="aws"] .icon-btn:hover { background: var(--read-bg); }
[data-skin="aws"] .pill[aria-pressed="true"],
[data-skin="aws"] .icon-btn.rep-list[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .topbar .icon-btn { border: 1px solid var(--topbar-border); background: transparent; color: var(--topbar-text); border-radius: 8px; }
[data-skin="aws"] .topbar .icon-btn:hover { background: transparent; border-color: var(--topbar-muted); }
[data-skin="aws"] .search { border-color: var(--border-strong); }
[data-skin="aws"] .banner { border: 2px solid var(--update); border-radius: 12px; }
[data-skin="aws"] .banner.danger { border-color: var(--delete); }
[data-skin="aws"] .sidebar h2 { font-size: 18px; font-weight: 700; text-transform: none; letter-spacing: 0; color: var(--text); padding-bottom: 12px; margin-bottom: 8px; border-bottom: 1px solid var(--border); }
[data-skin="aws"] .ws-link, [data-skin="aws"] .ws-link.active { background: none; border-color: transparent; box-shadow: none; }
[data-skin="aws"] .ws-link:hover .name { color: var(--accent); }
[data-skin="aws"] .ws-link.active .name { color: var(--accent); font-weight: 700; }
[data-skin="aws"] .module > h3 { font-family: var(--font-ui); font-size: 18px; font-weight: 700; color: var(--text); border-bottom: none; }
[data-skin="aws"] .tree > .grp > summary .grp-name { font-family: var(--font-ui); font-size: 16px; font-weight: 700; }
[data-skin="aws"] .rep-title { font-size: 16px; font-weight: 700; }
[data-skin="aws"] .badge { border: none; background: none; padding: 0; color: var(--text-faint); font-size: 14px; font-weight: 400; }
[data-skin="aws"] .seg { border: 2px solid var(--border-strong); border-radius: 20px; }
/* 12px sides, not 14: with Hide reviewed beside Fold repeated changes the
   views still share one row at 1440px. */
[data-skin="aws"] .seg button { font-size: 13px; font-weight: 700; padding: 3px 12px; color: var(--text); }
[data-skin="aws"] .seg button[aria-pressed="true"] { background: var(--accent); color: var(--accent-contrast); }
[data-skin="aws"] .chip { border-radius: 8px; }
`;

/** Structural rules for every theme; see the comment above the blocks. */
export function skinLayouts(): string {
  return [TERRAFORM_LAYOUT, GITHUB_LAYOUT, AWS_LAYOUT].map((css) => css.trim()).join("\n\n");
}

/**
 * Each theme's touches on the banner and marks of a report drawn with
 * sensitive values shown, after its own banners and tags: only such a report
 * carries them (theme.ts `UNMASKED_STYLESHEET`).
 */
const UNMASKED_LAYOUT = String.raw`
[data-skin="terraform"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="terraform"] .sens { border-radius: 5px; font-weight: 500; }
[data-skin="github"] .unmasked { border-left-width: 1px; border-radius: 6px; }
[data-skin="aws"] .unmasked { border-width: 2px; border-radius: 12px; padding: 8px 14px; }
[data-skin="aws"] .sens { border-radius: 4px; font-weight: 700; }
`;

export function skinUnmaskedLayouts(): string {
  return UNMASKED_LAYOUT.trim();
}

function block(selector: string, palette: Palette): string {
  const body = Object.entries(palette)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join("\n");
  return `${selector} {\n${body}\n}`;
}

/** The custom-property blocks for every theme, light and dark. */
export function skinStylesheet(): string {
  const blocks: string[] = [];
  // The default theme is also the fallback for a document with no attribute.
  // `:root` and `[data-skin]` weigh the same, so its block has to come first:
  // placed after another theme's block, it would override that theme too.
  const order = [DEFAULT_SKIN, ...SKINS.filter((skin) => skin !== DEFAULT_SKIN)];
  for (const skin of order) {
    const light = skin === DEFAULT_SKIN ? `:root, [data-skin="${skin}"]` : `[data-skin="${skin}"]`;
    blocks.push(block(light, PALETTES[skin].light));
    blocks.push(block(`[data-skin="${skin}"][data-theme="dark"]`, PALETTES[skin].dark));
  }
  return blocks.join("\n\n");
}

export function skinPalette(skin: Skin, mode: "light" | "dark"): Readonly<Palette> {
  return PALETTES[skin][mode];
}
