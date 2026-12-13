import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PlanParseError, classifyActions, parsePlan, shortProvider } from "../src/core/parse";
import { totalChanges } from "../src/core/types";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "..", "fixtures", name), "utf8"));

const mixed = () => parsePlan(fixture("plan-mixed.json"), { label: "dev / eu-west-1" });

describe("classifyActions", () => {
  it.each([
    [["no-op"], "no-op", false],
    [[], "no-op", false],
    [["create"], "create", false],
    [["update"], "update", false],
    [["delete"], "delete", false],
    [["read"], "read", false],
    [["forget"], "forget", false],
    [["delete", "create"], "replace", false],
    [["create", "delete"], "replace", true],
  ])("maps %j to %s", (actions, expected, cbd) => {
    const result = classifyActions(actions as string[]);
    expect(result.action).toBe(expected);
    expect(result.createBeforeDestroy).toBe(cbd);
  });
});

describe("shortProvider", () => {
  it("strips the registry prefix", () => {
    expect(shortProvider("registry.terraform.io/hashicorp/aws")).toBe("aws");
    expect(shortProvider(undefined)).toBe("");
  });
});

describe("parsePlan", () => {
  it("counts every action including no-ops", () => {
    const report = mixed();
    expect(report.counts).toMatchObject({
      create: 2,
      update: 2,
      replace: 1,
      delete: 1,
      read: 1,
      "no-op": 1,
    });
    expect(totalChanges(report.counts)).toBe(6);
  });

  it("excludes no-op and data sources from the rendered resource list", () => {
    const addresses = mixed().resources.map((r) => r.address);
    expect(addresses).not.toContain("aws_iam_role.runner");
    expect(addresses).not.toContain("data.aws_ami.ubuntu");
  });

  it("keeps data source reads in a list of their own", () => {
    const report = mixed();
    expect(report.dataReads.map((r) => r.address)).toEqual(["data.aws_ami.ubuntu"]);
    expect(report.dataReads[0]?.mode).toBe("data");
    expect(report.dataReads[0]?.action).toBe("read");
    // The Data reads tab and the "to read" stat count the same thing.
    expect(report.dataReads).toHaveLength(report.counts.read);
    expect(report).not.toHaveProperty("dataReadsInMarkdown");
  });

  it("never moves data sources into the changes, even with includeDataSources", () => {
    const report = parsePlan(fixture("plan-mixed.json"), { label: "x", includeDataSources: true });
    expect(report.resources.map((r) => r.address)).toEqual(mixed().resources.map((r) => r.address));
    expect(report.dataReads.map((r) => r.address)).toEqual(["data.aws_ami.ubuntu"]);
    expect(report.counts).toEqual(mixed().counts);
    expect(report.dataReadsInMarkdown).toBe(true);
  });

  it("files anything with action read, or mode data, under data reads", () => {
    const change = (address: string, mode: string, actions: string[]) => ({
      address,
      mode,
      type: address.split(".").at(-2),
      name: address.split(".").at(-1),
      provider_name: "registry.terraform.io/hashicorp/null",
      change: { actions, before: null, after: {}, after_unknown: {} },
    });
    const report = parsePlan(
      {
        format_version: "1.2",
        resource_changes: [
          change("data.null_data_source.b", "data", ["read"]),
          change("null_resource.deferred", "managed", ["read"]),
          change("data.null_data_source.a", "data", ["read"]),
          change("data.null_data_source.same", "data", ["no-op"]),
          change("null_resource.made", "managed", ["create"]),
        ],
      },
      { label: "x" },
    );
    expect(report.resources.map((r) => r.address)).toEqual(["null_resource.made"]);
    expect(report.dataReads.map((r) => r.address)).toEqual([
      "data.null_data_source.a",
      "data.null_data_source.b",
      "null_resource.deferred",
    ]);
    expect(report.counts.read).toBe(3);
    expect(report.counts["no-op"]).toBe(1);
  });

  it("caps data reads with max-resources, like the changes", () => {
    const reads = Array.from({ length: 5 }, (_, i) => ({
      address: `data.null_data_source.d${i}`,
      mode: "data",
      type: "null_data_source",
      name: `d${i}`,
      provider_name: "registry.terraform.io/hashicorp/null",
      change: { actions: ["read"], before: null, after: {}, after_unknown: {} },
    }));
    const report = parsePlan(
      { format_version: "1.2", resource_changes: reads },
      { label: "x", maxResources: 2 },
    );
    expect(report.dataReads.map((r) => r.address)).toEqual([
      "data.null_data_source.d0",
      "data.null_data_source.d1",
    ]);
    expect(report.counts.read).toBe(5);
    // The truncation note is about changed resources; reads are not among them.
    expect(report.resourcesTruncated).toBeUndefined();
  });

  it("sorts the most destructive changes first", () => {
    expect(mixed().resources.map((r) => r.action).slice(0, 2)).toEqual(["delete", "replace"]);
  });

  it("captures action_reason and the paths that force replacement", () => {
    const lt = mixed().resources.find((r) => r.address === "aws_launch_template.api")!;
    expect(lt.action).toBe("replace");
    expect(lt.createBeforeDestroy).toBe(false);
    expect(lt.actionReason).toBe("replace_because_cannot_update");
    expect(lt.forcesReplacementPaths).toEqual(["image_id"]);
  });

  it("records the module address for nested resources", () => {
    const db = mixed().resources.find((r) => r.address.includes("aws_db_instance"))!;
    expect(db.module).toBe("module.database");
    expect(db.provider).toBe("aws");
  });

  it("never leaks a sensitive attribute value into the model", () => {
    const serialised = JSON.stringify(mixed());
    expect(serialised).not.toContain("hunter2-old");
    expect(serialised).not.toContain("hunter2-new");
    expect(serialised).not.toContain("postgres://user:pass");
  });

  it("redacts sensitive outputs but keeps plain ones", () => {
    const outputs = mixed().outputs;
    expect(outputs.map((o) => o.name)).toEqual(["alb_dns_name", "db_connection_string"]);
    const db = outputs.find((o) => o.name === "db_connection_string")!;
    expect(db.sensitive).toBe(true);
    expect(db.before).toBeUndefined();
    const alb = outputs.find((o) => o.name === "alb_dns_name")!;
    expect(alb.unknown).toBe(true);
    expect(alb.after).toBeUndefined();
  });

  it("tracks moved and imported resources", () => {
    const report = parsePlan(fixture("plan-mixed.json"), {
      label: "x",
      includeDataSources: true,
    });
    const ecr = report.resources.find((r) => r.address === "aws_ecr_repository.app")!;
    expect(ecr.importId).toBe("app");
  });

  it("surfaces refresh drift separately from planned changes", () => {
    const drift = mixed().drift;
    expect(drift).toHaveLength(1);
    expect(drift[0]?.address).toBe("aws_security_group.web");
  });

  it("derives a filesystem safe slug from the label", () => {
    expect(mixed().slug).toBe("dev-eu-west-1");
  });

  it("handles a plan with no changes", () => {
    const report = parsePlan(fixture("plan-no-changes.json"), { label: "prod" });
    expect(report.resources).toHaveLength(0);
    expect(totalChanges(report.counts)).toBe(0);
  });

  it("explains the mistake when handed a state file instead of a plan", () => {
    expect(() => parsePlan(fixture("state-not-plan.json"), { label: "x" })).toThrow(
      /looks like terraform state/,
    );
  });

  it("rejects input that is not a plan at all", () => {
    expect(() => parsePlan({ hello: "world" }, { label: "x" })).toThrow(PlanParseError);
    expect(() => parsePlan("nope", { label: "x" })).toThrow(PlanParseError);
  });

  it("caps the resource list and records what was dropped", () => {
    const report = parsePlan(fixture("plan-mixed.json"), { label: "x", maxResources: 2 });
    expect(report.resources).toHaveLength(2);
    expect(report.resourcesTruncated).toEqual({ shown: 2, total: 6 });
  });
});
