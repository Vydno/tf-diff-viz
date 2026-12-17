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
    now += 31_000;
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
