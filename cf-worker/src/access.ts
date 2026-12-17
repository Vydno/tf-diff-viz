/**
 * Optional check of the Cloudflare Access token.
 *
 * Access in front of the route is what keeps strangers out. When
 * ACCESS_TEAM_DOMAIN and ACCESS_AUD are both set, the worker also verifies the
 * `Cf-Access-Jwt-Assertion` header itself (RS256 signature against the team's
 * published keys, issuer, audience, expiry) and refuses every request without
 * a valid one, so a request that reached the worker some other way (a
 * forgotten workers.dev route, a misconfigured Access application) gets
 * nothing. With only one of the two set the worker refuses everything:
 * a half-done configuration should not quietly turn the check off.
 */

export type AccessConfig =
  | { kind: "off" }
  | { kind: "invalid" }
  | { kind: "on"; issuer: string; audience: string };

export type AccessResult = { ok: true } | { ok: false; status: 403 | 500 | 503; reason: string };

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const HEADER = "Cf-Access-Jwt-Assertion";
const MAX_TOKEN_LENGTH = 16 * 1024;
/** Clock skew tolerated on exp and nbf, in seconds. */
const LEEWAY_S = 60;
/** How long fetched keys are used before fetching again. */
const KEYS_TTL_MS = 10 * 60 * 1000;
/** An unknown key id refetches the keys, at most this often. */
const MIN_REFETCH_MS = 30 * 1000;

const ALGORITHM = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

export function accessConfig(teamDomain: string | undefined, aud: string | undefined): AccessConfig {
  const domain = (teamDomain ?? "").trim();
  const audience = (aud ?? "").trim();
  if (domain === "" && audience === "") return { kind: "off" };
  if (domain === "" || audience === "" || /\s/.test(audience) || audience.length > 512) return { kind: "invalid" };
  let url: URL;
  try {
    url = new URL(domain.includes("://") ? domain : `https://${domain}`);
  } catch {
    return { kind: "invalid" };
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash) {
    return { kind: "invalid" };
  }
  return { kind: "on", issuer: url.origin, audience };
}

function base64UrlBytes(part: string): Uint8Array<ArrayBuffer> {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function jsonPart(part: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(base64UrlBytes(part)));
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** The team's signing keys by key id, fetched from `<issuer>/cdn-cgi/access/certs`. */
export class AccessKeys {
  private keys = new Map<string, CryptoKey>();
  private fetchedAt = Number.NEGATIVE_INFINITY;
  private inflight: Promise<void> | undefined;

  constructor(
    private readonly issuer: string,
    private readonly fetcher: Fetcher,
    private readonly now: () => number,
  ) {}

  async key(kid: string): Promise<CryptoKey | undefined> {
    const age = this.now() - this.fetchedAt;
    if (age > KEYS_TTL_MS || (!this.keys.has(kid) && age > MIN_REFETCH_MS)) await this.refresh();
    return this.keys.get(kid);
  }

  /** True once keys have been fetched successfully at least once. */
  get loaded(): boolean {
    return this.keys.size > 0;
  }

  private refresh(): Promise<void> {
    this.inflight ??= this.load().finally(() => {
      this.inflight = undefined;
    });
    return this.inflight;
  }

  private async load(): Promise<void> {
    // On failure the keys fetched before stay in use (Access keeps a rotated
    // key valid for days); with none at all every token is refused.
    let body: unknown;
    try {
      const response = await this.fetcher(`${this.issuer}/cdn-cgi/access/certs`, { headers: { Accept: "application/json" } });
      if (!response.ok) return;
      body = await response.json();
    } catch {
      return;
    }
    const list = typeof body === "object" && body !== null ? (body as { keys?: unknown }).keys : undefined;
    if (!Array.isArray(list)) return;
    const next = new Map<string, CryptoKey>();
    for (const jwk of list as unknown[]) {
      if (typeof jwk !== "object" || jwk === null) continue;
      const { kty, kid, n, e, alg, use } = jwk as Record<string, unknown>;
      if (kty !== "RSA" || typeof kid !== "string" || typeof n !== "string" || typeof e !== "string") continue;
      if ((alg !== undefined && alg !== "RS256") || (use !== undefined && use !== "sig")) continue;
      try {
        const key = await crypto.subtle.importKey("jwk", { kty: "RSA", n, e, alg: "RS256", ext: true }, ALGORITHM, false, ["verify"]);
        next.set(kid, key);
      } catch {
        // A key this runtime cannot import is skipped.
      }
    }
    if (next.size === 0) return;
    this.keys = next;
    this.fetchedAt = this.now();
  }
}

/** Verify one token; the reason is a fixed string, safe to log. */
export async function verifyToken(
  token: string,
  config: { issuer: string; audience: string },
  keys: AccessKeys,
  nowMs: number,
): Promise<AccessResult> {
  const deny = (reason: string): AccessResult => ({ ok: false, status: 403, reason });
  if (token.length > MAX_TOKEN_LENGTH) return deny("token too long");
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) return deny("malformed token");
  const [h, p, s] = parts as [string, string, string];
  const header = jsonPart(h);
  const payload = jsonPart(p);
  if (!header || !payload) return deny("malformed token");
  if (header["alg"] !== "RS256") return deny("unexpected algorithm");
  const kid = header["kid"];
  if (typeof kid !== "string" || kid === "" || kid.length > 256) return deny("missing key id");

  const key = await keys.key(kid);
  if (!key) return keys.loaded ? deny("unknown key id") : { ok: false, status: 503, reason: "signing keys unavailable" };
  let signature: Uint8Array<ArrayBuffer>;
  try {
    signature = base64UrlBytes(s);
  } catch {
    return deny("malformed signature");
  }
  const signed = new TextEncoder().encode(`${h}.${p}`);
  if (!(await crypto.subtle.verify(ALGORITHM, key, signature, signed))) return deny("bad signature");

  if (payload["iss"] !== config.issuer) return deny("wrong issuer");
  const aud = payload["aud"];
  const audiences = Array.isArray(aud) ? aud : [aud];
  if (!audiences.some((a) => a === config.audience)) return deny("wrong audience");
  const now = nowMs / 1000;
  const exp = payload["exp"];
  if (typeof exp !== "number" || !Number.isFinite(exp) || now > exp + LEEWAY_S) return deny("expired");
  const nbf = payload["nbf"];
  if (nbf !== undefined && (typeof nbf !== "number" || !Number.isFinite(nbf) || now + LEEWAY_S < nbf)) return deny("not yet valid");
  return { ok: true };
}

/** Per-issuer key caches, kept for the life of the isolate. */
const KEY_CACHES = new Map<string, AccessKeys>();

export interface AccessDeps {
  fetch: Fetcher;
  now: () => number;
  keyCaches?: Map<string, AccessKeys>;
}

export async function checkAccess(request: Request, config: AccessConfig, deps: AccessDeps): Promise<AccessResult> {
  if (config.kind === "off") return { ok: true };
  if (config.kind === "invalid") return { ok: false, status: 500, reason: "ACCESS_TEAM_DOMAIN and ACCESS_AUD must be set together, and valid" };
  const token = request.headers.get(HEADER);
  if (!token) return { ok: false, status: 403, reason: "missing token" };
  const caches = deps.keyCaches ?? KEY_CACHES;
  let keys = caches.get(config.issuer);
  if (!keys) caches.set(config.issuer, (keys = new AccessKeys(config.issuer, deps.fetch, deps.now)));
  return verifyToken(token, config, keys, deps.now());
}
