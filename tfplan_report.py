#!/usr/bin/env python3
"""
tfplan-report: Convert `terraform show -json` plan output into a
self-contained HTML report + CI-friendly summary metadata.

Usage:
    python3 tfplan_report.py --plan plan.json --out report.html --label "dev/eu"

Designed for GitHub Actions: writes step outputs (create/update/delete/replace/
total/summary/has_changes/label) to $GITHUB_OUTPUT when that env var is set,
so the numbers can be piped straight into a PR comment step without extra
jq/bash parsing.
"""
import argparse
import html
import json
import os
from collections import defaultdict


def classify(actions):
    """Map terraform's action list to a single category."""
    if not actions or actions == ["no-op"]:
        return "no-op"
    if actions == ["create"]:
        return "create"
    if actions == ["update"]:
        return "update"
    if actions == ["delete"]:
        return "delete"
    if set(actions) == {"delete", "create"}:
        return "replace"
    if actions == ["read"]:
        return "read"
    return "update"


def load_plan(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def summarize(plan):
    counts = defaultdict(int)
    resources = []

    for rc in plan.get("resource_changes", []):
        action = classify(rc.get("change", {}).get("actions", []))
        counts[action] += 1
        module = rc.get("module_address") or "root"
        resources.append({
            "address": rc.get("address"),
            "module": module,
            "type": rc.get("type"),
            "name": rc.get("name"),
            "provider": rc.get("provider_name", "").split("/")[-1],
            "action": action,
            "before": rc.get("change", {}).get("before"),
            "after": rc.get("change", {}).get("after"),
        })

    return counts, resources


ACTION_LABEL = {
    "create": "to add",
    "update": "to change",
    "delete": "to destroy",
    "replace": "to replace",
}

ACTION_COLOR = {
    "create": "#2da44e",
    "update": "#bf8700",
    "delete": "#cf222e",
    "replace": "#8250df",
    "no-op": "#8b949e",
    "read": "#0969da",
}


def build_sentence(counts):
    parts = []
    for action in ("create", "update", "delete", "replace"):
        n = counts.get(action, 0)
        if n:
            parts.append(f"{n} {ACTION_LABEL[action]}")
    return ", ".join(parts) if parts else "no changes"


def diff_rows(before, after):
    before = before or {}
    after = after or {}
    keys = sorted(set(before) | set(after))
    rows = []
    for k in keys:
        b, a = before.get(k), after.get(k)
        if b == a:
            continue
        rows.append((k, b, a))
    return rows


def render_value(v):
    if v is None:
        return "null"
    if isinstance(v, (dict, list)):
        return html.escape(json.dumps(v, indent=2, ensure_ascii=False))
    return html.escape(json.dumps(v, ensure_ascii=False))


def render_resource(res):
    color = ACTION_COLOR.get(res["action"], "#8b949e")
    rows_html = ""
    for k, b, a in diff_rows(res["before"], res["after"]):
        rows_html += f"""
        <tr>
          <td class="field">{html.escape(k)}</td>
          <td class="before">{render_value(b)}</td>
          <td class="after">{render_value(a)}</td>
        </tr>"""
    diff_table = f"""
      <table class="diff-table">
        <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{rows_html or '<tr><td colspan="3" class="muted">No attribute-level diff available</td></tr>'}</tbody>
      </table>""" if res["action"] != "no-op" else ""

    return f"""
    <details class="resource" data-action="{res['action']}">
      <summary>
        <span class="badge" style="background:{color}">{res['action']}</span>
        <span class="addr">{html.escape(res['address'])}</span>
        <span class="type">{html.escape(res['type'])}</span>
      </summary>
      {diff_table}
    </details>"""


HTML_TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Terraform Plan Report{label_suffix}</title>
<style>
  :root {{ color-scheme: light; }}
  body {{ font-family: -apple-system, Segoe UI, Roboto, sans-serif; margin: 0; background: #f6f8fa; color: #1f2328; }}
  header {{ padding: 20px 28px; background: #fff; border-bottom: 1px solid #d0d7de; }}
  h1 {{ font-size: 20px; margin: 0 0 4px; }}
  .meta {{ color: #57606a; font-size: 13px; }}
  .summary {{ display: flex; gap: 20px; padding: 16px 28px; background: #fff; border-bottom: 1px solid #d0d7de; flex-wrap: wrap; align-items: center; }}
  .stat {{ font-size: 22px; font-weight: 600; }}
  .stat-label {{ font-size: 12px; color: #57606a; }}
  .filters {{ display:flex; gap:8px; margin-left:auto; flex-wrap: wrap; }}
  .filters button {{ border: 1px solid #d0d7de; background:#fff; border-radius:6px; padding:6px 12px; cursor:pointer; font-size:13px; }}
  .filters button.active {{ background:#0969da; color:#fff; border-color:#0969da; }}
  main {{ padding: 20px 28px; max-width: 1100px; margin: 0 auto; }}
  input#search {{ width: 100%; padding: 8px 12px; margin-bottom: 16px; border:1px solid #d0d7de; border-radius:6px; font-size:14px; box-sizing:border-box; }}
  .module-group {{ margin-bottom: 24px; }}
  .module-title {{ font-size: 14px; font-weight: 600; color:#57606a; margin: 18px 0 8px; }}
  details.resource {{ background:#fff; border:1px solid #d0d7de; border-radius:6px; margin-bottom:8px; }}
  details.resource summary {{ padding: 10px 14px; cursor: pointer; display:flex; align-items:center; gap:10px; list-style:none; }}
  details.resource summary::-webkit-details-marker {{ display:none; }}
  .badge {{ color:#fff; font-size:11px; font-weight:600; padding:2px 8px; border-radius:10px; text-transform:uppercase; }}
  .addr {{ font-family: ui-monospace, SFMono-Regular, monospace; font-size:13px; }}
  .type {{ color:#57606a; font-size:12px; margin-left:auto; }}
  table.diff-table {{ width:100%; border-collapse: collapse; font-family: ui-monospace, monospace; font-size:12px; }}
  table.diff-table th, table.diff-table td {{ text-align:left; padding:6px 14px; border-top:1px solid #eaeef2; vertical-align: top; }}
  table.diff-table th {{ color:#57606a; font-weight:600; }}
  td.field {{ white-space: nowrap; color:#24292f; }}
  td.before {{ color:#cf222e; white-space:pre-wrap; word-break:break-all; }}
  td.after {{ color:#2da44e; white-space:pre-wrap; word-break:break-all; }}
  .muted {{ color:#8b949e; }}
  .hidden {{ display:none !important; }}
</style>
</head>
<body>
<header>
  <h1>Terraform Plan Report{label_suffix}</h1>
  <div class="meta">Generated {timestamp} &middot; terraform {tf_version}</div>
</header>
<div class="summary">
  <div><div class="stat">{total}</div><div class="stat-label">Total</div></div>
  <div><div class="stat" style="color:{c_create}">{create}</div><div class="stat-label">Create</div></div>
  <div><div class="stat" style="color:{c_update}">{update}</div><div class="stat-label">Update</div></div>
  <div><div class="stat" style="color:{c_delete}">{delete}</div><div class="stat-label">Delete</div></div>
  <div><div class="stat" style="color:{c_replace}">{replace}</div><div class="stat-label">Replace</div></div>
  <div class="filters">
    <button class="active" data-filter="all">All</button>
    <button data-filter="create">Create</button>
    <button data-filter="update">Update</button>
    <button data-filter="delete">Delete</button>
    <button data-filter="replace">Replace</button>
  </div>
</div>
<main>
  <input id="search" placeholder="Search resources by address or type...">
  {body}
</main>
<script>
  const search = document.getElementById('search');
  const buttons = document.querySelectorAll('.filters button');
  let activeFilter = 'all';

  function applyFilters() {{
    const q = search.value.trim().toLowerCase();
    document.querySelectorAll('details.resource').forEach(el => {{
      const action = el.dataset.action;
      const text = el.innerText.toLowerCase();
      const matchesFilter = activeFilter === 'all' || action === activeFilter;
      const matchesSearch = !q || text.includes(q);
      el.classList.toggle('hidden', !(matchesFilter && matchesSearch));
    }});
    document.querySelectorAll('.module-group').forEach(g => {{
      const anyVisible = g.querySelectorAll('details.resource:not(.hidden)').length > 0;
      g.classList.toggle('hidden', !anyVisible);
    }});
  }}

  buttons.forEach(btn => btn.addEventListener('click', () => {{
    buttons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    applyFilters();
  }}));

  search.addEventListener('input', applyFilters);
</script>
</body>
</html>
"""


def build_html(plan, counts, resources, label):
    grouped = defaultdict(list)
    for res in resources:
        if res["action"] == "no-op":
            continue
        grouped[res["module"]].append(res)

    body = ""
    for module in sorted(grouped):
        title = "root module" if module == "root" else module
        items = "".join(render_resource(r) for r in grouped[module])
        body += f'<div class="module-group"><div class="module-title">{html.escape(title)}</div>{items}</div>'

    if not body:
        body = '<p class="muted">No changes in this plan.</p>'

    return HTML_TEMPLATE.format(
        label_suffix=f" — {html.escape(label)}" if label else "",
        timestamp=plan.get("timestamp", ""),
        tf_version=plan.get("terraform_version", "unknown"),
        total=sum(counts.get(a, 0) for a in ("create", "update", "delete", "replace")),
        create=counts.get("create", 0),
        update=counts.get("update", 0),
        delete=counts.get("delete", 0),
        replace=counts.get("replace", 0),
        c_create=ACTION_COLOR["create"],
        c_update=ACTION_COLOR["update"],
        c_delete=ACTION_COLOR["delete"],
        c_replace=ACTION_COLOR["replace"],
        body=body,
    )


def write_github_output(counts, sentence, label):
    out_path = os.environ.get("GITHUB_OUTPUT")
    if not out_path:
        return
    total = sum(counts.get(a, 0) for a in ("create", "update", "delete", "replace"))
    lines = [
        f"create={counts.get('create', 0)}",
        f"update={counts.get('update', 0)}",
        f"delete={counts.get('delete', 0)}",
        f"replace={counts.get('replace', 0)}",
        f"total={total}",
        f"has_changes={'true' if total else 'false'}",
        f"summary={sentence}",
    ]
    if label:
        lines.append(f"label={label}")
    with open(out_path, "a", encoding="utf-8") as f:
        for line in lines:
            f.write(line + "\n")


def main():
    parser = argparse.ArgumentParser(description="Generate HTML report from terraform plan JSON")
    parser.add_argument("--plan", required=True, help="Path to `terraform show -json` output")
    parser.add_argument("--out", required=True, help="Path to write the HTML report")
    parser.add_argument("--label", default="", help="Label shown in the report, e.g. env/workspace")
    args = parser.parse_args()

    plan = load_plan(args.plan)
    counts, resources = summarize(plan)
    sentence = build_sentence(counts)

    out_dir = os.path.dirname(os.path.abspath(args.out))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(build_html(plan, counts, resources, args.label))

    write_github_output(counts, sentence, args.label)

    print(f"[{args.label or 'plan'}] {sentence}")
    print(f"Report written to {args.out}")


if __name__ == "__main__":
    main()
