/**
 * A deliberately small GitHub REST client on top of node's built-in `fetch`.
 *
 * It replaces Octokit, which pulled a few hundred kilobytes of third-party
 * code into every bundle for the half dozen endpoints used here.
 */

const DEFAULT_API_URL = "https://api.github.com";
const API_VERSION = "2022-11-28";
const TIMEOUT_MS = 30_000;
const MAX_PAGES = 100;

export class GitHubApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "GitHubApiError";
  }
}

type Query = Record<string, string | number | undefined>;

export interface RequestOptions {
  query?: Query;
  body?: unknown;
}

/** The token is only ever sent over TLS, to the API host the runner named. */
function resolveBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`GITHUB_API_URL is not a valid URL: ${raw}`);
  }
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new Error(`Refusing to send a token to a non-HTTPS API URL: ${url.origin}`);
  }
  if (url.username || url.password) {
    throw new Error("GITHUB_API_URL must not contain credentials.");
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

export class GitHubClient {
  readonly #token: string;
  readonly #baseUrl: string;

  constructor(token: string, baseUrl = process.env["GITHUB_API_URL"] || DEFAULT_API_URL) {
    if (/[\r\n]/.test(token)) throw new Error("The GitHub token contains a line break.");
    this.#token = token;
    this.#baseUrl = resolveBaseUrl(baseUrl);
  }

  /**
   * Perform one API call. Every path segment is percent-encoded, so values
   * that originate from a pull request (refs, names) cannot change the route.
   */
  async request<T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    segments: ReadonlyArray<string | number>,
    options: RequestOptions = {},
  ): Promise<T> {
    const path = segments.map((segment) => encodeURIComponent(String(segment))).join("/");
    const url = new URL(`${this.#baseUrl}/${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${this.#token}`,
      "user-agent": "tf-diff-viz",
      "x-github-api-version": API_VERSION,
    };
    const init: RequestInit = {
      method,
      headers,
      // A redirect would be followed with the token attached to whatever host
      // it points at; the API has no business redirecting these calls.
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    };
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      // Never echo the request: it carries the token.
      const reason = error instanceof Error ? error.message : String(error);
      throw new GitHubApiError(`${method} /${path} failed: ${reason}`, 0);
    }

    const text = await response.text();
    if (!response.ok) {
      let detail = response.statusText;
      try {
        const parsed = JSON.parse(text) as { message?: unknown };
        if (typeof parsed.message === "string") detail = parsed.message;
      } catch {
        // Not JSON; the status text will do.
      }
      throw new GitHubApiError(
        `${method} /${path} returned ${response.status}: ${detail}`,
        response.status,
      );
    }

    if (text === "") return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new GitHubApiError(`${method} /${path} returned a body that is not JSON.`, response.status);
    }
  }

  /** Walk a list endpoint page by page until a short page ends it. */
  async *paginate<T>(
    segments: ReadonlyArray<string | number>,
    query: Query = {},
    perPage = 100,
  ): AsyncGenerator<T[]> {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const batch = await this.request<T[]>("GET", segments, {
        query: { ...query, per_page: perPage, page },
      });
      if (!Array.isArray(batch)) return;
      yield batch;
      if (batch.length < perPage) return;
    }
  }
}

export function createClient(token: string): GitHubClient {
  return new GitHubClient(token);
}
