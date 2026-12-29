/**
 * A report parsed with `showSensitive`, turned back into the one the same
 * plan gives without it: values terraform marked sensitive are gone, and so is
 * every `unmasked` flag. The HTML report works out whatever must not depend on
 * a secret from this one, the review marks above all (`renderHtml`).
 *
 * It has to undo exactly what `showSensitive` keeps in attrdiff.ts and
 * parse.ts; a test holds the two equal, for every fixture.
 */
import type { AggregateReport, AttrChange, OutputChange, ResourceChange, UnchangedOutput, WorkspaceReport } from "./types";

function maskAttr(attr: AttrChange): AttrChange {
  if (attr.unmasked !== true) return attr;
  const { unmasked: _, ...row } = attr;
  return { ...row, before: row.beforeSensitive ? undefined : row.before, after: row.afterSensitive ? undefined : row.after };
}

function maskResource(res: ResourceChange): ResourceChange {
  return { ...res, attrs: res.attrs.map(maskAttr) };
}

function maskOutput(output: OutputChange): OutputChange {
  if (output.unmasked !== true) return output;
  // Named one by one: a field added to an output later stays out until it is added here.
  const { name, action, sensitive, unknown } = output;
  return { name, action, before: undefined, after: undefined, sensitive, unknown };
}

function maskUnchanged(output: UnchangedOutput): UnchangedOutput {
  return output.unmasked === true ? { name: output.name, sensitive: true } : output;
}

/** The workspace as a masked parse gives it; one parsed masked is returned as it is. */
export function maskWorkspace(ws: WorkspaceReport): WorkspaceReport {
  if (ws.unmasked !== true) return ws;
  const { unmasked: _, ...rest } = ws;
  const masked: WorkspaceReport = {
    ...rest,
    resources: ws.resources.map(maskResource),
    drift: ws.drift.map(maskResource),
    outputs: ws.outputs.map(maskOutput),
  };
  if (ws.dataReads) masked.dataReads = ws.dataReads.map(maskResource);
  if (ws.unchangedOutputs) masked.unchangedOutputs = { ...ws.unchangedOutputs, outputs: ws.unchangedOutputs.outputs.map(maskUnchanged) };
  return masked;
}

export function maskReport(report: AggregateReport): AggregateReport {
  return { ...report, workspaces: report.workspaces.map(maskWorkspace) };
}
