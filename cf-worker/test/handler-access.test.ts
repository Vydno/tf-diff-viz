/**
 * The access check as the request handler applies it, over every route:
 * access.test.ts shows the check gives the right answer, this file shows the
 * handler acts on it before it reads anything.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import packageText from "../package.json?raw";
import type { Env } from "../src/env";
import { createHandler } from "../src/index";
import { MetaCache } from "../src/store";
import { STYLESHEET_PATH } from "../src/style";
import wranglerText from "../wrangler.jsonc?raw";
import { addRun, at, FakeBucket, SHA_A } from "./fake-bucket";
import { AUD, certsFetcher, claims, ISSUER, NOW, otherPair, sign } from "./tokens";

/** wrangler.jsonc as shipped. Its comments are whole lines. */
const shipped = JSON.parse(wranglerText.replace(/^\s*\/\/.*$/gm, "")) as {
  workers_dev: boolean;
  preview_urls: boolean;
  vars: Record<string, string>;
};

const RUN = `pr-12/${SHA_A}/200-1/prod`;

/** Every route in src/index.ts, and its status for someone who may read it. */
const ROUTES: [path: string, status: number][] = [
  ["/", 200],
  ["/pr", 200],
  ["/pr/", 200],
  ["/pr/12", 200],
  [`/pr/12?sha=${SHA_A}`, 200],
  ["/manual", 200],
  ["/workspace", 200],
  ["/workspace/", 200],
  ["/workspace/prod", 200],
  ["/workspace/prod/latest", 302],
  [`/view/${RUN}`, 200],
  [`/runs/${RUN}/`, 200],
  [`/runs/${RUN}/index.html`, 200],
  [`/runs/${RUN}/run.json`, 200],
  [STYLESHEET_PATH, 200],
  ["/?after=x", 400],
  ["/pr/abc", 404],
  ["/runs/x", 404],
  ["/nope", 404],
];
const paths = ROUTES.map(([path]) => path);

const NOT_CONFIGURED = 'This Worker is not configured: set ACCESS_TEAM_DOMAIN and ACCESS_AUD. See "Deploy" in cf-worker/README.md.';
const UNCHECKED =
  "ACCESS_IN_FRONT_IS_ONLY_CHECK is set: this Worker does not check Access tokens, Cloudflare Access in front of it is the only check";
const CHECKED = { ACCESS_TEAM_DOMAIN: ISSUER, ACCESS_AUD: AUD };

let bucket: FakeBucket;
let handle: ReturnType<typeof createHandler>;
let logged: string[];

beforeEach(() => {
  bucket = new FakeBucket();
  addRun(bucket, { scope: "pr-12", sha: SHA_A, run: "200-1", slug: "prod", createdAt: at(0), sensitive: true });
  handle = createHandler({ now: () => NOW, cache: new MetaCache(), fetch: certsFetcher(), keyCaches: new Map() });
  logged = [];
  for (const level of ["debug", "log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(" ")));
  }
});
afterEach(() => void vi.restoreAllMocks());

function send(path: string, vars: Partial<Env>, token?: string, method = "GET"): Promise<Response> {
  const headers: Record<string, string> = token === undefined ? {} : { "Cf-Access-Jwt-Assertion": token };
  return handle(new Request(`https://plans.example.com${path}`, { method, headers }), { BUCKET: bucket, ...vars });
}

/** Refused with this text, for GET and HEAD, without a look at the bucket. */
async function expectRefused(path: string, vars: Partial<Env>, token: string | undefined, status: number, text: string): Promise<void> {
  for (const method of ["GET", "HEAD"]) {
    const res = await send(path, vars, token, method);
    expect(res.status, method).toBe(status);
    expect(await res.text(), method).toBe(`${text}\n`);
    expect(res.headers.get("Cache-Control"), method).toBe("no-store");
  }
  expect(bucket.total).toBe(0);
}

describe("with the token check configured", () => {
  it.each(paths)("refuses %s without a token", async (path) => {
    await expectRefused(path, CHECKED, undefined, 403, "Forbidden");
  });

  it.each(paths)("refuses %s with a bad token, and logs only why", async (path) => {
    const bad: [token: string, reason: string][] = [
      ["not-a-token", "malformed token"],
      [await sign(claims(), undefined, otherPair.privateKey), "bad signature"],
      [await sign(claims({ aud: ["another-application"] })), "wrong audience"],
      [await sign(claims({ exp: NOW / 1000 - 3600 })), "expired"],
    ];
    for (const [token, reason] of bad) {
      logged.length = 0;
      await expectRefused(path, CHECKED, token, 403, "Forbidden");
      expect(logged).toEqual(Array(2).fill(`access check failed: ${reason}`));
    }
  });

  it.each(ROUTES)("answers %s with a valid token: %i, nothing logged", async (path, status) => {
    const token = await sign(claims());
    for (const method of ["GET", "HEAD"]) {
      const res = await send(path, CHECKED, token, method);
      expect(res.status, method).toBe(status);
      expect(res.headers.get("Cross-Origin-Resource-Policy"), method).toBe("same-origin");
    }
    expect(logged).toEqual([]);
  });
});

describe("without the two Access values", () => {
  it.each(paths)("refuses %s as shipped, valid token or not", async (path) => {
    await expectRefused(path, shipped.vars, undefined, 500, NOT_CONFIGURED);
    await expectRefused(path, shipped.vars, await sign(claims()), 500, NOT_CONFIGURED);
    await expectRefused(path, {}, undefined, 500, NOT_CONFIGURED);
  });

  it.each(paths)("refuses %s with only one of them, and names the other", async (path) => {
    for (const optOut of [{}, { ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" }]) {
      await expectRefused(
        path,
        { ACCESS_TEAM_DOMAIN: ISSUER, ...optOut },
        undefined,
        500,
        'This Worker is not configured: ACCESS_TEAM_DOMAIN is set but ACCESS_AUD is missing. See "Deploy" in cf-worker/README.md.',
      );
      await expectRefused(
        path,
        { ACCESS_AUD: AUD, ...optOut },
        undefined,
        500,
        'This Worker is not configured: ACCESS_AUD is set but ACCESS_TEAM_DOMAIN is missing. See "Deploy" in cf-worker/README.md.',
      );
    }
  });
});

describe("ACCESS_IN_FRONT_IS_ONLY_CHECK", () => {
  const optOut = { ...shipped.vars, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" };

  it.each(ROUTES)('"true" answers %s without a token: %i, and says so in the log', async (path, status) => {
    expect((await send(path, optOut)).status).toBe(status);
    expect(logged).toEqual([UNCHECKED]);
  });

  it("logs once, not per request", async () => {
    for (const path of paths) await send(path, optOut);
    expect(logged).toEqual([UNCHECKED]);
  });

  it.each(["", "false", "TRUE", "True", " true", "true ", "1", "yes", "on"])("%j does not opt out", async (value) => {
    await expectRefused("/", { ACCESS_IN_FRONT_IS_ONLY_CHECK: value }, undefined, 500, NOT_CONFIGURED);
  });

  it.each(ROUTES)("never weakens a configured check on %s", async (path, status) => {
    const both = { ...CHECKED, ACCESS_IN_FRONT_IS_ONLY_CHECK: "true" };
    await expectRefused(path, both, undefined, 403, "Forbidden");
    expect((await send(path, both, await sign(claims()))).status).toBe(status);
    expect(logged).not.toContain(UNCHECKED);
  });
});

it("logs the storage error alone when the bucket fails", async () => {
  const fail = async () => Promise.reject(new Error("bucket unavailable"));
  Object.assign(bucket, { get: fail, head: fail, list: fail });
  const res = await send(`/runs/${RUN}/index.html`, CHECKED, await sign(claims()));
  expect(res.status).toBe(502);
  expect(logged).toEqual(["request failed: bucket unavailable"]);
});

describe("the files that ship", () => {
  it("give the worker no address outside the custom domain", () => {
    expect(shipped).toMatchObject({ workers_dev: false, preview_urls: false });
  });

  it("opt out for local development only", () => {
    expect(shipped.vars).toMatchObject({ ACCESS_TEAM_DOMAIN: "", ACCESS_AUD: "", ACCESS_IN_FRONT_IS_ONLY_CHECK: "" });
    const { scripts } = JSON.parse(packageText) as { scripts: Record<string, string> };
    const optingOut = Object.keys(scripts).filter((name) => scripts[name]!.includes("ACCESS_IN_FRONT_IS_ONLY_CHECK"));
    expect(optingOut).toEqual(["dev"]);
    expect(scripts["dev"]).toBe("wrangler dev --var ACCESS_IN_FRONT_IS_ONLY_CHECK:true");
  });
});
