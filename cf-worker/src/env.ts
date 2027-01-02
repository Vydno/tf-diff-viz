/**
 * The bindings and variables the worker uses.
 *
 * The bucket is typed as the read-only slice of R2 the worker needs, so the
 * code cannot call `put` or `delete` even by mistake: those methods do not
 * exist on this type. (A real `R2Bucket` satisfies it; see test/types.test.ts.)
 */

export interface ListedObject {
  readonly key: string;
  readonly size: number;
}

export interface Listing {
  readonly objects: readonly ListedObject[];
  readonly delimitedPrefixes: readonly string[];
  readonly truncated: boolean;
  readonly cursor?: string;
}

export interface ListOptions {
  prefix: string;
  delimiter?: string;
  cursor?: string;
  startAfter?: string;
  limit?: number;
}

export interface StoredObject {
  readonly size: number;
}

export interface StoredObjectBody extends StoredObject {
  readonly body: ReadableStream;
  text(): Promise<string>;
}

export interface ReadOnlyBucket {
  get(key: string): Promise<StoredObjectBody | null>;
  head(key: string): Promise<StoredObject | null>;
  list(options: ListOptions): Promise<Listing>;
}

export interface Env {
  /** The R2 bucket the action uploads to. Read with get, head and list only. */
  BUCKET: ReadOnlyBucket;
  /**
   * How the report is framed: "strict" (default) gives it an opaque origin,
   * "same-origin" lets it keep review marks in localStorage, and lets a hostile
   * one read every report the viewer can open and send it out. See README.
   */
  REPORT_SANDBOX?: string;
  /** Where links to runs, pull requests and commits may go: "https://github.com" (default) or a GitHub Enterprise Server origin. */
  GITHUB_ORIGIN?: string;
  /** The path the site is under, such as "/live". Empty (default) is the root of the host. See README. */
  BASE_PATH?: string;
  /** Where the header's link back to the hosting site goes: an https URL or a path on this host. Empty (default) is no link. */
  HOME_URL?: string;
  /** The text of that link; "Back to site" when empty. */
  HOME_LABEL?: string;
  /** `https://<team>.cloudflareaccess.com`. Without this and ACCESS_AUD every request is refused. */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience (AUD) tag. */
  ACCESS_AUD?: string;
  /**
   * Exactly "true": the worker does not check Access tokens and serves whoever
   * reaches it, so Access in front of it is the only check. Ignored when
   * either of the two above is set.
   */
  ACCESS_IN_FRONT_IS_ONLY_CHECK?: string;
}
