import {
  COUNTED_ACTIONS,
  destructiveChanges,
  totalChanges,
  type AggregateReport,
  type AttrChange,
  type ChangeAction,
  type Counts,
  type RepeatedChange,
  type ResourceChange,
  type WorkspaceReport,
} from "../types";
import { moduleAddress } from "../modules";
import { grouped, plural } from "../outputs";
import { utf8Length } from "../hash";
import { safeHttpUrl, truncate } from "../util";
import { ACTION_GLYPH, ACTION_VERB, attrChangeText, attrGlyph, actionReasonText } from "./format";
import { BUMP_LABEL, isMajor } from "./modules";

/** GitHub rejects issue comments longer than this many characters. */
export const GITHUB_COMMENT_LIMIT = 65536;
/** A step's job summary file may be up to 1 MiB (bytes). */
export const GITHUB_SUMMARY_LIMIT = 1024 * 1024;
/** `output.text` and `output.summary` on a check run. */
export const GITHUB_CHECK_TEXT_LIMIT = 65535;

/** Hidden marker used to find and update our own comment on re-runs. */
export const DEFAULT_MARKER = "tf-diff-viz";

/**
 * How much of the plan the markdown holds. "full": every change with its
 * attributes, outputs and drift. "resources": every change, one line each.
 * "summary": the summary format of a large plan (`summaryMarkdown`).
 */
export type DetailLevel = "full" | "resources" | "summary";

export interface MarkdownOptions {
  title?: string;
  marker?: string;
  /**
   * Hard budget; the renderer degrades detail to fit. Characters (UTF-16
   * code units) for the comment, UTF-8 bytes for the job summary and the
   * check run.
   */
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

/* ------------------------------------------------------------------ *
 * units: what each output's limit counts
 * ------------------------------------------------------------------ */

type Measure = (text: string) => number;
/** JavaScript string length: UTF-16 code units, never fewer than the characters (code points) GitHub counts. */
const UNITS: Measure = (text) => text.length;
/** UTF-8 bytes, never fewer than UTF-16 code units or characters. */
const BYTES: Measure = (text) => utf8Length(text);

/** Where the markdown goes: it decides the limit's unit and the words that say what is left out. */
type Target = "comment" | "job" | "check";

/**
 * A comment's limit is in characters, so a JavaScript length bounds it. A job
 * summary is a file whose limit is in bytes. A check run's limit is documented
 * in characters; it is bounded in UTF-8 bytes, which bounds characters too, so
 * the text fits whichever GitHub counts.
 */
const MEASURE: Record<Target, Measure> = { comment: UNITS, job: BYTES, check: BYTES };
const TARGET_NAME: Record<Target, string> = { comment: "a comment", job: "the job summary", check: "a check run" };

/** Whether `text` fits `limit` by `measure`, without encoding it when its length decides. */
function fitsIn(text: string, limit: number, measure: Measure): boolean {
  // UTF-8 bytes are never fewer than code units, and at most three per unit.
  if (text.length > limit) return false;
  if (measure === UNITS || text.length * 3 <= limit) return true;
  return measure(text) <= limit;
}

/* ------------------------------------------------------------------ *
 * model text in markdown
 * ------------------------------------------------------------------ */

/**
 * Every character that ends a line somewhere between the markdown and the
 * screen: CommonMark's LF, CR and CRLF, and VT, FF, NEL, LS and PS, at which
 * a browser breaks a line (Unicode line breaking classes BK and NL).
 */
const LINE_BREAK = /\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;

/**
 * A model string meant to be one line, made one: each line break becomes a
 * visible ⏎, so a string can never draw a second line (a forged `- delete`
 * in a diff block, a new paragraph after a table cell).
 */
export function oneLine(text: string): string {
  return text.replace(LINE_BREAK, "⏎");
}

const WORD_JOINER = "\u2060";

/**
 * Break what GitHub links in rendered text, whatever the markdown around it,
 * HTML included: @mentions and e-mail addresses, #123 and GH-123, commit
 * SHAs, emoji shortcodes, and bare URLs (`scheme://`, `www.`). An invisible
 * word joiner goes in, so the text reads the same.
 */
function unlink(text: string): string {
  return text
    .replace(/@(?=[0-9A-Za-z])/g, `@${WORD_JOINER}`)
    .replace(/#(?=[0-9])/g, `#${WORD_JOINER}`)
    .replace(/GH-(?=[0-9])/gi, `$&${WORD_JOINER}`)
    .replace(/:(?=\/\/)/g, `:${WORD_JOINER}`)
    .replace(/www(?=\.)/gi, `$&${WORD_JOINER}`)
    .replace(/:(?=[0-9A-Za-z_+-]+:)/g, `:${WORD_JOINER}`)
    .replace(/[0-9A-Fa-f]{7,}/g, (run) => run.replace(/[0-9A-Fa-f]{6}(?=[0-9A-Fa-f])/g, `$&${WORD_JOINER}`));
}

const ENTITY: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\\": "&#92;",
  "`": "&#96;",
  "*": "&#42;",
  _: "&#95;",
  "[": "&#91;",
  "]": "&#93;",
  "~": "&#126;",
  $: "&#36;",
  "#": "&#35;",
  "|": "\\|",
};

/**
 * Where model text lands outside a code block: a table cell, inline markdown
 * (a heading or a sentence), or the HTML of a `<summary>`, where markdown is
 * not read and a backslash would show.
 */
type TextContext = "cell" | "inline" | "html";

/**
 * The characters that can start a construct in each context, written as
 * character references (which CommonMark never reads as markup) or, for a
 * table's `|`, escaped. An underscore between two letters or digits cannot
 * start emphasis and stays; `+ - . = !` and the like only mean something at
 * the start of a line, where model text never is.
 */
const ESCAPED: Record<TextContext, RegExp> = {
  html: /[&<>]/g,
  cell: /[&<>\\`*\[\]~$|]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu,
  inline: /[&<>\\`*\[\]~$#]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu,
};

/**
 * Model text (a workspace label, the title) as markdown that shows exactly
 * that text and nothing else: one line, no link, image, mention, issue
 * reference, emphasis, code, HTML or table cell break.
 */
export function markdownText(value: string, context: TextContext): string {
  return unlink(oneLine(value)).replace(ESCAPED[context], (char) => ENTITY[char] ?? char);
}

const LABELS = new WeakMap<WorkspaceReport, { label: string; text: Partial<Record<TextContext, string>> }>();

/**
 * A workspace's label as `markdownText` writes it in `context`, worked out
 * once per workspace: every level an output tries writes each label twice.
 */
function labelText(ws: WorkspaceReport, context: TextContext): string {
  let memo = LABELS.get(ws);
  if (memo?.label !== ws.label) LABELS.set(ws, (memo = { label: ws.label, text: {} }));
  return (memo.text[context] ??= markdownText(ws.label, context));
}

/** The longest run of backticks in `text`. */
function longestRun(text: string): number {
  let longest = 0;
  for (const run of text.match(/`+/g) ?? []) longest = Math.max(longest, run.length);
  return longest;
}

/** Model text in a code span its backticks cannot close; GitHub links nothing in code. */
function codeSpan(value: string): string {
  const text = oneLine(value);
  const fence = "`".repeat(longestRun(text) + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

const NO_CHANGES = "no changes";
const PLAN_ERRORED = "plan errored";
/** In place of "No changes" where an errored plan lists none: terraform did not finish, so it cannot say. */
export const ERRORED_WITHOUT_CHANGES = "The plan errored; terraform listed no changes.";

/**
 * The actions on resources alone: "2 to add, 1 to change, 3 to destroy".
 * `planSentence` is what an output shows.
 *
 * Data source reads are excluded on purpose: terraform leaves them out of its
 * own `Plan:` line because reading state changes nothing.
 */
export function changeSentence(counts: Counts): string {
  const parts = COUNTED_ACTIONS.filter((action) => action !== "read" && counts[action] > 0).map(
    (action) => `${counts[action]} ${ACTION_VERB[action]}`,
  );
  return parts.length > 0 ? parts.join(", ") : NO_CHANGES;
}

/** What plans do besides their actions on resources, each with its number; no zeros. */
export function otherParts(workspaces: readonly WorkspaceReport[]): { count: number; text: string }[] {
  const part = (of: (ws: WorkspaceReport) => number | undefined, text: string, many = text) => {
    const count = workspaces.reduce((sum, ws) => sum + (of(ws) ?? 0), 0);
    return { count, text: count === 1 ? text : many };
  };
  return [
    part((ws) => ws.other?.imports, "to import"),
    part((ws) => ws.other?.moves, "to move"),
    part((ws) => ws.outputs.length, "output to change", "outputs to change"),
    part((ws) => ws.counts.read, "data source to read", "data sources to read"),
    part((ws) => ws.other?.invocations, "action to invoke", "actions to invoke"),
    part((ws) => ws.other?.refreshed, "drifted resource to record in the state", "drifted resources to record in the state"),
  ].filter(({ count }) => count > 0);
}

/**
 * What plans list as changes, in one line: the actions on resources, as
 * `changeSentence` lists them, and only when there are none, the rest:
 * "outputs only: 2", "1 to import, 1 output to change". Never "no changes"
 * for a plan whose `has-changes` is true.
 */
function listedSentence({ workspaces, counts }: Pick<AggregateReport, "workspaces" | "counts">): string {
  if (totalChanges(counts) > 0) return changeSentence(counts);
  const parts = otherParts(workspaces);
  const outputs = workspaces.reduce((sum, ws) => sum + ws.outputs.length, 0);
  if (outputs > 0 && parts.length === 1) return `outputs only: ${outputs}`;
  if (parts.length > 0) return parts.map(({ count, text }) => `${count} ${text}`).join(", ");
  return workspaces.some((ws) => ws.hasChanges) ? "changes outside resources" : changeSentence(counts);
}

/**
 * A report in one line: what its plans list as changes, after "plan errored"
 * when one of them did. Never "no changes" then, since that plan is not finished.
 */
export function planSentence(report: Pick<AggregateReport, "workspaces" | "counts">): string {
  const listed = listedSentence(report);
  if (!report.workspaces.some((ws) => ws.errored)) return listed;
  return listed === NO_CHANGES ? PLAN_ERRORED : `${PLAN_ERRORED} — ${listed}`;
}

/** `planSentence` of one workspace. */
export function workspaceSentence(ws: WorkspaceReport): string {
  return planSentence({ workspaces: [ws], counts: ws.counts });
}

/** What one workspace's plan lists as changes, whether it errored or not; undefined for none. */
export function workspaceChanges(ws: WorkspaceReport): string | undefined {
  const listed = listedSentence({ workspaces: [ws], counts: ws.counts });
  return listed === NO_CHANGES ? undefined : listed;
}

/** A sentence of `planSentence` as the title of a check run. */
export function checkTitle(sentence: string): string {
  return sentence.startsWith(PLAN_ERRORED) ? `P${sentence.slice(1)}` : sentence;
}

export function workspaceStatusIcon(ws: WorkspaceReport): string {
  if (ws.errored) return "❌";
  if (destructiveChanges(ws.counts) > 0) return "⚠️";
  if (ws.hasChanges) return "📝";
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

/** `@@ ~ update  address @@`; `text` makes each model string one line (and, in the summary format, cuts it). */
function resourceHeaderLine(res: ResourceChange, text: (value: string) => string = oneLine): string {
  const bits = [`${ACTION_GLYPH[res.action]} ${res.action}`, text(res.address)];
  if (res.action === "replace") {
    bits.push(res.createBeforeDestroy ? "(create before destroy)" : "(destroy then create)");
  }
  if (res.importId) bits.push(`(import ${text(res.importId)})`);
  if (res.previousAddress) bits.push(`(moved from ${text(res.previousAddress)})`);
  return `@@ ${bits.join("  ")} @@`;
}

function resourceBlock(res: ResourceChange, withAttrs: boolean): string {
  const lines: string[] = [resourceHeaderLine(res)];

  const reason = actionReasonText(res.actionReason);
  if (reason) lines.push(`# ${oneLine(reason)}`);

  if (withAttrs) {
    for (const attr of res.attrs) {
      // A value is written as JSON on one line; JSON keeps LS, PS and NEL as they are.
      const value = oneLine(attrChangeText(attr, { maxLength: 160 }));
      const forces = attr.forcesReplacement ? "  # forces replacement" : "";
      lines.push(`${diffGlyph(attr)} ${oneLine(attr.path)} = ${value}${forces}`);
    }
    if (res.unchangedCount > 0) {
      lines.push(`# (${res.unchangedCount} unchanged attribute${res.unchangedCount === 1 ? "" : "s"} hidden)`);
    }
    if (res.attrsTruncated) lines.push("# attribute list truncated");
  }

  return lines.join("\n");
}

const fenceOf = (run: number): string => "`".repeat(Math.max(3, run + 1));

function fencedDiff(body: string): string {
  if (body.trim() === "") return "";
  // A plan value may itself contain backticks. The fence has to be longer than
  // any run inside it, or the value would close the block and the rest would
  // be rendered as markdown.
  const fence = fenceOf(longestRun(body));
  return [`${fence}diff`, body, fence].join("\n");
}

function workspaceBody(ws: WorkspaceReport, level: DetailLevel, options: MarkdownOptions): string {
  if (level === "summary") return "";

  const sections: string[] = [];

  const listed = listedChanges(ws);

  if (listed.length === 0) {
    sections.push(ws.errored && workspaceChanges(ws) === undefined ? `_${ERRORED_WITHOUT_CHANGES}_` : "_No resource changes._");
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
      return `${diffGlyph(attr)} ${oneLine(output.name)} = ${oneLine(attrChangeText(attr, { maxLength: 160 }))}`;
    });
    sections.push(`**Outputs**\n\n${fencedDiff(lines.join("\n"))}`);
  }

  if (level === "full" && (options.includeDrift ?? true) && ws.drift.length > 0) {
    const blocks = ws.drift.map((res) => resourceBlock(res, true));
    sections.push(`**Drift detected outside terraform**\n\n${fencedDiff(blocks.join("\n\n"))}`);
  }

  return sections.filter(Boolean).join("\n\n");
}

/**
 * The changes a workspace's markdown lists: data source reads only when the
 * plan was parsed with `includeDataSources`, then after the changes.
 */
function listedChanges(ws: WorkspaceReport): ResourceChange[] {
  return ws.dataReadsInMarkdown ? [...ws.resources, ...(ws.dataReads ?? [])] : ws.resources;
}

/** How many changes `listedChanges` stands for, counting those a capped model leaves out. */
function changeTotal(ws: WorkspaceReport): number {
  const resources = Math.max(ws.resources.length, ws.resourcesTruncated?.total ?? 0);
  const reads = ws.dataReadsInMarkdown ? Math.max(ws.counts.read, (ws.dataReads ?? []).length) : 0;
  return resources + reads;
}

function tableHeader(anyReport: boolean): string {
  return anyReport
    ? "| | Workspace | Add | Change | Replace | Destroy | Report |\n|:--:|---|--:|--:|--:|--:|---|"
    : "| | Workspace | Add | Change | Replace | Destroy |\n|:--:|---|--:|--:|--:|--:|";
}

function tableRow(ws: WorkspaceReport, anyReport: boolean): string {
  // Four zeros would read as no changes, so a plan with others says what they are.
  const { create, update, replace, delete: destroy } = ws.counts;
  const sentence = create + update + replace + destroy === 0 ? workspaceSentence(ws) : NO_CHANGES;
  const cells = [
    workspaceStatusIcon(ws),
    labelText(ws, "cell") + (sentence === NO_CHANGES ? "" : ` — ${sentence}`),
    String(ws.counts.create),
    String(ws.counts.update),
    String(ws.counts.replace),
    String(ws.counts.delete),
  ];
  // A URL may hold a `|`, which would end the cell even inside a link.
  const url = safeHttpUrl(ws.reportUrl)?.replace(/\|/g, "%7C");
  if (anyReport) cells.push(url ? `[open](${url})` : "–");
  return `| ${cells.join(" | ")} |`;
}

function summaryTable(report: AggregateReport): string {
  const anyReport = report.workspaces.some((ws) => ws.reportUrl);
  return [tableHeader(anyReport), ...report.workspaces.map((ws) => tableRow(ws, anyReport))].join("\n");
}

/** A workspace's fold: its status, label and change sentence. */
function workspaceHeading(ws: WorkspaceReport): string {
  const open = destructiveChanges(ws.counts) > 0 ? " open" : "";
  const heading = `${workspaceStatusIcon(ws)} <b>${labelText(ws, "html")}</b> — ${workspaceSentence(ws)}`;
  return `<details${open}><summary>${heading}</summary>`;
}

/** The totals line and the alerts, each a block of its own; every level writes them before the table. */
function headBlocks(report: AggregateReport, options: MarkdownOptions): string[] {
  const blocks = [`**${planSentence(report)}.**`];
  const destructive = destructiveChanges(report.counts);
  if (destructive > 0) {
    blocks.push(`> [!WARNING]\n> ${destructive} resource${destructive === 1 ? "" : "s"} will be destroyed or replaced.`);
  }
  if (report.workspaces.some((ws) => ws.errored)) {
    blocks.push("> [!CAUTION]\n> At least one plan errored, so the diff below may be incomplete.");
  }
  const missing = options.missingWorkspaces ?? [];
  if (missing.length > 0) {
    blocks.push(
      "> [!CAUTION]\n" +
        `> No plan was reported for ${missing.map(codeSpan).join(", ")}. ` +
        "Those jobs most likely failed, so this summary is incomplete.",
    );
  }
  return blocks;
}

function footerLine(report: AggregateReport, options: MarkdownOptions): string {
  const footer: string[] = [];
  if (safeHttpUrl(options.runUrl)) footer.push(`[workflow run](${safeHttpUrl(options.runUrl)})`);
  if (report.meta.sha) footer.push(codeSpan(report.meta.sha.slice(0, 7)));
  footer.push(`updated ${report.generatedAt.replace("T", " ").slice(0, 19)} UTC`);
  return `<sub>${footer.join(" · ")} · generated by tf-diff-viz</sub>`;
}

const NO_PLANS = "_No terraform plans were found for this run._";

/** What a level below the full diff says it is, in the words of the output it is in. */
function leftOutSentence(target: Target, level: "resources" | "summary"): string {
  const what = level === "resources" ? "each change is listed without its attributes" : "this is a summary";
  const rest = target === "job" ? "Open the full report for the rest." : "Open the full report or the job summary for the rest.";
  return `_The full diff is too large for ${TARGET_NAME[target]}, so ${what}. ${rest}_`;
}

/** The full diff, or one line per change ("resources"), of every workspace. */
function buildDiff(report: AggregateReport, level: "full" | "resources", options: MarkdownOptions, target: Target): string {
  const marker = options.marker ?? DEFAULT_MARKER;
  const title = options.title ?? "Terraform plan";
  const multi = report.workspaces.length > 1;

  const parts: string[] = [];
  if (options.includeMarker ?? true) parts.push(commentMarker(marker));
  parts.push(`### ◈ ${markdownText(title, "inline")}`, "");

  const missing = options.missingWorkspaces ?? [];

  if (report.workspaces.length === 0 && missing.length === 0) {
    parts.push(NO_PLANS);
    return parts.join("\n");
  }

  for (const block of headBlocks(report, options)) parts.push(block, "");
  if (level === "resources") parts.push(leftOutSentence(target, level), "");
  if (multi) parts.push(summaryTable(report), "");

  for (const ws of report.workspaces) {
    const body = workspaceBody(ws, level, options);
    if (multi) {
      parts.push(`${workspaceHeading(ws)}\n\n${body}\n\n</details>`, "");
    } else {
      if (safeHttpUrl(ws.reportUrl)) parts.push(`[Open the full report](${safeHttpUrl(ws.reportUrl)})`, "");
      parts.push(body, "");
    }
  }

  parts.push("---", footerLine(report, options));

  return parts.join("\n");
}

/**
 * Render the PR comment within `maxLength` characters, by default
 * `GITHUB_COMMENT_LIMIT` less 2,000 (63,536), counted as JavaScript does:
 * UTF-16 code units, never fewer than the characters GitHub counts. The full
 * diff of the whole comment (every workspace, the marker and the footer) when
 * it fits, else the summary format (`summaryMarkdown`), which always fits.
 */
export function renderComment(
  report: AggregateReport,
  options: MarkdownOptions = {},
): { body: string; level: DetailLevel } {
  return fitMarkdown(report, options, options.maxLength ?? GITHUB_COMMENT_LIMIT - 2000, ["full"], "comment");
}

/**
 * The job summary, within `maxLength` UTF-8 bytes, by default
 * `GITHUB_SUMMARY_LIMIT` less 4,096: the full diff, else one line per change,
 * else the summary format.
 */
export function renderJobSummary(report: AggregateReport, options: MarkdownOptions = {}): string {
  return fitMarkdown(report, options, options.maxLength ?? GITHUB_SUMMARY_LIMIT - 4096, ["full", "resources"], "job").body;
}

/**
 * The aggregate check run's `output.summary`, within `maxLength` UTF-8 bytes,
 * by default `GITHUB_CHECK_TEXT_LIMIT` less 512: the comment without its
 * marker, saying "check run" where the comment says "comment".
 */
export function renderCheckSummary(
  report: AggregateReport,
  options: MarkdownOptions = {},
): { body: string; level: DetailLevel } {
  return fitMarkdown(report, { ...options, includeMarker: false }, options.maxLength ?? GITHUB_CHECK_TEXT_LIMIT - 512, ["full"], "check");
}

/** The first of `levels` that fits `limit`, else the summary format. */
function fitMarkdown(
  report: AggregateReport,
  options: MarkdownOptions,
  limit: number,
  levels: readonly ("full" | "resources")[],
  target: Target,
): { body: string; level: DetailLevel } {
  for (const level of levels) {
    const body = buildDiff(report, level, options, target);
    if (fitsIn(body, limit, MEASURE[target])) return { body, level };
  }
  return { body: summaryMarkdown(report, options, limit, target), level: "summary" };
}

/**
 * `text` cut to `limit` UTF-16 code units, with "…" where it was cut and
 * never half of a surrogate pair. A `marker` the text starts with stays
 * whole. Used for single entries of the summary format, never for a whole
 * output.
 */
export function fitLength(text: string, limit: number, marker = ""): string {
  if (text.length <= limit) return text;
  const keep = text.startsWith(marker) ? marker.length : 0;
  if (keep > limit) throw new RangeError(`the comment marker alone is longer than ${limit} characters`);
  let end = Math.max(keep, limit - 1);
  if (end > keep && /[\uD800-\uDBFF]/.test(text.charAt(end - 1))) end--;
  return end === keep ? text.slice(0, keep) : `${text.slice(0, end)}…`;
}

/* ------------------------------------------------------------------ *
 * the summary format, for a plan whose full diff does not fit
 * ------------------------------------------------------------------ */

/** Longest address, attribute path, reason or version a summary entry writes; longer ones are cut with "…". */
export const SUMMARY_TEXT = 300;

/** A model string as a summary entry writes it: one line, at most `SUMMARY_TEXT` long. */
function cut(text: string): string {
  return fitLength(oneLine(text), SUMMARY_TEXT);
}

/** `- delete  address`, or a replace with the paths forcing it and terraform's reason code, as the model has them. */
function destroyLine(res: ResourceChange): string {
  const bits = [`${ACTION_GLYPH[res.action]} ${res.action}`, cut(res.address)];
  if (res.action === "replace") {
    if (res.forcesReplacementPaths.length > 0) bits.push(`# forces replacement: ${cut(res.forcesReplacementPaths.join(", "))}`);
    if (res.actionReason) bits.push(`# ${cut(res.actionReason)}`);
  }
  return bits.join("  ");
}

/** A repeated change as the full diff writes an attribute (never a sensitive or unknown value: see repeated.ts), and where it repeats. */
function repeatedLine(change: RepeatedChange): string {
  const attr: AttrChange = {
    path: change.path,
    segments: [],
    kind: change.kind,
    before: change.before,
    after: change.after,
    beforeSensitive: false,
    afterSensitive: false,
    unknown: false,
    forcesReplacement: false,
  };
  const where = `${plural(change.resourceCount, "resource")} in ${plural(change.moduleCount, "module")}`;
  return `${diffGlyph(attr)} ${cut(change.path)} = ${oneLine(attrChangeText(attr, { maxLength: 160 }))}  # ${where}`;
}

/**
 * Lines of a fenced `diff` block with what its size at any length needs: the
 * running sum of their sizes and of their longest backtick run. A block of
 * the first n lines then costs a sum, not a rendering.
 */
interface Lines {
  lines: string[];
  /** `sum[n]`: the size of the first n lines. */
  sum: number[];
  /** `run[n]`: the longest backtick run in the first n lines. */
  run: number[];
}

function measured(lines: string[], measure: Measure): Lines {
  const sum = [0];
  const run = [0];
  for (const line of lines) {
    sum.push(sum[sum.length - 1]! + measure(line));
    run.push(Math.max(run[run.length - 1]!, longestRun(line)));
  }
  return { lines, sum, run };
}

/** The size of the first `n` lines in a fence: "```diff\n" + lines + "\n```". */
function fencedSize(list: Lines, n: number): number {
  return n === 0 ? 0 : 2 * fenceOf(list.run[n]!).length + 6 + list.sum[n]! + (n - 1);
}

function fencedText(list: Lines, n: number): string {
  if (n === 0) return "";
  const fence = fenceOf(list.run[n]!);
  return `${fence}diff\n${list.lines.slice(0, n).join("\n")}\n${fence}`;
}

/** A top-level block of the output: its size, and its text when it is kept. */
interface Part {
  size: number;
  text(): string;
}

/** Parts joined by blank lines. */
function joined(parts: readonly Part[]): Part {
  return {
    size: parts.reduce((sum, part) => sum + part.size, 0) + 2 * Math.max(0, parts.length - 1),
    text: () => parts.map((part) => part.text()).join("\n\n"),
  };
}

/** A list of the summary format: a bold heading, the first entries in a fenced `diff` block, how many more there are. */
interface SummaryList {
  heading: string;
  lines: Lines;
  total: number;
  more: string;
}

function listPart(list: SummaryList, cap: number, measure: Measure): Part | undefined {
  if (list.total <= 0) return undefined;
  const n = Math.min(cap, list.lines.lines.length);
  const rest = list.total - n;
  const pieces: Part[] = [{ size: list.heading.length, text: () => list.heading }];
  if (n > 0) pieces.push({ size: fencedSize(list.lines, n), text: () => fencedText(list.lines, n) });
  if (rest > 0) {
    const more = `_+${grouped(rest)} ${list.more}._`;
    pieces.push({ size: measure(more), text: () => more });
  }
  return joined(pieces);
}

/** A workspace's "All N resources": a collapsed fold with one line per change, as the resource-header level writes them. */
interface AddressList {
  open: string;
  lines: Lines;
  total: number;
}

function addressList(ws: WorkspaceReport, measure: Measure): AddressList {
  const total = changeTotal(ws);
  return {
    open: `<details><summary>All ${plural(total, "resource")}</summary>`,
    lines: measured(listedChanges(ws).map((res) => resourceHeaderLine(res, cut)), measure),
    total,
  };
}

function addressPart(list: AddressList, cap: number, measure: Measure): Part | undefined {
  const n = Math.min(cap, list.lines.lines.length);
  if (n === 0) return undefined;
  const rest = list.total - n;
  const more = rest > 0 ? `_+${plural(rest, "more resource")}._` : "";
  return {
    size: measure(list.open) + 2 + fencedSize(list.lines, n) + (more ? 2 + more.length : 0) + 2 + "</details>".length,
    text: () => [list.open, fencedText(list.lines, n), ...(more ? [more] : []), "</details>"].join("\n\n"),
  };
}

/** One workspace in the summary format. */
interface Entry {
  ws: WorkspaceReport;
  heading: string;
  headingSize: number;
  /** Destroyed or replaced, repeated changes, major module version changes. */
  lists: [SummaryList, SummaryList, SummaryList];
  addresses?: AddressList;
}

function summaryList(heading: string, lines: string[], total: number, more: string, measure: Measure): SummaryList {
  return { heading: `**${heading}**`, lines: measured(lines, measure), total, more };
}

function entry(ws: WorkspaceReport, measure: Measure): Entry {
  const destroyed = ws.resources.filter((res) => res.action === "delete" || res.action === "replace");
  const majors = ws.modules?.base ? ws.modules.rows.filter(isMajor) : [];
  const heading = workspaceHeading(ws);
  return {
    ws,
    heading,
    headingSize: measure(heading),
    lists: [
      summaryList(
        "Destroyed or replaced",
        destroyed.map(destroyLine),
        // The counts hold every change, the list may be cut (`maxResources`).
        Math.max(destructiveChanges(ws.counts), destroyed.length),
        "more destroyed or replaced",
        measure,
      ),
      summaryList("Repeated changes", ws.repeated.map(repeatedLine), ws.repeated.length, "more repeated changes", measure),
      summaryList(
        "Major module version changes",
        majors.map((row) => {
          const down = row.bump === "major-down" ? `  # ${BUMP_LABEL["major-down"]}` : "";
          return `! ${cut(moduleAddress(row.key))}  ${cut(row.base?.version ?? "")} -> ${cut(row.installed?.version ?? "")}${down}`;
        }),
        majors.length,
        "more major module version changes",
        measure,
      ),
    ],
  };
}

/** How many entries each list names: destroyed or replaced, the other two, each workspace's "All N resources". */
interface Caps {
  destroyed: number;
  others: number;
  addresses: number;
}

const ALL = Number.MAX_SAFE_INTEGER;

/**
 * The largest n in `lo..hi` for which `fits(n)`, given `fits(lo)`. A size
 * can shrink as a list completes (its "+N more" line goes), so this is a
 * bisection, not a proof of the largest; what it returns always fits.
 */
function largest(lo: number, hi: number, fits: (n: number) => boolean): number {
  if (hi <= lo || fits(hi)) return Math.max(lo, hi);
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Errored workspaces first, then those that destroy or replace, each in their order. */
function byConcern<T extends { ws: WorkspaceReport }>(items: readonly T[]): T[] {
  const rank = (ws: WorkspaceReport) => (ws.errored ? 0 : destructiveChanges(ws.counts) > 0 ? 1 : 2);
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item.ws) - rank(b.item.ws) || a.index - b.index)
    .map(({ item }) => item);
}

/**
 * The summary format of a large plan, within `limit` by the target's
 * measure. In order, always: the marker, the title, the totals line, the
 * alerts, a sentence saying this is a summary, the workspace table, then the
 * workspaces (errored and destructive first) with what they destroy or
 * replace, their repeated changes and major module version changes, and,
 * room allowing, all their changes one line each; the footer last. The
 * first step that fits is taken:
 *
 * 1. every list complete, and every workspace's "All N resources", or as
 *    many lines of those as fit (the same number for every workspace);
 * 2. no "All N resources"; every "Destroyed or replaced" complete, the other
 *    lists as long as fits, the same length everywhere;
 * 3. every list as long as fits, the same length everywhere, down to one;
 * 4. at one entry each, as many workspaces as fit from the start, and a
 *    line saying how many more there are (none: totals, alerts and table);
 * 5. the table cut at a row, errored and destructive rows first, and a line
 *    saying how many workspaces are not in it and how many of those destroy
 *    or replace;
 * 6. whole blocks of the head and the footer, as many as fit in order: only
 *    a title, marker or list of missing workspaces as long as the limit
 *    itself gets here.
 *
 * Every step cuts between blocks, list entries or table rows, never inside
 * one, so no fold, fence or HTML comment is left open. Sizes are sums of
 * parts measured once, not renderings of the whole output.
 */
function summaryMarkdown(report: AggregateReport, options: MarkdownOptions, limit: number, target: Target): string {
  const measure = MEASURE[target];
  const marker = (options.includeMarker ?? true) ? commentMarker(options.marker ?? DEFAULT_MARKER) : "";
  if (marker && measure(marker) > limit) throw new RangeError(`the comment marker alone is longer than ${limit} characters`);

  const part = (text: string): Part => ({ size: measure(text), text: () => text });
  const size = (parts: readonly Part[]) =>
    (marker ? measure(marker) + (parts.length > 0 ? 1 : 0) : 0) + joined(parts).size;
  const render = (parts: readonly Part[]) => {
    const body = joined(parts).text();
    return marker ? (parts.length > 0 ? `${marker}\n${body}` : marker) : body;
  };
  /** The parts in order, as many as fit, measured as rendered: the last resort. */
  const greedy = (parts: readonly Part[]) => {
    const kept: Part[] = [];
    for (const piece of parts) {
      if (fitsIn(render([...kept, piece]), limit, measure)) kept.push(piece);
    }
    return render(kept);
  };
  /** `parts` rendered, if it fits as rendered (it does when its size does). */
  const accept = (parts: readonly Part[]) => {
    if (size(parts) > limit) return undefined;
    const text = render(parts);
    return fitsIn(text, limit, measure) ? text : undefined;
  };

  const title = part(`### ◈ ${markdownText(options.title ?? "Terraform plan", "inline")}`);
  const workspaces = report.workspaces;
  if (workspaces.length === 0 && (options.missingWorkspaces ?? []).length === 0) return greedy([title, part(NO_PLANS)]);

  const multi = workspaces.length > 1;
  const head = [title, ...headBlocks(report, options).map(part), part(leftOutSentence(target, "summary"))];
  const url = multi ? undefined : safeHttpUrl(workspaces[0]?.reportUrl);
  const tail = [...(url ? [part(`[Open the full report](${url})`)] : []), part(`---\n${footerLine(report, options)}`)];
  const doc = (table: Part[], blocks: Part[], more: Part[]) => [...head, ...table, ...blocks, ...more, ...tail];

  const entries = byConcern(workspaces.map((ws) => entry(ws, measure)));
  const addresses = (e: Entry) => (e.addresses ??= addressList(e.ws, measure));
  const block = (e: Entry, caps: Caps): Part | undefined => {
    const [destroyed, repeated, majors] = e.lists;
    const pieces = [
      listPart(destroyed, caps.destroyed, measure),
      listPart(repeated, caps.others, measure),
      listPart(majors, caps.others, measure),
      caps.addresses > 0 ? addressPart(addresses(e), caps.addresses, measure) : undefined,
    ].filter((piece): piece is Part => piece !== undefined);
    if (pieces.length === 0) return undefined;
    const body = joined(pieces);
    if (!multi) return body;
    return {
      size: e.headingSize + 2 + body.size + 2 + "</details>".length,
      text: () => `${e.heading}\n\n${body.text()}\n\n</details>`,
    };
  };
  const blocks = (caps: Caps) => entries.map((e) => block(e, caps)).filter((piece): piece is Part => piece !== undefined);

  const anyReport = workspaces.some((ws) => ws.reportUrl);
  const rowTexts = multi ? workspaces.map((ws) => tableRow(ws, anyReport)) : [];
  const table = multi ? [part([tableHeader(anyReport), ...rowTexts].join("\n"))] : [];
  const fits = (caps: Caps) => size(doc(table, blocks(caps), [])) <= limit;
  const longest = (lengths: number[]) => lengths.reduce((max, n) => Math.max(max, n), 0);

  // 1-3: every workspace, lists as long as fit.
  let caps: Caps | undefined;
  const complete: Caps = { destroyed: ALL, others: ALL, addresses: 0 };
  if (fits(complete)) {
    const most = longest(entries.map((e) => addresses(e).lines.lines.length));
    caps =
      most > 0 && fits({ ...complete, addresses: 1 })
        ? { ...complete, addresses: largest(1, most, (n) => fits({ ...complete, addresses: n })) }
        : complete;
  } else if (fits({ destroyed: ALL, others: 0, addresses: 0 })) {
    const most = longest(entries.flatMap((e) => [e.lists[1].lines.lines.length, e.lists[2].lines.lines.length]));
    caps = { destroyed: ALL, others: largest(0, most, (n) => fits({ destroyed: ALL, others: n, addresses: 0 })), addresses: 0 };
  } else if (fits({ destroyed: 1, others: 1, addresses: 0 })) {
    const most = longest(entries.flatMap((e) => e.lists.map((list) => list.lines.lines.length)));
    const n = largest(1, most, (n) => fits({ destroyed: n, others: n, addresses: 0 }));
    caps = { destroyed: n, others: n, addresses: 0 };
  }
  if (caps) {
    const text = accept(doc(table, blocks(caps), []));
    if (text !== undefined) return text;
  }

  // 4: one entry each, as many workspaces as fit.
  const least = blocks({ destroyed: 1, others: 1, addresses: 0 });
  const blocksMore = (n: number) =>
    part(`_+${plural(n, "more workspace")} with changes to list: see the table above and the full report._`);
  const fixed = size(doc(table, [], []));
  let running = fixed;
  let keep = -1;
  for (let i = 0; i <= least.length; i++) {
    if (i > 0) running += least[i - 1]!.size + 2;
    const rest = least.length - i;
    if (running + (multi && rest > 0 ? blocksMore(rest).size + 2 : 0) <= limit) keep = i;
  }
  if (keep >= 0) {
    const rest = least.length - keep;
    const text = accept(doc(table, least.slice(0, keep), multi && rest > 0 ? [blocksMore(rest)] : []));
    if (text !== undefined) return text;
  }

  // 5: the table cut at a row, the rows that matter most first.
  const rows = byConcern(workspaces.map((ws, i) => ({ ws, row: part(rowTexts[i] ?? "") })));
  // How many of the rows from i on destroy or replace, and how many errored.
  const destroyingFrom = new Array<number>(rows.length + 1).fill(0);
  const erroredFrom = new Array<number>(rows.length + 1).fill(0);
  for (let i = rows.length - 1; i >= 0; i--) {
    const { ws } = rows[i]!;
    destroyingFrom[i] = destroyingFrom[i + 1]! + (destructiveChanges(ws.counts) > 0 ? 1 : 0);
    erroredFrom[i] = erroredFrom[i + 1]! + (ws.errored ? 1 : 0);
  }
  const rowsMore = (from: number) => {
    const errored = erroredFrom[from]!;
    return part(
      `_+${plural(rows.length - from, "more workspace")} not in the table ` +
        `(destroying or replacing resources: ${grouped(destroyingFrom[from]!)}${errored > 0 ? `; errored: ${grouped(errored)}` : ""}). ` +
        "See the full report._",
    );
  };
  if (multi) {
    const header = tableHeader(anyReport);
    const bare = size(doc([], [], []));
    let sum = measure(header) + 2; // the header, and the blank line before the next block
    let fit = -1;
    let fitMore: Part | undefined;
    for (let r = 0; r <= rows.length; r++) {
      if (r > 0) sum += rows[r - 1]!.row.size + 1;
      const more = r < rows.length ? rowsMore(r) : undefined;
      const total = bare + (r > 0 ? sum : 0) + (more ? more.size + 2 : 0);
      if (total <= limit) {
        fit = r;
        fitMore = more;
      } else if (r > 0) {
        break;
      }
    }
    if (fit >= 0) {
      const shown = rows.slice(0, fit).map(({ row }) => row.text());
      const cutTable = fit > 0 ? [part([header, ...shown].join("\n"))] : [];
      const text = accept(doc(cutTable, [], fitMore ? [fitMore] : []));
      if (text !== undefined) return text;
    }
  }

  // 6: the last resort.
  return greedy(doc([], [], multi ? [rowsMore(0)] : []));
}

/** Title, summary and body for a single workspace's check run, each bounded in UTF-8 bytes. */
export function renderCheckOutput(
  ws: WorkspaceReport,
  options: MarkdownOptions = {},
): { title: string; summary: string; text: string } {
  const title = checkTitle(workspaceSentence(ws));

  const summaryLines: string[] = [`### ${workspaceStatusIcon(ws)} ${labelText(ws, "inline")}`, ""];
  if (ws.directory) summaryLines.push(`Directory: ${codeSpan(ws.directory)}`);
  if (ws.workspace) summaryLines.push(`Workspace: ${codeSpan(ws.workspace)}`);
  summaryLines.push(`Terraform: ${codeSpan(ws.terraformVersion)}`, "", `**${workspaceSentence(ws)}.**`);
  if (safeHttpUrl(ws.reportUrl)) summaryLines.push("", `[Open the full visual diff](${safeHttpUrl(ws.reportUrl)})`);
  if (destructiveChanges(ws.counts) > 0) {
    summaryLines.push(
      "",
      "> [!WARNING]",
      `> ${destructiveChanges(ws.counts)} resource(s) will be destroyed or replaced.`,
    );
  }

  return {
    title: truncate(title, 255),
    summary: fitBytes(summaryLines.join("\n"), GITHUB_CHECK_TEXT_LIMIT),
    text: checkText(ws, options, GITHUB_CHECK_TEXT_LIMIT - 500),
  };
}

/**
 * A workspace's check run text: the full diff, else one line per change with
 * its reason, else the changes' header lines, as many as fit, and how many
 * more there are.
 */
function checkText(ws: WorkspaceReport, options: MarkdownOptions, limit: number): string {
  const full = workspaceBody(ws, "full", options);
  if (fitsIn(full, limit, BYTES)) return full;
  const resources = `${leftOutSentence("check", "resources")}\n\n${workspaceBody(ws, "resources", options)}`;
  if (fitsIn(resources, limit, BYTES)) return resources;
  const sentence = leftOutSentence("check", "summary");
  const list = measured(listedChanges(ws).map((res) => resourceHeaderLine(res, cut)), BYTES);
  const total = changeTotal(ws);
  const more = (n: number) => (total > n ? `_+${plural(total - n, "more change")} not listed._` : "");
  const parts = (n: number) => [sentence, fencedText(list, n), more(n)].filter(Boolean);
  const sizeAt = (n: number) => {
    const sizes = [BYTES(sentence), fencedSize(list, n), more(n).length].filter((size) => size > 0);
    return sizes.reduce((sum, size) => sum + size, 0) + 2 * (sizes.length - 1);
  };
  const n = sizeAt(0) > limit ? 0 : largest(0, list.lines.length, (n) => sizeAt(n) <= limit);
  return fitBytes(parts(n).join("\n\n"), limit);
}

/** `text` cut to `limit` UTF-8 bytes with "…", never inside a character. */
function fitBytes(text: string, limit: number): string {
  if (fitsIn(text, limit, BYTES)) return text;
  let bytes = 3; // the "…"
  let end = 0;
  for (const char of text) {
    const size = BYTES(char);
    if (bytes + size > limit) break;
    bytes += size;
    end += char.length;
  }
  return `${text.slice(0, end)}…`;
}

/** Exposed for the aggregate action, which needs the action list for outputs. */
export function actionsWithChanges(counts: Counts): ChangeAction[] {
  return COUNTED_ACTIONS.filter((action) => counts[action] > 0);
}
