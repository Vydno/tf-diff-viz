/** Access tokens signed with keys made for the tests, and the endpoint that publishes them. */
import type { Fetcher } from "../src/access";

export const ISSUER = "https://acme.cloudflareaccess.com";
export const AUD = "4714c1358e65fe4b408ad6d432a5f878f08194bdb4752441fd56faefa9b2b6f2";
export const NOW = Date.parse("2026-12-17T12:00:00Z");
const ALG = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

const params = { ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const keyPair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
/** A key the team never published. */
export const otherPair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
const jwk = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKey;

function b64url(bytes: Uint8Array | ArrayBuffer): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function jsonPart(value: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(value)));
}

export async function sign(payload: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "k1", typ: "JWT" }, key = keyPair.privateKey): Promise<string> {
  const unsigned = `${jsonPart(header)}.${jsonPart(payload)}`;
  const signature = await crypto.subtle.sign(ALG, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64url(signature)}`;
}

export function claims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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

export function certsFetcher(): Fetcher & { calls: string[] } {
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
