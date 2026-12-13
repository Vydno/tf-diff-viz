import { describe, expect, it } from "vitest";
import type { GitHubClient } from "../src/gh/api";
import { upsertComment } from "../src/gh/comment";
import { commentMarker } from "../src/core/render/markdown";

type Call = { method: string; path: string };

function fakeClient(comments: unknown[], me?: { login: string }) {
  const calls: Call[] = [];
  const client = {
    async request(method: string, segments: (string | number)[]) {
      const path = segments.join("/");
      calls.push({ method, path });
      if (path === "user") {
        if (!me) throw new Error("GET /user returned 403");
        return me;
      }
      return { id: 99, html_url: "https://github.com/x" };
    },
    async *paginate() {
      yield comments;
    },
  };
  return { client: client as unknown as GitHubClient, calls };
}

const marker = "tf-diff-viz";
const body = `${commentMarker(marker)}\nplan`;
const base = { owner: "o", repo: "r", issueNumber: 1, marker, body: "new" };

describe("upsertComment ownership", () => {
  it("never edits or deletes a person's comment that carries the marker", async () => {
    for (const mode of ["upsert", "recreate"] as const) {
      const { client, calls } = fakeClient([{ id: 1, html_url: "u", body, user: { login: "mallory", type: "User" } }]);
      const result = await upsertComment({ ...base, octokit: client, mode });
      expect(result.action).toBe("created");
      expect(calls.some((c) => c.method === "PATCH" || c.method === "DELETE")).toBe(false);
    }
  });

  it("updates the bot's own comment under the workflow token", async () => {
    const { client, calls } = fakeClient([
      { id: 1, html_url: "u", body, user: { login: "mallory", type: "User" } },
      { id: 2, html_url: "u", body, user: { login: "github-actions[bot]", type: "Bot" } },
    ]);
    const result = await upsertComment({ ...base, octokit: client, mode: "upsert" });
    expect(result.action).toBe("updated");
    expect(calls.find((c) => c.method === "PATCH")?.path).toBe("repos/o/r/issues/comments/2");
  });

  it("matches only the token owner when a personal token is used", async () => {
    const { client, calls } = fakeClient(
      [
        { id: 1, html_url: "u", body, user: { login: "some-app[bot]", type: "Bot" } },
        { id: 2, html_url: "u", body, user: { login: "Deployer", type: "User" } },
      ],
      { login: "deployer" },
    );
    await upsertComment({ ...base, octokit: client, mode: "upsert" });
    expect(calls.find((c) => c.method === "PATCH")?.path).toBe("repos/o/r/issues/comments/2");
  });
});
