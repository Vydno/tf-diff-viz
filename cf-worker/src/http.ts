/**
 * Response headers. The worker's own pages run no script at all and load one
 * same-origin stylesheet; the raw report keeps its own Content-Security-Policy
 * (a meta tag with script and style hashes) and gets a second, header policy
 * from the worker on top, which a browser enforces as well.
 */

/** The worker's pages: no script, one stylesheet, the report in a same-origin frame. */
export const PAGE_CSP = [
  "default-src 'none'",
  "style-src 'self'",
  "img-src data:",
  "frame-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export type SandboxMode = "strict" | "same-origin";

/**
 * What the framed report may do. "strict" leaves out allow-same-origin, so
 * the report runs in an opaque origin: it cannot reach the worker's pages,
 * other reports or their storage, and it cannot keep review marks either.
 * Modals are for the report's "mark all reviewed?" confirmations; popups let
 * a reader open a link from the report in a new tab, outside the sandbox.
 */
export function sandboxTokens(mode: SandboxMode): string {
  return mode === "same-origin"
    ? "allow-scripts allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox"
    : "allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox";
}

export function sandboxMode(value: string | undefined): SandboxMode | undefined {
  const v = (value ?? "").trim();
  if (v === "" || v === "strict") return "strict";
  if (v === "same-origin") return "same-origin";
  return undefined;
}

/**
 * The header policy for a raw report. Inline script and style are allowed
 * here because the report is one inline script and one inline stylesheet;
 * its own meta policy narrows them to the exact hashes. This policy adds what
 * a meta tag cannot: no network access of any kind, no frames, no forms, and
 * framing only by this site. In strict mode the `sandbox` directive gives the
 * document an opaque origin even when it is opened on its own, outside the
 * view page's iframe.
 */
export function reportCsp(mode: SandboxMode): string {
  return [
    ...(mode === "strict" ? [`sandbox ${sandboxTokens(mode)}`] : []),
    "default-src 'none'",
    "script-src 'unsafe-inline'",
    "style-src 'unsafe-inline'",
    "img-src data:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
  ].join("; ");
}

/** run.json and anything else that is data, not a document. */
export const DATA_CSP = "default-src 'none'; sandbox; frame-ancestors 'none'";

export const COMMON_HEADERS: Readonly<Record<string, string>> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export function headers(extra: Record<string, string>): Headers {
  const h = new Headers(COMMON_HEADERS);
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return h;
}

export function htmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: headers({
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": PAGE_CSP,
      "Cache-Control": "no-store",
      "Cross-Origin-Opener-Policy": "same-origin",
      "X-Frame-Options": "DENY",
    }),
  });
}

export function textResponse(text: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(`${text}\n`, {
    status,
    headers: headers({
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Security-Policy": DATA_CSP,
      "Cache-Control": "no-store",
      ...extra,
    }),
  });
}

/** The same response without a body, for HEAD. */
export function withoutBody(response: Response): Response {
  return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
}
