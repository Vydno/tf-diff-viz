import { beforeAll, describe, expect, it } from "vitest";
import { accessConfig, AccessKeys, checkAccess, verifyToken, type Fetcher } from "../src/access";

const ISSUER = "https://acme.cloudflareaccess.com";
const AUD = "4714c1358e65fe4b408ad6d432a5f878f08194bdb4752441fd56faefa9b2b6f2";
const NOW = Date.parse("2026-12-17T12:00:00Z");
const ALG = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

let keyPair: CryptoKeyPair;
let otherPair: CryptoKeyPair;
let jwk: JsonWebKey;

function b64url(bytes: Uint8Array | ArrayBuffer): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function jsonPart(value: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(value)));
}

async function sign(payload: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "k1", typ: "JWT" }, key = keyPair.privateKey): Promise<string> {
  const unsigned = `${jsonPart(header)}.${jsonPart(payload)}`;
  const signature = await crypto.subtle.sign(ALG, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64url(signature)}`;
}

function claims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: ISSUER,
    aud: [AUD],
    sub: "user-id",
    email: "dev@example.com",
    iat: NOW / 1000 - 60,
    nbf: NOW / 1000 - 60,
    exp: NOW / 1000 + 3600,
    type: "app",
    ...overrides,
  };
}

/** A fetch that never settles by itself; it rejects when its signal is aborted, as the real one does. */
function stalledFetcher(): Fetcher & { calls: number } {
  const f = ((_url: string, init?: RequestInit) => {
    f.calls++;
    return new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
  }) as Fetcher & { calls: number };
  f.calls = 0;
  return f;
}

/** Deadlines the test fires by hand, in place of AbortSignal.timeout. */
function manualDeadlines(): { deadline: (ms: number) => AbortSignal; asked: number[]; fire: () => void } {
  const controllers: AbortController[] = [];
  const asked: number[] = [];
  return {
    asked,
    deadline: (ms) => {
      asked.push(ms);
      const c = new AbortController();
      controllers.push(c);
      return c.signal;
    },
    fire: () => controllers.splice(0).forEach((c) => c.abort()),
  };
}

function certsFetcher(): Fetcher & { calls: string[] } {
  const calls: string[] = [];
  const f = (async (url: string) => {
    calls.push(url);
    return new Response(JSON.stringify({ keys: [{ ...jwk, kid: "k1", alg: "RS256", use: "sig" }], public_cert: { kid: "k1", cert: "..." } }), {
      headers: { "Content-Type": "application/json" },
    });
  }) as Fetcher & { calls: string[] };
  f.calls = calls;
  return f;
}

beforeAll(async () => {
  const params = { ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
  keyPair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
  otherPair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
  jwk = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKey;
});

const config = { issuer: ISSUER, audience: AUD };

describe("accessConfig", () => {
  it("is off when neither variable is set", () => {
    expect(accessConfig(undefined, undefined)).toEqual({ kind: "off" });
    expect(accessConfig("", " ")).toEqual({ kind: "off" });
  });

  it("refuses a half-done configuration", () => {
    expect(accessConfig(ISSUER, "")).toEqual({ kind: "invalid" });
    expect(accessConfig("", AUD)).toEqual({ kind: "invalid" });
  });

  it("normalises the team domain", () => {
    expect(accessConfig("acme.cloudflareaccess.com", AUD)).toEqual({ kind: "on", issuer: ISSUER, audience: AUD });
    expect(accessConfig(`${ISSUER}/`, AUD)).toEqual({ kind: "on", issuer: ISSUER, audience: AUD });
  });

  it.each(["http://acme.cloudflareaccess.com", `${ISSUER}/path`, `${ISSUER}:8443`, `${ISSUER}?x=1`, "https://u:p@acme.cloudflareaccess.com"])(
    "refuses team domain %s",
    (domain) => {
      expect(accessConfig(domain, AUD)).toEqual({ kind: "invalid" });
    },
  );
});

describe("verifyToken", () => {
  const fresh = () => new AccessKeys(ISSUER, certsFetcher(), () => NOW);

  it("accepts a valid token", async () => {
    expect(await verifyToken(await sign(claims()), config, fresh(), NOW)).toEqual({ ok: true });
    expect(await verifyToken(await sign(claims({ aud: AUD })), config, fresh(), NOW)).toEqual({ ok: true });
  });

  it.each<[string, Record<string, unknown>]>([
    ["wrong audience", { aud: ["someone-else"] }],
    ["wrong issuer", { iss: "https://evil.cloudflareaccess.com" }],
    ["expired", { exp: NOW / 1000 - 120 }],
    ["not yet valid", { nbf: NOW / 1000 + 600 }],
    ["expired", { exp: "soon" }],
    ["expired", { exp: undefined }],
  ])("refuses a token: %s", async (reason, overrides) => {
    expect(await verifyToken(await sign(claims(overrides)), config, fresh(), NOW)).toEqual({ ok: false, status: 403, reason });
  });

  it("tolerates a minute of clock skew", async () => {
    expect(await verifyToken(await sign(claims({ exp: NOW / 1000 - 30 })), config, fresh(), NOW)).toEqual({ ok: true });
  });

  it("refuses a token signed by another key", async () => {
    const token = await sign(claims(), undefined, otherPair.privateKey);
    expect(await verifyToken(token, config, fresh(), NOW)).toMatchObject({ ok: false, reason: "bad signature" });
  });

  it("refuses a token whose claims were changed after signing", async () => {
    const [h, , s] = (await sign(claims())).split(".");
    const forged = `${h}.${jsonPart(claims({ email: "admin@example.com" }))}.${s}`;
    expect(await verifyToken(forged, config, fresh(), NOW)).toMatchObject({ ok: false, reason: "bad signature" });
  });

  it("refuses other algorithms, including none", async () => {
    const none = `${jsonPart({ alg: "none", kid: "k1" })}.${jsonPart(claims())}.`;
    expect(await verifyToken(none, config, fresh(), NOW)).toMatchObject({ ok: false });
    const hs = await sign(claims(), { alg: "HS256", kid: "k1" });
    expect(await verifyToken(hs, config, fresh(), NOW)).toMatchObject({ ok: false, reason: "unexpected algorithm" });
  });

  it.each(["", "a.b", "a.b.c.d", "!!.??.**", `${"a".repeat(20000)}.b.c`])("refuses malformed token %#", async (token) => {
    expect(await verifyToken(token, config, fresh(), NOW)).toMatchObject({ ok: false, status: 403 });
  });

  it("refetches keys for an unknown key id, at most every 30 seconds", async () => {
    const fetcher = certsFetcher();
    let now = NOW;
    const keys = new AccessKeys(ISSUER, fetcher, () => now);
    const unknown = await sign(claims(), { alg: "RS256", kid: "rotated" });
    expect(await verifyToken(unknown, config, keys, now)).toMatchObject({ reason: "unknown key id" });
    expect(await verifyToken(unknown, config, keys, now)).toMatchObject({ reason: "unknown key id" });
    expect(fetcher.calls).toEqual([`${ISSUER}/cdn-cgi/access/certs`]);
    now += 29_999;
    await verifyToken(unknown, config, keys, now);
    expect(fetcher.calls).toHaveLength(1);
    now += 1;
    await verifyToken(unknown, config, keys, now);
    expect(fetcher.calls).toHaveLength(2);
    // A known key id does not refetch until the keys are ten minutes old.
    await verifyToken(await sign(claims()), config, keys, now);
    expect(fetcher.calls).toHaveLength(2);
  });

  it("answers 503 when the keys cannot be fetched at all", async () => {
    const failing: Fetcher = async () => new Response("nope", { status: 500 });
    const keys = new AccessKeys(ISSUER, failing, () => NOW);
    expect(await verifyToken(await sign(claims()), config, keys, NOW)).toEqual({ ok: false, status: 503, reason: "signing keys unavailable" });
  });

  it("keeps using known keys when a refresh fails", async () => {
    let fail = false;
    const ok = certsFetcher();
    const fetcher: Fetcher = async (url, init) => (fail ? new Response("", { status: 502 }) : ok(url, init));
    let now = NOW;
    const keys = new AccessKeys(ISSUER, fetcher, () => now);
    expect(await verifyToken(await sign(claims()), config, keys, now)).toEqual({ ok: true });
    fail = true;
    now += 11 * 60_000;
    const later = await sign(claims({ exp: now / 1000 + 60, nbf: now / 1000 - 60 }));
    expect(await verifyToken(later, config, keys, now)).toEqual({ ok: true });
  });
});

describe("when the keys endpoint is down or slow", () => {
  const MINUTE = 60_000;
  const failing = (): Fetcher & { calls: number } => {
    const f = (async () => {
      f.calls++;
      return new Response("", { status: 502 });
    }) as unknown as Fetcher & { calls: number };
    f.calls = 0;
    return f;
  };
  const tokenAt = (ms: number, kid = "k1") => sign(claims({ nbf: ms / 1000 - 60, exp: ms / 1000 + 3600 }), { alg: "RS256", kid });
  const unavailable = { ok: false, status: 503, reason: "signing keys unavailable" };

  it("asks once per 30 seconds on a cold isolate, and answers 503 in between", async () => {
    const fetcher = failing();
    let now = NOW;
    const keys = new AccessKeys(ISSUER, fetcher, () => now);
    for (let i = 0; i < 50; i++) expect(await verifyToken(await tokenAt(now, `forged-${i}`), config, keys, now)).toEqual(unavailable);
    expect(fetcher.calls).toBe(1);
    now += 30_000;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual(unavailable);
    expect(fetcher.calls).toBe(2);
  });

  it("counts a fetch that throws, and one without usable keys, as an attempt", async () => {
    for (const answer of [async () => Promise.reject(new Error("network")), async () => new Response("{}"), async () => new Response("<html>")]) {
      let calls = 0;
      const keys = new AccessKeys(ISSUER, () => (calls++, answer()), () => NOW);
      for (let i = 0; i < 3; i++) expect(await verifyToken(await tokenAt(NOW), config, keys, NOW)).toEqual(unavailable);
      expect(calls).toBe(1);
    }
  });

  it("asks once per 30 seconds when a refresh fails, and accepts known keys for an hour only", async () => {
    const ok = certsFetcher();
    const down = failing();
    let fail = false;
    let now = NOW;
    const keys = new AccessKeys(ISSUER, (url, init) => (fail ? down : ok)(url, init), () => now);
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual({ ok: true });
    fail = true;
    now += 11 * MINUTE;
    for (let i = 0; i < 50; i++) expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual({ ok: true });
    expect(down.calls).toBe(1);
    now = NOW + 60 * MINUTE;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual({ ok: true });
    now += 1;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual(unavailable);
    now = NOW + 7 * 24 * 60 * MINUTE;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual(unavailable);
    // The endpoint comes back.
    fail = false;
    now += 30_000;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual({ ok: true });
  });

  it("gives up on a stalled fetch after 5 seconds, for every request waiting on it", async () => {
    const fetcher = stalledFetcher();
    const deadlines = manualDeadlines();
    const keys = new AccessKeys(ISSUER, fetcher, () => NOW, deadlines.deadline);
    const token = await tokenAt(NOW);
    const waiting = [1, 2, 3].map(() => verifyToken(token, config, keys, NOW));
    await new Promise((r) => setImmediate(r));
    expect(fetcher.calls).toBe(1);
    expect(new Set(deadlines.asked)).toEqual(new Set([5000]));
    deadlines.fire();
    expect(await Promise.all(waiting)).toEqual([unavailable, unavailable, unavailable]);
    // Nothing is left to wait for.
    expect(await verifyToken(token, config, keys, NOW)).toEqual(unavailable);
    expect(fetcher.calls).toBe(1);
  });

  it("passes the real fetch a signal that times out", async () => {
    let signal: AbortSignal | null | undefined;
    const ok = certsFetcher();
    const keys = new AccessKeys(ISSUER, (url, init) => ((signal = init?.signal), ok(url, init)), () => NOW);
    expect(await verifyToken(await tokenAt(NOW), config, keys, NOW)).toEqual({ ok: true });
    expect(signal).toBeInstanceOf(AbortSignal);
  });

  it("lets a request with a known key through while another one waits for the refresh", async () => {
    const ok = certsFetcher();
    const stalled = stalledFetcher();
    const deadlines = manualDeadlines();
    let stall = false;
    let now = NOW;
    const keys = new AccessKeys(ISSUER, (url, init) => (stall ? stalled : ok)(url, init), () => now, deadlines.deadline);
    await verifyToken(await tokenAt(now), config, keys, now);
    stall = true;
    now += 11 * MINUTE;
    const token = await tokenAt(now);
    const first = verifyToken(token, config, keys, now);
    await new Promise((r) => setImmediate(r));
    expect(stalled.calls).toBe(1);
    expect(await verifyToken(token, config, keys, now)).toEqual({ ok: true });
    deadlines.fire();
    expect(await first).toEqual({ ok: true });
  });

  it("recovers from a fetch that never settles, even when aborted", async () => {
    // What is left when the request that started the fetch is cancelled.
    const ok = certsFetcher();
    const deadlines = manualDeadlines();
    let dead = true;
    let now = NOW;
    const keys = new AccessKeys(ISSUER, (url, init) => (dead ? new Promise<Response>(() => {}) : ok(url, init)), () => now, deadlines.deadline);
    void verifyToken(await tokenAt(now), config, keys, now);
    await new Promise((r) => setImmediate(r));
    dead = false;
    now += 30_000;
    expect(await verifyToken(await tokenAt(now), config, keys, now)).toEqual({ ok: true });
  });
});

describe("checkAccess", () => {
  const deps = () => ({ fetch: certsFetcher(), now: () => NOW, keyCaches: new Map() });
  const request = (token?: string) =>
    new Request("https://plans.example.com/", token === undefined ? {} : { headers: { "Cf-Access-Jwt-Assertion": token } });

  it("lets everything through when off", async () => {
    expect(await checkAccess(request(), { kind: "off" }, deps())).toEqual({ ok: true });
  });

  it("refuses everything when misconfigured", async () => {
    expect(await checkAccess(request(await sign(claims())), { kind: "invalid" }, deps())).toMatchObject({ ok: false, status: 500 });
  });

  it("needs the header when on", async () => {
    const on = { kind: "on" as const, ...config };
    expect(await checkAccess(request(), on, deps())).toEqual({ ok: false, status: 403, reason: "missing token" });
    expect(await checkAccess(request(await sign(claims())), on, deps())).toEqual({ ok: true });
  });

  it("does not take the token from the cookie", async () => {
    const on = { kind: "on" as const, ...config };
    const withCookie = new Request("https://plans.example.com/", { headers: { Cookie: `CF_Authorization=${await sign(claims())}` } });
    expect(await checkAccess(withCookie, on, deps())).toMatchObject({ ok: false, reason: "missing token" });
  });
});
