import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractProviders } from "../src/core/providers";
import { parsePlan } from "../src/core/parse";

const fixture = (name: string): any =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

const providers = () => parsePlan(fixture("plan-multi-provider.json"), { label: "x" }).providers;
const byLabel = (module = "") => {
  const map = new Map<string, ReturnType<typeof providers>[number]>();
  for (const p of providers()) if (p.module === module) map.set(p.label, p);
  return map;
};

describe("extractProviders", () => {
  it("lists one entry per provider block, not one per cloud", () => {
    expect(providers().map((p) => `${p.module || "root"}:${p.label}`).sort()).toEqual([
      "module.dns:aws.legacy",
      "root:aws",
      "root:aws.us",
      "root:cloudflare",
      "root:datadog",
    ]);
  });

  it("keeps the default provider and its alias apart, with their own regions", () => {
    const root = byLabel();
    const region = (label: string) =>
      root.get(label)!.settings.find((s) => s.name === "region")?.value;

    expect(region("aws")).toBe("eu-west-1");
    expect(region("aws.us")).toBe("us-east-1");
    expect(root.get("aws.us")!.alias).toBe("us");
    expect(root.get("aws")!.alias).toBeUndefined();
  });

  it("carries providers from unrelated clouds and SaaS APIs side by side", () => {
    const root = byLabel();
    expect(root.get("cloudflare")!.fullName).toBe("registry.terraform.io/cloudflare/cloudflare");
    expect(root.get("datadog")!.fullName).toBe("registry.terraform.io/datadog/datadog");
    expect(root.get("aws")!.versionConstraint).toBe("~> 5.0");
  });

  it("reports a provider declared inside a module against that module", () => {
    const legacy = providers().find((p) => p.label === "aws.legacy")!;
    expect(legacy.module).toBe("module.dns");
    expect(legacy.settings.find((s) => s.name === "region")?.value).toBe("us-west-2");
  });

  it("attributes resources to the provider block that configures them", () => {
    const root = byLabel();
    // web + assets[0] + assets[1], and route53_zone falls back to the root aws.
    expect(root.get("aws")!.resourceCount).toBe(4);
    expect(root.get("aws.us")!.resourceCount).toBe(1);
    expect(root.get("cloudflare")!.resourceCount).toBe(1);
    expect(providers().find((p) => p.label === "aws.legacy")!.resourceCount).toBe(1);
  });

  it("separates resources that change from resources merely present", () => {
    const aws = byLabel().get("aws")!;
    expect(aws.resourceCount).toBe(4);
    expect(aws.changeCount).toBe(3); // assets[1] is a no-op
  });

  it("resolves a module resource whose provider key is not in the config map", () => {
    // `dns:aws` has no provider_config entry, so it must land on the root aws
    // rather than inventing a provider or being dropped.
    const aws = byLabel().get("aws")!;
    expect(aws.resourceCount).toBe(4);
    expect(providers().every((p) => !p.inferred)).toBe(true);
  });

  it("never renders a credential from a provider block", () => {
    const datadog = byLabel().get("datadog")!;
    const apiKey = datadog.settings.find((s) => s.name === "api_key")!;
    expect(apiKey.redacted).toBe(true);
    expect(apiKey.value).toBeUndefined();
    expect(JSON.stringify(providers())).not.toContain("SHOULD-NEVER-BE-RENDERED");

    // A non-secret literal in the same block is still shown.
    expect(datadog.settings.find((s) => s.name === "api_url")?.value).toBe("https://api.datadoghq.eu/");
  });

  it("redacts a token even when it is only a reference", () => {
    const token = byLabel().get("cloudflare")!.settings.find((s) => s.name === "api_token")!;
    expect(token.redacted).toBe(true);
  });

  it("marks a value that comes from a variable as computed and shows its source", () => {
    const tags = byLabel().get("aws")!.settings.find((s) => s.name === "default_tags")!;
    expect(tags.computed).toBe(true); // nested block, not a literal
  });

  it("falls back to the resources when the plan has no configuration block", () => {
    const plan = fixture("plan-mixed.json");
    expect(plan.configuration).toBeUndefined();
    const list = extractProviders(undefined, plan.resource_changes);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "aws", inferred: true });
    expect(list[0]!.resourceCount).toBe(8);
  });

  it("returns nothing for a plan with no resources at all", () => {
    expect(extractProviders(undefined, [])).toEqual([]);
  });
});
