/**
 * Where the client keeps review state: one `localStorage` key per workspace,
 * `tf-diff-viz:review:<repo>:<sha>:<ws-slug>`, worked out here and written
 * into the page as a data attribute, so the client never builds a key from
 * plan text itself.
 *
 * Every part comes from model metadata a pull request can write, and reports
 * from many repositories can share one origin (`org.github.io`), so the parts
 * are reduced to a small alphabet without `:` and bounded:
 *
 * - `repo` and `sha` are used only when both are present and well formed
 *   (`owner/name` and 7 to 64 hex digits, as `validate.ts` accepts them).
 *   Otherwise, for example a CLI run outside CI, the repo part is `~` and the
 *   sha part is `~` plus a digest of the workspace's rendered Changes panel:
 *   the same content gives the same key, and any other report, or a changed
 *   plan, gets a key of its own instead of inheriting someone else's marks.
 * - a slug outside `[A-Za-z0-9._-]{1,100}` is replaced by `~` plus a digest.
 *
 * `~` never occurs in a part used as written, so a digest cannot collide with
 * a literal part. The digest lands in a data attribute only; the stylesheet
 * and script, and so the CSP hashes, do not change.
 */
import { createHash } from "node:crypto";
import type { ReportMeta } from "../types";

/** Shared with the client script, which only ever touches keys under it. */
export const REVIEW_PREFIX = "tf-diff-viz:review:";

const REPO = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const SHA = /^[0-9a-f]{7,64}$/i;
const SLUG = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * Hex digits of digest kept in a key or a mark: 64 bits, plenty to tell plans
 * and cards apart.
 */
const DIGEST_HEX = 16;

export function digest(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, DIGEST_HEX);
}

/**
 * What a mark on one Changes card is stored as: a digest of what the reader
 * reviewed there (address, action, flags, reason and the attribute rows as
 * drawn, with nothing that depends on other resources, other workspaces or
 * the client's folding, plus `valuesDigest` of the values the page may cut).
 * A later run of the same commit that changes the card changes the digest,
 * so the old mark no longer applies to it.
 */
export function cardFingerprint(parts: readonly string[]): string {
  // As JSON, so no two different lists of parts read the same.
  return digest(JSON.stringify(parts));
}

/**
 * A digest of whole values, each as JSON, for a card's fingerprint input
 * only: it is never written into the page on its own. The caller passes only
 * values that may be digested (never a sensitive or unknown one).
 */
export function valuesDigest(values: readonly unknown[]): string {
  const hash = createHash("sha256");
  for (const value of values) hash.update(JSON.stringify(value) ?? "null", "utf8");
  return hash.digest("hex").slice(0, DIGEST_HEX);
}

/**
 * The marks and the key of one workspace's section, handed out while it is
 * drawn. A page that shows sensitive values takes no digest of its own: it is
 * given the ids of the masked page of the same plan (`from`), so nothing the
 * reader's browser stores can be used to check a guess at a secret. A card the
 * masked page does not have is an error, never a digest of what is drawn here.
 */
export class ReviewIds {
  private readonly marks = new Map<string, string>();
  private storageKey: string | undefined;

  constructor(private readonly from?: ReviewIds) {}

  /** The mark of the card at `anchor`, an id no other card of the page has. */
  mark(anchor: string, take: () => string): string {
    const mark = this.from ? this.from.marks.get(anchor) : take();
    if (mark === undefined) throw new Error("A card of the unmasked report is not in the masked one.");
    this.marks.set(anchor, mark);
    return mark;
  }

  key(take: () => string): string {
    const key = this.from ? this.from.storageKey : take();
    if (key === undefined) throw new Error("A workspace of the unmasked report has no review key in the masked one.");
    this.storageKey = key;
    return key;
  }
}

/**
 * The storage key for one workspace. `content` is only called, once, when
 * the metadata cannot identify the plan.
 */
export function reviewKey(meta: ReportMeta, slug: string, content: () => string): string {
  const known = typeof meta.repo === "string" && REPO.test(meta.repo) && typeof meta.sha === "string" && SHA.test(meta.sha);
  const repo = known ? (meta.repo as string) : "~";
  const sha = known ? (meta.sha as string).toLowerCase() : `~${digest(content())}`;
  const ws = SLUG.test(slug) ? slug : `~${digest(slug)}`;
  return `${REVIEW_PREFIX}${repo}:${sha}:${ws}`;
}
