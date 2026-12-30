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

export async function serveRaw(method: string, ref: RunRef & { file: RunFile }, bucket: ReadOnlyBucket, mode: SandboxMode): Promise<Response> {
  const key = runKey(ref, ref.file);
  const object = await (method === "HEAD" ? bucket.head(key) : bucket.get(key));
  if (!object) return textResponse("Not found", 404);

  const isReport = ref.file === "index.html";
  const h = headers({
    "Content-Type": isReport ? "text/html; charset=utf-8" : "application/json; charset=utf-8",
    "Content-Security-Policy": isReport ? reportCsp(mode) : DATA_CSP,
    // Always, whatever run.json says about sensitive values: a key can be
    // written again with another report, and a browser must not keep one
    // after Access has signed the reader out.
    "Cache-Control": "no-store",
  });
  const body = method !== "HEAD" && "body" in object ? (object as { body: ReadableStream }).body : null;
  return new Response(body, { status: 200, headers: h });
}
