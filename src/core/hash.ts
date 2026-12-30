/**
 * The hashes a report carries (its CSP sources and fingerprints) and UTF-8
 * lengths, by Node. A large plan takes thousands of digests, where the
 * hand-written ones of sha256.ts cost a quarter of the CLI's time.
 *
 * This is the module to import from shared code. scripts/build-browser.mjs
 * puts sha256.ts in its place, which has the same exports and, as the tests
 * check, the same answers; unbundled, as under vitest, this one runs.
 */
import { createHash } from "node:crypto";

/** Length of `text` in UTF-8 bytes; a lone surrogate counts as U+FFFD, as it is encoded. */
export function utf8Length(text: string): number {
  return Buffer.byteLength(text, "utf8");
}

/** SHA-256 of `text` as UTF-8, in lowercase hex. */
export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** SHA-256 of `text` as UTF-8, in base64, as a CSP source writes it. */
export function sha256Base64(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("base64");
}
