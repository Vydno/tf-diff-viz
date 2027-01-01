/**
 * The worker's pages. Server-rendered, no script; every value from the bucket
 * goes through the `html` tag (escaped) and every link is either built from
 * parts that matched the layout grammar, by `Site`, or a validated https URL.
 */
import {
  absoluteTime,
  countBadges,
  flags,
  html,
  Html,
  page,
  scopeLabel,
  shortSha,
  timeEl,
  type Section,
} from "./html";
import { sandboxTokens, type SandboxMode } from "./http";
import { runKey, splitRun, type RunRef } from "./layout";
import { LIMITS } from "./limits";
import { forgeLinks, type RunMeta } from "./meta";
import type { Site } from "./site";
import type { Attempts, HomePage, ListedNames, MetaResult, Neighbours, ScopePage, WorkspacePage } from "./store";

interface Group {
  scope: string;
  sha: string;
  run: string;
  metas: RunMeta[];
  /** Workspaces of the run whose metadata is missing or unreadable. */
  unreadable: { slug: string; status: "missing" | "invalid" | "unread" }[];
  /** Set when only part of the run's directory was listed, to a workspace whose page lists the others. */
  cutAt?: string;
}

function newest(metas: readonly RunMeta[]): RunMeta | undefined {
  let best: RunMeta | undefined;
  for (const m of metas) if (m.createdMs !== undefined && (best?.createdMs === undefined || m.createdMs > best.createdMs)) best = m;
  return best ?? metas[0];
}

function commitLink(site: Site, scope: string, sha: string): Html {
  return html`<a href="${site.scope(scope, { sha })}">${shortSha(sha)}</a>`;
}

function runCard(site: Site, group: Group, now: number, showScope: boolean): Html {
  const lead = newest(group.metas);
  const anyDestructive = group.metas.some((m) => m.destructive);
  const anyUnmasked = group.metas.some((m) => m.sensitive);
  const metas = [...group.metas].sort((a, b) => (a.workspace < b.workspace ? -1 : a.workspace > b.workspace ? 1 : 0));
  return html`<section class="run" aria-label="${scopeLabel(group.scope)} run ${group.run}">
<div class="run-head">
${showScope ? html`<a class="scope" href="${site.scope(group.scope)}">${scopeLabel(group.scope)}</a>` : ""}
<span>commit ${commitLink(site, group.scope, group.sha)}</span>
${lead?.ref ? html`<span class="branch" title="${lead.ref}">${lead.ref}</span>` : ""}
${lead?.actor ? html`<span class="who">by ${lead.actor}</span>` : ""}
<span class="muted">run ${lead?.runUrl ? html`<a href="${lead.runUrl}" rel="noopener noreferrer">${group.run}</a>` : group.run}</span>
${anyDestructive ? html`<span class="flag destructive">destructive</span>` : ""}${anyUnmasked ? html`<span class="flag unmasked" title="At least one report of this run shows sensitive values unmasked">unmasked</span>` : ""}
<span class="when">${lead ? timeEl(lead, now) : ""}</span>
</div>
<table class="ws">
${metas.map(
  (m) => html`<tr>
<td class="name"><a href="${site.view(m)}" title="${m.slug}">${m.workspace}</a></td>
<td class="changes">${countBadges(m)}</td>
<td class="flags">${flags(m)}</td>
</tr>`,
)}
${group.unreadable.map(
  (u) => html`<tr>
<td class="name"><a href="${site.view({ scope: group.scope, sha: group.sha, run: group.run, slug: u.slug })}">${u.slug}</a></td>
<td class="changes muted" colspan="2">${u.status === "unread" ? "details not loaded on this page" : u.status === "missing" ? "no run.json" : "run.json could not be read"}</td>
</tr>`,
)}
</table>
${
  group.cutAt === undefined
    ? ""
    : html`<p class="note">This page looked at only part of this run, so more workspaces are not listed. <a href="${site.view({ scope: group.scope, sha: group.sha, run: group.run, slug: group.cutAt })}">Its run page</a> lists up to 1000.</p>`
}
</section>`;
}

/** Cursor-paged lists only run forwards, so their way back is "Newest", the first page. */
function pager(newer: string | undefined, older: string | undefined, newerLabel = "← Newest"): Html {
  if (!newer && !older) return html``;
  return html`<nav class="pager" aria-label="Pages">
<span>${newer ? html`<a class="btn" href="${newer}">${newerLabel}</a>` : ""}</span>
<span>${older ? html`<a class="btn" href="${older}" rel="next">Older →</a>` : ""}</span>
</nav>`;
}

function main(content: Html): Html {
  return html`<main id="main" class="wrap">
${content}
</main>`;
}

function skippedNote(count: number): Html {
  if (count === 0) return html``;
  return html`<p class="note">${count} ${count === 1 ? "entry was" : "entries were"} skipped: missing or malformed metadata.</p>`;
}

export function homePage(site: Site, data: HomePage, now: number, paged: boolean): string {
  const groups = data.runs.map(({ scope, sha, run, legs, complete }) => {
    const group: Group = { scope, sha, run, metas: [], unreadable: [], cutAt: complete ? undefined : legs[0]?.slug };
    for (const { slug, result } of legs) {
      if (result.status === "ok") group.metas.push(result.meta);
      else group.unreadable.push({ slug, status: result.status });
    }
    return group;
  });
  const notes: Html[] = [];
  if (data.workspaces > data.merged || !data.complete) {
    notes.push(
      html`<p class="note">This bucket has ${data.workspaces}${data.complete ? "" : "+"} workspaces; recent runs are merged from the first ${data.merged} (by name). Use pull request or workspace pages for the rest.</p>`,
    );
  }
  const body = main(html`<h1>Recent runs</h1>
${notes}
${skippedNote(data.skipped)}
${groups.length === 0 ? html`<p class="muted">${data.next ? "No runs on this page." : paged ? "No older runs." : "No runs yet. Reports appear here once the action uploads them."}</p>` : ""}
${groups.map((g) => runCard(site, g, now, true))}
${pager(paged ? site.home() : undefined, data.next ? site.home({ after: data.next }) : undefined)}`);
  return page({ site, title: "Recent runs", section: "runs", body });
}

export function scopePage(site: Site, scope: string, sha: string | undefined, pageNumber: number, data: ScopePage, now: number): string {
  const first = data.runs.flatMap((r) => r.results).find((r) => r.result.status === "ok")?.result as { meta: RunMeta } | undefined;
  const links = first ? forgeLinks(first.meta) : {};
  const title = scope === "manual" ? "Manual runs" : `Pull request #${scope.slice(3)}`;
  let skipped = 0;
  const cards = data.runs.map(({ run, results }) => {
    const group: Group = { scope, sha: run.sha, run: run.run, metas: [], unreadable: [] };
    const read = new Set<string>();
    for (const { slug, result } of results) {
      read.add(slug);
      if (result.status === "ok") group.metas.push(result.meta);
      else {
        skipped++;
        group.unreadable.push({ slug, status: result.status });
      }
    }
    for (const slug of run.withMeta) if (!read.has(slug)) group.unreadable.push({ slug, status: "unread" });
    for (const slug of run.reportOnly) group.unreadable.push({ slug, status: "missing" });
    return runCard(site, group, now, false);
  });
  const pageLink = (n: number) => site.scope(scope, { sha, page: n > 1 ? String(n) : undefined });
  const commits =
    sha === undefined && data.commits.length > 0
      ? html`<h2>Commits</h2>
<table class="commits">
${data.commits.map(
  (c) => html`<tr><td>${commitLink(site, scope, c.sha)}</td><td class="muted">${c.runs} ${c.runs === 1 ? "run" : "runs"}</td><td class="muted">${c.workspaces} workspace ${c.workspaces === 1 ? "report" : "reports"}</td></tr>`,
)}
</table>
<h2>Runs</h2>`
      : "";
  const body = main(html`<h1>${title}${links.pr ? html` <a class="btn" href="${links.pr}" rel="noopener noreferrer">View on GitHub</a>` : ""}</h1>
${sha ? html`<p class="note">Showing commit ${shortSha(sha)}${links.commit ? html` (<a href="${links.commit}" rel="noopener noreferrer">on GitHub</a>)` : ""}. <a href="${site.scope(scope)}">All commits</a></p>` : ""}
${data.complete ? "" : html`<p class="note">This scope holds more than ${LIMITS.scopeListPages * 1000} objects; only runs found in the first ${LIMITS.scopeListPages * 1000} keys (in commit order, not time) are listed. Workspace pages show the full history.</p>`}
${skippedNote(skipped)}
${data.runs.length === 0 ? html`<p class="muted">No runs here.</p>` : ""}
${commits}
${cards}
${pager(pageNumber > 1 ? pageLink(pageNumber - 1) : undefined, pageNumber < data.pages ? pageLink(pageNumber + 1) : undefined, "← Newer")}`);
  return page({ site, title: sha ? `${title} · ${sha.slice(0, 7)}` : title, section: scope === "manual" ? "manual" : "prs", body });
}

export function namesPage(site: Site, kind: "prs" | "workspaces", names: readonly string[], complete: boolean): string {
  const title = kind === "prs" ? "Pull requests" : "Workspaces";
  const items =
    kind === "prs"
      ? names.filter((s) => s !== "manual").map((s) => html`<li><a href="${site.scope(s)}">${scopeLabel(s)}</a></li>`)
      : names.map((s) => html`<li><a href="${site.workspace(s)}">${s}</a></li>`);
  const body = main(html`<h1>${title}</h1>
${complete ? "" : html`<p class="note">Only the first ${LIMITS.catalogueListPages * 1000} are listed.</p>`}
${items.length === 0 ? html`<p class="muted">None yet.</p>` : html`<ul class="names">${items}</ul>`}
${kind === "prs" && names.includes("manual") ? html`<p><a href="${site.scope("manual")}">Manual runs</a> (not tied to a pull request)</p>` : ""}`);
  return page({ site, title, section: kind === "prs" ? "prs" : "workspaces", body });
}

export function workspacePage(site: Site, slug: string, data: WorkspacePage, now: number, paged: boolean): string {
  const label = data.metas[0]?.workspace ?? slug;
  const rows = data.metas.map((m) => {
    return html`<tr>
<td class="name"><a href="${site.view(m)}">${scopeLabel(m.scope)} · ${m.sha.slice(0, 7)}</a></td>
<td>${m.ref ? html`<span class="branch muted" title="${m.ref}">${m.ref}</span>` : ""}${m.actor ? html` <span class="muted">by ${m.actor}</span>` : ""}</td>
<td class="changes">${countBadges(m)}</td>
<td class="flags">${flags(m)}</td>
<td class="time">${timeEl(m, now)}</td>
</tr>`;
  });
  const body = main(html`<h1>${label}${label !== slug ? html` <span class="muted"><code>${slug}</code></span>` : ""}</h1>
${skippedNote(data.skipped)}
${rows.length === 0 ? html`<p class="muted">${data.next ? "No runs on this page." : paged ? "No older runs." : "No runs for this workspace."}</p>` : html`<div class="run"><table class="ws">${rows}</table></div>`}
${pager(paged ? site.workspace(slug) : undefined, data.next ? site.workspace(slug, { cursor: data.next }) : undefined)}`);
  return page({ site, title: label, section: "workspaces", body });
}

export interface ViewData {
  ref: RunRef;
  meta: MetaResult;
  hasReport: boolean;
  siblings: ListedNames;
  neighbours: Neighbours;
  attempts: Attempts;
}

function neighbourLink(site: Site, n: Neighbours["newer"], label: string, rel: string): Html {
  if (!n) return html``;
  return html`<a href="${site.view(n)}" rel="${rel}" title="${n.createdMs !== undefined ? absoluteTime(n.createdMs) : n.run}">${label}</a>`;
}

/**
 * Links to other attempts of the run: this workspace's pages, and the newest
 * page of each workspace this attempt has none for. Only what is in the
 * bucket: why an attempt has no page for a workspace is not recorded there.
 */
function attemptLinks(site: Site, ref: RunRef, siblings: ListedNames, attempts: Attempts): Html {
  const seen = new Set(siblings.names);
  const links: Html[] = [];
  for (const leg of attempts.legs) {
    const same = leg.slug === ref.slug;
    // With the run's own list cut short, a workspace not on it may still be in this attempt.
    if (!same && (!siblings.complete || seen.has(leg.slug))) continue;
    seen.add(leg.slug);
    links.push(html` <a href="${site.view({ ...ref, run: leg.run, slug: leg.slug })}">${same ? "" : `${leg.slug}, `}attempt ${leg.attempt}</a>`);
  }
  if (links.length === 0) return attemptsNote(attempts);
  return html`<nav class="meta" aria-label="Other attempts of this run"><span>This is attempt ${splitRun(ref.run).attempt}. Also in this run:</span>${links}</nav>${attemptsNote(attempts)}`;
}

function attemptsNote({ complete }: Attempts): Html {
  return complete ? html`` : html`<p class="note">This run has too many reports to search in full, so links to other attempts may be missing.</p>`;
}

/** A page asked for under an attempt that has none for the workspace, when another attempt does. */
export function otherAttemptPage(site: Site, ref: RunRef, attempts: Attempts): string {
  const { id, attempt } = splitRun(ref.run);
  const body = main(html`<h1>No report from attempt ${attempt}</h1>
<p>Attempt ${attempt} of run ${id} has no report for <code>${ref.slug}</code>. Its job may not have been part of the re-run, or may have ended before the report. These attempts have one:</p>
<ul>${attempts.legs.map((leg) => html`<li><a href="${site.view({ ...ref, run: leg.run })}">Attempt ${leg.attempt}</a></li>`)}</ul>
${attemptsNote(attempts)}
<p><a href="${site.workspace(ref.slug)}">History of ${ref.slug}</a></p>`);
  return page({ site, title: `No report from attempt ${attempt}`, body });
}

export function viewPage(site: Site, data: ViewData, now: number, mode: SandboxMode): string {
  const { ref } = data;
  const meta = data.meta.status === "ok" ? data.meta.meta : undefined;
  const label = meta?.workspace ?? ref.slug;
  const links = meta ? forgeLinks(meta) : {};
  const tabs = data.siblings.names.includes(ref.slug) ? data.siblings.names : [...data.siblings.names, ref.slug].sort();
  const body = html`<div class="viewbar">
<nav class="crumbs" aria-label="Breadcrumbs">
<a href="${site.home()}">Runs</a><span class="sep">/</span>
<a href="${site.scope(ref.scope)}">${scopeLabel(ref.scope)}</a><span class="sep">/</span>
${commitLink(site, ref.scope, ref.sha)}<span class="sep">/</span>
<span class="muted">run ${ref.run}</span><span class="sep">/</span>
<a class="here" href="${site.workspace(ref.slug)}" title="History of ${ref.slug}">${label}</a>
</nav>
<div class="meta">
${meta ? html`${countBadges(meta)}${flags(meta)}` : html`<span class="flag">${data.meta.status === "missing" ? "no run.json" : "run.json could not be read"}</span>`}
${meta?.ref ? html`<span class="branch" title="${meta.ref}">${meta.ref}</span>` : ""}
${meta?.actor ? html`<span>by ${meta.actor}</span>` : ""}
${meta ? timeEl(meta, now) : ""}
<span class="end">
${neighbourLink(site, data.neighbours.older, "← Previous run", "prev")}
${neighbourLink(site, data.neighbours.newer, "Next run →", "next")}
${meta?.runUrl ? html`<a href="${meta.runUrl}" rel="noopener noreferrer">View run on GitHub</a>` : ""}
${links.pr ? html`<a href="${links.pr}" rel="noopener noreferrer">Pull request</a>` : ""}
${data.hasReport ? html`<a href="${site.raw(ref)}">Open report alone</a>` : ""}
</span>
</div>
${data.neighbours.complete ? "" : html`<p class="note">The index of this workspace is too long to search in full, so a link to the previous or next run may be missing. <a href="${site.workspace(ref.slug)}">History of ${ref.slug}</a></p>`}
${data.siblings.complete ? "" : html`<p class="note">This run has more workspaces than the ${tabs.length} listed here.</p>`}
${
  tabs.length > 1
    ? html`<nav class="tabs" aria-label="Workspaces of this run">${tabs.map((slug) =>
        slug === ref.slug
          ? html`<a href="${site.view({ ...ref, slug })}" aria-current="page">${slug}</a>`
          : html`<a href="${site.view({ ...ref, slug })}">${slug}</a>`,
      )}</nav>`
    : ""
}
${attemptLinks(site, ref, data.siblings, data.attempts)}
</div>
${
  data.hasReport
    ? html`<iframe id="main" class="report" src="${site.raw(ref)}" title="Plan report: ${label}" sandbox="${sandboxTokens(mode)}" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>`
    : html`<main id="main" class="missing"><p>The report <code>${runKey(ref, "index.html")}</code> is not in the bucket (it may have expired).</p></main>`
}`;
  return page({ site, title: `${label} · ${scopeLabel(ref.scope)}`, body, bodyClass: "view" });
}

export function messagePage(site: Site, title: string, message: string, section?: Section): string {
  return page({ site, title, section, body: main(html`<h1>${title}</h1><p class="muted">${message}</p><p><a href="${site.home()}">Back to recent runs</a></p>`) });
}
