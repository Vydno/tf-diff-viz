/**
 * HTML building blocks. Pages are written with the `html` tag, which escapes
 * every interpolated value unless it is itself `Html` built the same way, so
 * a value from the bucket cannot end up in a page unescaped by accident.
 */
import type { Counts, RunMeta } from "./meta";
import type { Site } from "./site";

export class Html {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export type Part = Html | string | number | boolean | null | undefined | readonly Part[];

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ENTITIES[c]!);
}

function renderPart(part: Part): string {
  if (part === null || part === undefined || part === false || part === true) return "";
  if (part instanceof Html) return part.value;
  if (Array.isArray(part)) return part.map(renderPart).join("");
  return esc(String(part));
}

export function html(strings: TemplateStringsArray, ...values: Part[]): Html {
  let out = strings[0]!;
  for (let i = 0; i < values.length; i++) out += renderPart(values[i]!) + strings[i + 1]!;
  return new Html(out);
}

/** Build a query string from already validated values (each still encoded). */
export function withQuery(path: string, query: Record<string, string | undefined>): string {
  const parts = Object.entries(query)
    .filter((e): e is [string, string] => e[1] !== undefined && e[1] !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length === 0 ? path : `${path}?${parts.join("&")}`;
}

export type Section = "runs" | "prs" | "workspaces" | "manual";

const FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="3" fill="#8250df"/></svg>');

export interface PageOptions {
  site: Site;
  title: string;
  section?: Section;
  body: Html;
  bodyClass?: string;
}

export function page({ site, title, section, body, bodyClass }: PageOptions): string {
  const nav = (id: Section, href: string, label: string) =>
    html`<a href="${href}"${section === id ? new Html(' aria-current="page"') : ""}>${label}</a>`;
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<title>${title} · tf-diff-viz</title>
<link rel="icon" href="${FAVICON}">
<link rel="stylesheet" href="${site.stylesheet()}">
</head>
<body${bodyClass ? html` class="${bodyClass}"` : ""}>
<a class="skip" href="#main">Skip to content</a>
<header class="top">${site.host ? html`
<a href="${site.host.href}">← ${site.host.label}</a>` : ""}
<a class="brand" href="${site.home()}"><span class="brand-mark" aria-hidden="true"></span>tf-diff-viz</a>
<nav aria-label="Sections">${nav("runs", site.home(), "Runs")}${nav("prs", site.pulls(), "Pull requests")}${nav("manual", site.scope("manual"), "Manual")}${nav("workspaces", site.workspaces(), "Workspaces")}</nav>
</header>
${body}
</body>
</html>
`.value;
}

export function scopeLabel(scope: string): string {
  return scope === "manual" ? "Manual" : `PR #${scope.slice(3)}`;
}

export function shortSha(sha: string): Html {
  return html`<code title="${sha}">${sha.slice(0, 7)}</code>`;
}

const COUNT_PARTS: { key: keyof Counts; sign: string; word: string }[] = [
  { key: "create", sign: "+", word: "to create" },
  { key: "update", sign: "~", word: "to update" },
  { key: "delete", sign: "−", word: "to destroy" },
  { key: "replace", sign: "±", word: "to replace" },
];

export function countBadges(meta: RunMeta): Html {
  const shown = COUNT_PARTS.filter((p) => meta.counts[p.key] > 0);
  if (shown.length === 0) return meta.hasChanges ? html`<span class="muted">changes outside resources</span>` : html`<span class="muted">No changes</span>`;
  return html`${shown.map(
    (p) => html`<span class="n ${p.key}" title="${meta.counts[p.key]} ${p.word}">${p.sign}${meta.counts[p.key]}<span class="sr"> ${p.word}</span></span>`,
  )}`;
}

export function flags(meta: RunMeta): Html {
  return html`${meta.destructive ? html`<span class="flag destructive" title="Destroys or replaces resources">destructive</span>` : ""}${
    meta.sensitive ? html`<span class="flag unmasked" title="This report shows sensitive values unmasked">unmasked</span>` : ""
  }`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function absoluteTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

export function relativeTime(ms: number, now: number): string {
  const seconds = Math.floor((now - ms) / 1000);
  if (seconds < -60) return absoluteTime(ms);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 30 * 86400) return `${Math.floor(seconds / 86400)} d ago`;
  return absoluteTime(ms).slice(0, 10);
}

export function timeEl(meta: Pick<RunMeta, "createdAt" | "createdMs">, now: number): Html {
  if (meta.createdAt === undefined || meta.createdMs === undefined) return html`<span class="muted">time unknown</span>`;
  return html`<time datetime="${meta.createdAt}" title="${absoluteTime(meta.createdMs)}">${relativeTime(meta.createdMs, now)}</time>`;
}
