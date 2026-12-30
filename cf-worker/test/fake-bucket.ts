/**
 * An in-memory stand-in for an R2 bucket binding, following the documented
 * list() behaviour: keys in lexicographic order, `prefix`, `delimiter`
 * (rolled-up prefixes count toward `limit`), `startAfter`, an opaque
 * `cursor`, `limit` up to 1000, and `truncated`. `shortPages` makes it return
 * fewer results than asked, which R2 is allowed to do. Every call is counted,
 * and write methods throw, so tests can show the worker only reads.
 */
import type { ListOptions, Listing, ReadOnlyBucket, StoredObject, StoredObjectBody } from "../src/env";

export interface Calls {
  list: number;
  get: number;
  head: number;
}

const encoder = new TextEncoder();

export class FakeBucket implements ReadOnlyBucket {
  readonly objects = new Map<string, Uint8Array>();
  readonly calls: Calls = { list: 0, get: 0, head: 0 };
  readonly listed: ListOptions[] = [];
  shortPages: number | undefined;

  putText(key: string, text: string): void {
    this.objects.set(key, encoder.encode(text));
  }

  resetCalls(): void {
    this.calls.list = 0;
    this.calls.get = 0;
    this.calls.head = 0;
    this.listed.length = 0;
  }

  get total(): number {
    return this.calls.list + this.calls.get + this.calls.head;
  }

  async get(key: string): Promise<StoredObjectBody | null> {
    this.calls.get++;
    const bytes = this.objects.get(key);
    if (!bytes) return null;
    const body = new Response(bytes.slice()).body!;
    return {
      size: bytes.byteLength,
      body,
      text: () => new Response(body).text(),
    };
  }

  async head(key: string): Promise<StoredObject | null> {
    this.calls.head++;
    const bytes = this.objects.get(key);
    return bytes ? { size: bytes.byteLength } : null;
  }

  async list(options: ListOptions): Promise<Listing> {
    this.calls.list++;
    this.listed.push({ ...options });
    const limit = Math.min(options.limit ?? 1000, 1000, this.shortPages ?? 1000);
    if (limit < 1) throw new Error("limit must be at least 1");
    const prefix = options.prefix;
    let after = options.startAfter ?? "";
    let skipUnder: string | undefined;
    if (options.cursor !== undefined) {
      const decoded = JSON.parse(atob(options.cursor)) as { after: string; skipUnder?: string; prefix: string };
      if (decoded.prefix !== prefix) throw new Error("cursor does not belong to this listing");
      after = decoded.after;
      skipUnder = decoded.skipUnder;
    }
    const keys = [...this.objects.keys()].filter((k) => k.startsWith(prefix) && k > after && !(skipUnder && k.startsWith(skipUnder))).sort();
    const objects: { key: string; size: number }[] = [];
    const delimitedPrefixes: string[] = [];
    let last: { after: string; skipUnder?: string } | undefined;
    for (const key of keys) {
      if (last?.skipUnder && key.startsWith(last.skipUnder)) continue;
      if (objects.length + delimitedPrefixes.length >= limit) {
        return { objects, delimitedPrefixes, truncated: true, cursor: btoa(JSON.stringify({ ...last, prefix })) };
      }
      const rest = key.slice(prefix.length);
      const at = options.delimiter ? rest.indexOf(options.delimiter) : -1;
      if (at >= 0) {
        const rolled = prefix + rest.slice(0, at + options.delimiter!.length);
        delimitedPrefixes.push(rolled);
        last = { after: key, skipUnder: rolled };
      } else {
        objects.push({ key, size: this.objects.get(key)!.byteLength });
        last = { after: key };
      }
    }
    return { objects, delimitedPrefixes, truncated: false };
  }

  // Not part of ReadOnlyBucket: present so that a dynamic call would fail loudly.
  put(): never {
    throw new Error("the worker must not write");
  }
  delete(): never {
    throw new Error("the worker must not delete");
  }
  createMultipartUpload(): never {
    throw new Error("the worker must not write");
  }
}

export const SHA_A = "a".repeat(40);
export const SHA_B = "0123456789abcdef0123456789abcdef01234567";
export const SHA_C = "fedcba9876543210fedcba9876543210fedcba98";

export interface RunSpec {
  scope: string;
  sha: string;
  run: string;
  slug: string;
  createdAt: string;
  workspace?: string;
  counts?: { create: number; update: number; delete: number; replace: number; total: number };
  destructive?: boolean;
  sensitive?: boolean;
  hasChanges?: boolean;
  ref?: string;
  actor?: string;
  /** Overrides applied to the run.json object after it is built. */
  patch?: Record<string, unknown>;
  /** Leave out run.json, or the report, or the index entry. */
  noMeta?: boolean;
  noReport?: boolean;
  noIndex?: boolean;
  html?: string;
}

export function inv(createdAt: string): string {
  return String(9_999_999_999_999 - Date.parse(createdAt)).padStart(13, "0");
}

export function runJson(spec: RunSpec): Record<string, unknown> {
  const counts = spec.counts ?? { create: 1, update: 2, delete: 0, replace: 0, total: 3 };
  const pr = spec.scope.startsWith("pr-") ? Number(spec.scope.slice(3)) : null;
  return {
    schema: 1,
    version: "0.1.0",
    workspace: spec.workspace ?? `infra/${spec.slug}`,
    slug: spec.slug,
    scope: spec.scope,
    pr,
    sha: spec.sha,
    ref: spec.ref ?? (pr === null ? "main" : `feature/${pr}`),
    actor: spec.actor ?? "octocat",
    repository: "acme/infra",
    run: spec.run,
    runUrl: `https://github.com/acme/infra/actions/runs/${spec.run.split("-")[0]}/attempts/${spec.run.split("-")[1]}`,
    createdAt: spec.createdAt,
    counts,
    hasChanges: spec.hasChanges ?? counts.total > 0,
    destructive: spec.destructive ?? (counts.delete > 0 || counts.replace > 0),
    sensitive: spec.sensitive ?? false,
    path: `runs/${spec.scope}/${spec.sha}/${spec.run}/${spec.slug}/index.html`,
    ...spec.patch,
  };
}

export function addRun(bucket: FakeBucket, spec: RunSpec): void {
  const dir = `runs/${spec.scope}/${spec.sha}/${spec.run}/${spec.slug}/`;
  const json = JSON.stringify(runJson(spec));
  if (!spec.noReport) bucket.putText(`${dir}index.html`, spec.html ?? `<!doctype html><title>${spec.slug}</title><p>report ${spec.run}</p>`);
  if (!spec.noMeta) bucket.putText(`${dir}run.json`, json);
  if (!spec.noIndex) bucket.putText(`index/workspaces/${spec.slug}/${inv(spec.createdAt)}-${spec.run}.json`, json);
}

/** An ISO time `minutes` after a fixed start. */
export function at(minutes: number): string {
  return new Date(Date.parse("2026-12-01T10:00:00.000Z") + minutes * 60_000).toISOString();
}

/** mulberry32: a small seeded generator, so that a failure can be run again. */
export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
