/**
 * `/runs/...`: the stored report and run.json, byte for byte. The content
 * type comes from the file name (the grammar allows two), never from the
 * object's stored metadata, and the stored Content-Encoding, -Disposition and
 * Cache-Control are ignored: whoever uploaded the object does not get to pick
 * how the browser treats it.
 */
import type { ReadOnlyBucket } from "./env";
import { DATA_CSP, headers, reportCsp, textResponse, type SandboxMode } from "./http";
import { runKey, type RunFile, type RunRef } from "./layout";
import type { Store } from "./store";

/** Keys are unique per run attempt, so a stored object never changes. */
const IMMUTABLE = "private, max-age=86400, immutable";
/** A report that shows sensitive values unmasked, or one we know nothing about, is not stored by the browser. */
const NO_STORE = "private, no-store";

export async function serveRaw(
  method: string,
  ref: RunRef & { file: RunFile },
  bucket: ReadOnlyBucket,
  store: Store,
  mode: SandboxMode,
): Promise<Response> {
  const key = runKey(ref, ref.file);
  const isReport = ref.file === "index.html";
  const [object, meta] = await Promise.all([
    method === "HEAD" ? bucket.head(key) : bucket.get(key),
    isReport ? store.readMeta(runKey(ref, "run.json"), ref) : undefined,
  ]);
  if (!object) return textResponse("Not found", 404);

  const h = isReport
    ? headers({
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": reportCsp(mode),
        "Cache-Control": meta?.status === "ok" && !meta.meta.sensitive ? IMMUTABLE : NO_STORE,
      })
    : headers({
        "Content-Type": "application/json; charset=utf-8",
        "Content-Security-Policy": DATA_CSP,
        "Cache-Control": IMMUTABLE,
      });
  const body = method !== "HEAD" && "body" in object ? (object as { body: ReadableStream }).body : null;
  return new Response(body, { status: 200, headers: h });
}
