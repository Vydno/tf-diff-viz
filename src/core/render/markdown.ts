import {
  COUNTED_ACTIONS,
  destructiveChanges,
  totalChanges,
  type AggregateReport,
  type AttrChange,
  type ChangeAction,
  type Counts,
  type ResourceChange,
  type WorkspaceReport,
} from "../types";
import { escapeTableCell, safeHttpUrl, truncate } from "../util";
import { ACTION_GLYPH, ACTION_VERB, attrChangeText, attrGlyph, actionReasonText } from "./format";

/** GitHub rejects issue comments longer than this. */
export const GITHUB_COMMENT_LIMIT = 65536;
/** A job summary file may be up to 1 MiB. */
export const GITHUB_SUMMARY_LIMIT = 1024 * 1024;
/** `output.text` and `output.summary` on a check run. */
export const GITHUB_CHECK_TEXT_LIMIT = 65535;

/** Hidden marker used to find and update our own comment on re-runs. */
export const DEFAULT_MARKER = "tf-diff-viz";

export type DetailLevel = "full" | "resources" | "summary";

export interface MarkdownOptions {
  title?: string;
  marker?: string;
  /** Hard character budget; the renderer degrades detail to fit. */
  maxLength?: number;
  /** Link back to the workflow run. */
  runUrl?: string;
  /** Include the per-workspace drift section. */
  includeDrift?: boolean;
  /**
   * Workspaces that were expected but never reported, usually because their
   * plan job failed. Called out explicitly so a red matrix job cannot quietly
   * disappear from the summary.
   */
  missingWorkspaces?: string[];
  /**
   * Emit the hidden marker. Off for check run output, which is addressed by
   * name rather than by searching the body.
   */
  includeMarker?: boolean;
}

export function commentMarker(marker: string): string {
  return `<!-- ${marker} -->`;
}

/**
 * Workspace labels come from user config and land inside `<summary>` and table
 * cells, so they must not be able to open a tag or break the row.
 */
function safeLabel(value: string): string {
  return escapeTableCell(value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"));
}

/**
 * "2 to add, 1 to change, 3 to destroy".
 *
 * Data source reads are excluded on purpose: terraform leaves them out of its
 * own `Plan:` line because reading state changes nothing.
 */
export function changeSentence(counts: Counts): string {
  const parts = COUNTED_ACTIONS.filter((action) => action !== "read" && counts[action] > 0).map(
    (action) => `${counts[action]} ${ACTION_VERB[action]}`,
  );
  return parts.length > 0 ? parts.join(", ") : "no changes";
}

export function workspaceStatusIcon(ws: WorkspaceReport): string {
  if (ws.errored) return "❌";
  if (destructiveChanges(ws.counts) > 0) return "⚠️";
  if (totalChanges(ws.counts) > 0) return "📝";
  return "✅";
}

/**
 * Map a change onto a character that GitHub's `diff` syntax highlighter
 * colours: `+` green, `-` red, `!` orange, `@@ … @@` purple.
 */
function diffGlyph(attr: AttrChange): string {
  const glyph = attrGlyph(attr);
  return glyph === "~" ? "!" : glyph;
}

function resourceHeaderLine(res: ResourceChange): string {
  const bits = [`${ACTION_GLYPH[res.action]} ${res.action}`, res.address];
  if (res.action === "replace") {
    bits.push(res.createBeforeDestroy ? "(create before destroy)" : "(destroy then create)");
  }
  if (res.importId) bits.push(`(import ${res.importId})`);
  if (res.previousAddress) bits.push(`(moved from ${res.previousAddress})`);
  return `@@ ${bits.join("  ")} @@`;
}

function resourceBlock(res: ResourceChange, withAttrs: boolean): string {
  const lines: string[] = [resourceHeaderLine(res)];

  const reason = actionReasonText(res.actionReason);
  if (reason) lines.push(`# ${reason}`);

  if (withAttrs) {
    for (const attr of res.attrs) {
      const value = attrChangeText(attr, { maxLength: 160 });
      const forces = attr.forcesReplacement ? "  # forces replacement" : "";
      lines.push(`${diffGlyph(attr)} ${attr.path} = ${value}${forces}`);
    }
    if (res.unchangedCount > 0) {
      lines.push(`# (${res.unchangedCount} unchanged attribute${res.unchangedCount === 1 ? "" : "s"} hidden)`);
    }
    if (res.attrsTruncated) lines.push("# attribute list truncated");
  }

  return lines.join("\n");
}

function fencedDiff(body: string): string {
  if (body.trim() === "") return "";
  // A plan value may itself contain backticks. The fence has to be longer than
  // any run inside it, or the value would close the block and the rest would
  // be rendered as markdown.
  const longest = (body.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 0);
  const fence = "`".repeat(Math.max(3, longest + 1));
  return [`${fence}diff`, body, fence].join("\n");
}

function workspaceBody(ws: WorkspaceReport, level: DetailLevel, options: MarkdownOptions): string {
  if (level === "summary") return "";

  const sections: string[] = [];

  // Data source reads are left out unless the plan was parsed with
  // `includeDataSources`; then they follow the changes in the same block.
  const listed = ws.dataReadsInMarkdown ? [...ws.resources, ...(ws.dataReads ?? [])] : ws.resources;

  if (listed.length === 0) {
    sections.push("_No resource changes._");
  } else {
    const blocks = listed.map((res) => resourceBlock(res, level === "full"));
    sections.push(fencedDiff(blocks.join("\n\n")));
  }

  if (ws.resourcesTruncated) {
    sections.push(
      `_Showing ${ws.resourcesTruncated.shown} of ${ws.resourcesTruncated.total} changed resources._`,
    );
  }

  // Reads are capped separately from the changes; every `read` lands in
  // `dataReads`, so a shortfall means the list was cut.
  const readsShown = (ws.dataReads ?? []).length;
  if (ws.dataReadsInMarkdown && ws.counts.read > readsShown) {
    sections.push(`_Showing ${readsShown} of ${ws.counts.read} data source reads._`);
  }

  if (level === "full" && ws.outputs.length > 0) {
    const lines = ws.outputs.map((output) => {
      const attr: AttrChange = {
        path: output.name,
        segments: [output.name],
        kind: output.action === "create" ? "add" : output.action === "delete" ? "remove" : "update",
        before: output.before,
        after: output.after,
        beforeSensitive: output.sensitive,
        afterSensitive: output.sensitive,
        unknown: output.unknown,
        forcesReplacement: false,
      };
      return `${diffGlyph(attr)} ${output.name} = ${attrChangeText(attr, { maxLength: 160 })}`;
    });
    sections.push(`**Outputs**\n\n${fencedDiff(lines.join("\n"))}`);
  }

  if (level === "full" && (options.includeDrift ?? true) && ws.drift.length > 0) {
    const blocks = ws.drift.map((res) => resourceBlock(res, true));
    sections.push(`**Drift detected outside terraform**\n\n${fencedDiff(blocks.join("\n\n"))}`);
  }

  return sections.filter(Boolean).join("\n\n");
}

function summaryTable(report: AggregateReport): string {
  const anyReport = report.workspaces.some((ws) => ws.reportUrl);
  const header = anyReport
    ? "| | Workspace | Add | Change | Replace | Destroy | Report |"
    : "| | Workspace | Add | Change | Replace | Destroy |";
  const divider = anyReport
    ? "|:--:|---|--:|--:|--:|--:|---|"
    : "|:--:|---|--:|--:|--:|--:|";

  const rows = report.workspaces.map((ws) => {
    const cells = [
      workspaceStatusIcon(ws),
      safeLabel(ws.label),
      String(ws.counts.create),
      String(ws.counts.update),
      String(ws.counts.replace),
      String(ws.counts.delete),
    ];
    if (anyReport) cells.push(safeHttpUrl(ws.reportUrl) ? `[open](${safeHttpUrl(ws.reportUrl)})` : "–");
    return `| ${cells.join(" | ")} |`;
  });

  return [header, divider, ...rows].join("\n");
}

function buildComment(report: AggregateReport, level: DetailLevel, options: MarkdownOptions): string {
  const marker = options.marker ?? DEFAULT_MARKER;
  const title = options.title ?? "Terraform plan";
  const multi = report.workspaces.length > 1;

  const parts: string[] = [];
  if (options.includeMarker ?? true) parts.push(commentMarker(marker));
  parts.push(`### ◈ ${title}`, "");

  const missing = options.missingWorkspaces ?? [];

  if (report.workspaces.length === 0 && missing.length === 0) {
    parts.push("_No terraform plans were found for this run._");
    return parts.join("\n");
  }

  if (multi) {
    parts.push(summaryTable(report), "");
  }

  parts.push(`**${changeSentence(report.counts)}.**`, "");

  const destructive = destructiveChanges(report.counts);
  if (destructive > 0) {
    parts.push(
      "> [!WARNING]",
      `> ${destructive} resource${destructive === 1 ? "" : "s"} will be destroyed or replaced.`,
      "",
    );
  }
  if (report.workspaces.some((ws) => ws.errored)) {
    parts.push("> [!CAUTION]", "> At least one plan errored, so the diff below may be incomplete.", "");
  }
  if (missing.length > 0) {
    parts.push(
      "> [!CAUTION]",
      `> No plan was reported for ${missing.map((name) => `\`${name}\``).join(", ")}. ` +
        "Those jobs most likely failed, so this summary is incomplete.",
      "",
    );
  }

  if (level !== "summary") {
    for (const ws of report.workspaces) {
      const body = workspaceBody(ws, level, options);
      if (multi) {
        const open = destructiveChanges(ws.counts) > 0 ? " open" : "";
        const heading = `${workspaceStatusIcon(ws)} <b>${safeLabel(ws.label)}</b> — ${changeSentence(ws.counts)}`;
        parts.push(`<details${open}><summary>${heading}</summary>\n\n${body}\n\n</details>`, "");
      } else {
        if (safeHttpUrl(ws.reportUrl)) parts.push(`[Open the full report](${safeHttpUrl(ws.reportUrl)})`, "");
        parts.push(body, "");
      }
    }
  } else {
    parts.push("_The diff is too large for a comment. Open the full report or the job summary._", "");
  }

  const footer: string[] = [];
  if (safeHttpUrl(options.runUrl)) footer.push(`[workflow run](${safeHttpUrl(options.runUrl)})`);
  if (report.meta.sha) footer.push(`\`${report.meta.sha.slice(0, 7)}\``);
  footer.push(`updated ${report.generatedAt.replace("T", " ").slice(0, 19)} UTC`);
  parts.push("---", `<sub>${footer.join(" · ")} · generated by tf-diff-viz</sub>`);

  return parts.join("\n");
}

/**
 * Render the PR comment, progressively dropping detail until it fits inside
 * `maxLength`. GitHub silently rejects oversized comments, so this must never
 * return something too long.
 */
export function renderComment(
  report: AggregateReport,
  options: MarkdownOptions = {},
): { body: string; level: DetailLevel } {
  const limit = options.maxLength ?? GITHUB_COMMENT_LIMIT - 2000;
  const levels: DetailLevel[] = ["full", "resources", "summary"];

  let last = "";
  for (const level of levels) {
    last = buildComment(report, level, options);
    if (last.length <= limit) return { body: last, level };
  }

  // Even the summary overflowed (hundreds of workspaces); hard truncate.
  return { body: truncate(last, limit), level: "summary" };
}

/** Job summaries get a far bigger budget, so they almost always render in full. */
export function renderJobSummary(report: AggregateReport, options: MarkdownOptions = {}): string {
  return renderComment(report, {
    ...options,
    maxLength: options.maxLength ?? GITHUB_SUMMARY_LIMIT - 4096,
  }).body;
}

/** Title, summary and body for a single workspace's check run. */
export function renderCheckOutput(
  ws: WorkspaceReport,
  options: MarkdownOptions = {},
): { title: string; summary: string; text: string } {
  const title = ws.errored ? `Plan errored — ${changeSentence(ws.counts)}` : changeSentence(ws.counts);

  const summaryLines: string[] = [`### ${workspaceStatusIcon(ws)} ${ws.label}`, ""];
  if (ws.directory) summaryLines.push(`Directory: \`${ws.directory}\``);
  if (ws.workspace) summaryLines.push(`Workspace: \`${ws.workspace}\``);
  summaryLines.push(`Terraform: \`${ws.terraformVersion}\``, "", `**${changeSentence(ws.counts)}.**`);
  if (safeHttpUrl(ws.reportUrl)) summaryLines.push("", `[Open the full visual diff](${safeHttpUrl(ws.reportUrl)})`);
  if (destructiveChanges(ws.counts) > 0) {
    summaryLines.push(
      "",
      "> [!WARNING]",
      `> ${destructiveChanges(ws.counts)} resource(s) will be destroyed or replaced.`,
    );
  }

  let text = "";
  for (const level of ["full", "resources"] as DetailLevel[]) {
    text = workspaceBody(ws, level, options);
    if (text.length <= GITHUB_CHECK_TEXT_LIMIT - 500) break;
  }

  return {
    title: truncate(title, 255),
    summary: truncate(summaryLines.join("\n"), GITHUB_CHECK_TEXT_LIMIT),
    text: truncate(text, GITHUB_CHECK_TEXT_LIMIT),
  };
}

/** Exposed for the aggregate action, which needs the action list for outputs. */
export function actionsWithChanges(counts: Counts): ChangeAction[] {
  return COUNTED_ACTIONS.filter((action) => counts[action] > 0);
}
