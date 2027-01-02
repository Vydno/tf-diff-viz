/**
 * Where on its host the site lives: at the root, or under BASE_PATH. Every
 * address the worker writes comes from here, so that none can miss the prefix.
 * The functions in layout.ts give the same paths without it, as the routes in
 * index.ts match them; pages don't use those.
 *
 * The one address outside the prefix is the optional link back to the page
 * that hosts the site, from HOME_URL.
 */
import { withQuery } from "./html";
import { rawPath, scopePath, viewPath, type RunRef } from "./layout";
import { STYLESHEET_PATH } from "./style";

type Query = Record<string, string | undefined>;

/** Nothing, or segments of characters that no URL parser rewrites; `.` and `..` would be resolved away. */
const BASE_PATH = /^(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9._~-]+)*$/;

/** A link out of the site, to the page that hosts it. */
export interface HostLink {
  href: string;
  label: string;
}

/** `https://` and a host, or one slash, then only characters that can stand in a URL; no `//host`, which is another site. */
const HOME_URL = /^(?:https:\/\/[A-Za-z0-9[]|\/(?!\/))[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*$/;

/** The HOME_URL and HOME_LABEL variables: "none" when there is no URL, undefined when it is not one to link to. */
export function hostLink(url: string | undefined, label: string | undefined): HostLink | "none" | undefined {
  if (!url) return "none";
  if (!HOME_URL.test(url)) return undefined;
  const parsed = URL.parse(url, "https://host.invalid");
  if (!parsed || parsed.username || parsed.password) return undefined;
  return { href: url, label: label?.trim() || "Back to site" };
}

export class Site {
  private constructor(
    private readonly base: string,
    /** Where the header's link back goes, when there is one. */
    readonly host: HostLink | undefined,
  ) {}

  /** The site at the BASE_PATH variable; undefined when that is not a path prefix. */
  static at(basePath: string | undefined, host?: HostLink): Site | undefined {
    const base = basePath ?? "";
    return BASE_PATH.test(base) ? new Site(base, host) : undefined;
  }

  /** A request's path without the prefix; undefined when it is outside the site. `/livex` is not in `/live`. */
  pathOf(pathname: string): string | undefined {
    return pathname.startsWith(`${this.base}/`) ? pathname.slice(this.base.length) : undefined;
  }

  /** Whether this is the prefix without its slash, where the home page is not. */
  isBare(pathname: string): boolean {
    return pathname === this.base;
  }

  private to(path: string, query: Query = {}): string {
    return withQuery(this.base + path, query);
  }

  home(query?: Query): string {
    return this.to("/", query);
  }
  pulls(): string {
    return this.to("/pr");
  }
  workspaces(): string {
    return this.to("/workspace");
  }
  workspace(slug: string, query?: Query): string {
    return this.to(`/workspace/${slug}`, query);
  }
  /** One pull request's runs, or the manual ones. */
  scope(scope: string, query?: Query): string {
    return this.to(scopePath(scope), query);
  }
  view(ref: RunRef): string {
    return this.to(viewPath(ref));
  }
  raw(ref: RunRef): string {
    return this.to(rawPath(ref));
  }
  stylesheet(): string {
    return this.to(STYLESHEET_PATH);
  }
}
