/**
 * The check of the Cloudflare Access token.
 *
 * Access in front of the route keeps strangers out, and the worker verifies
 * the `Cf-Access-Jwt-Assertion` header itself as well (RS256 signature against
 * the team's published keys, issuer, audience, expiry), so a request that
 * reached it some other way (a forgotten workers.dev route, a misconfigured or
 * deleted Access application) gets nothing.
 *
 * That needs ACCESS_TEAM_DOMAIN and ACCESS_AUD. Without both, the worker
 * refuses everything: a configuration that is missing or half done must not
 * quietly turn the check off. Only ACCESS_IN_FRONT_IS_ONLY_CHECK="true" turns
 * it off, and only while neither of the two is set.
 */

export type AccessConfig =
  | { kind: "off" }
  | { kind: "invalid"; reason: string }
  | { kind: "on"; issuer: string; audience: string };

export type AccessResult = { ok: true } | { ok: false; status: 403 | 500 | 503; reason: string };

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const HEADER = "Cf-Access-Jwt-Assertion";
const MAX_TOKEN_LENGTH = 16 * 1024;
/** Clock skew tolerated on exp and nbf, in seconds. */
const LEEWAY_S = 60;
/** How long fetched keys are used before fetching again. */
const KEYS_TTL_MS = 10 * 60 * 1000;
/** The least time between two fetches, whether the first one worked or not. */
const MIN_REFETCH_MS = 30 * 1000;
/**
 * How long keys are accepted after the last good fetch when newer ones fail.
 * Access keeps a key valid for 7 days after its regular rotation (every 6
 * weeks), so an hour is not about that: it is for a key rotated by hand
 * because it leaked, and still rides out a short outage of the endpoint.
 */
const KEYS_MAX_AGE_MS = 60 * 60 * 1000;
/** How long one fetch of the keys may take, and a request may wait for it. */
const FETCH_TIMEOUT_MS = 5000;

const ALGORITHM = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

/** The one value of ACCESS_IN_FRONT_IS_ONLY_CHECK that turns the token check off. */
const OPT_OUT = "true";

/** The variables' names and what is wrong with them, never their values: the caller sees this text. */
function invalid(problem: string): AccessConfig {
  return { kind: "invalid", reason: `This Worker is not configured: ${problem}. See "Deploy" in cf-worker/README.md.` };
}

export function accessConfig(teamDomain: string | undefined, aud: string | undefined, inFrontIsOnlyCheck?: string): AccessConfig {
  const domain = (teamDomain ?? "").trim();
  const audience = (aud ?? "").trim();
  if (domain === "" && audience === "") {
    return inFrontIsOnlyCheck === OPT_OUT ? { kind: "off" } : invalid("set ACCESS_TEAM_DOMAIN and ACCESS_AUD");
  }
  if (domain === "") return invalid("ACCESS_AUD is set but ACCESS_TEAM_DOMAIN is missing");
  if (audience === "") return invalid("ACCESS_TEAM_DOMAIN is set but ACCESS_AUD is missing");
  if (/\s/.test(audience) || audience.length > 512) return invalid("ACCESS_AUD is not a valid audience tag");
  const badDomain = invalid("ACCESS_TEAM_DOMAIN is not an address like https://<your-team>.cloudflareaccess.com");
  let url: URL;
  try {
    url = new URL(domain.includes("://") ? domain : `https://${domain}`);
  } catch {
    return badDomain;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash) {
    return badDomain;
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

/**
 * Wait for `work` to end either way, or for the signal, whichever comes first.
 * The signal alone is enough: a promise may never settle when the request that
 * started its fetch was cancelled.
 */
function settled(work: Promise<void>, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    signal.addEventListener("abort", () => resolve(), { once: true });
    work.then(resolve, () => resolve());
  });
}

/** The team's signing keys by key id, fetched from `<issuer>/cdn-cgi/access/certs`. */
export class AccessKeys {
  private keys = new Map<string, CryptoKey>();
  /** When the last good fetch, and the last fetch of any outcome, started. */
  private fetchedAt = Number.NEGATIVE_INFINITY;
  private attemptedAt = Number.NEGATIVE_INFINITY;
  private inflight: Promise<void> | undefined;

  constructor(
    private readonly issuer: string,
    private readonly fetcher: Fetcher,
    private readonly now: () => number,
    private readonly deadline: (ms: number) => AbortSignal = (ms) => AbortSignal.timeout(ms),
  ) {}

  async key(kid: string): Promise<CryptoKey | undefined> {
    const now = this.now();
    const known = this.loaded && this.keys.has(kid);
    if ((!known || now - this.fetchedAt > KEYS_TTL_MS) && now - this.attemptedAt >= MIN_REFETCH_MS) {
      await this.refresh(now);
    } else if (!known && this.inflight) {
      await settled(this.inflight, this.deadline(FETCH_TIMEOUT_MS));
    }
    return this.loaded ? this.keys.get(kid) : undefined;
  }

  /** True while there are keys recent enough to check a token against. */
  get loaded(): boolean {
    return this.keys.size > 0 && this.now() - this.fetchedAt <= KEYS_MAX_AGE_MS;
  }

  /** Replaces a fetch still in flight: at the earliest 30 seconds on, that one is long past its deadline. */
  private async refresh(now: number): Promise<void> {
    this.attemptedAt = now;
    const signal = this.deadline(FETCH_TIMEOUT_MS);
    const attempt = settled(this.load(now, signal), signal);
    this.inflight = attempt;
    await attempt;
    if (this.inflight === attempt) this.inflight = undefined;
  }

  private async load(startedAt: number, signal: AbortSignal): Promise<void> {
    // On failure the keys fetched before stay in use, up to KEYS_MAX_AGE_MS;
    // with none at all every token is refused.
    let body: unknown;
    try {
      const response = await this.fetcher(`${this.issuer}/cdn-cgi/access/certs`, { headers: { Accept: "application/json" }, signal });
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
    // Past the deadline a later fetch may have brought newer keys.
    if (next.size === 0 || signal.aborted) return;
    this.keys = next;
    this.fetchedAt = startedAt;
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
  if (config.kind === "invalid") return { ok: false, status: 500, reason: config.reason };
  const token = request.headers.get(HEADER);
  if (!token) return { ok: false, status: 403, reason: "missing token" };
  const caches = deps.keyCaches ?? KEY_CACHES;
  let keys = caches.get(config.issuer);
  if (!keys) caches.set(config.issuer, (keys = new AccessKeys(config.issuer, deps.fetch, deps.now)));
  return verifyToken(token, config, keys, deps.now());
}
