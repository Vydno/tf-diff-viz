/**
 * A synthetic `terraform show -json` plan the size of a real platform repo:
 * about 300 resources across six modules and the root, a spread of types and
 * actions with a few destroys and replaces, long values (YAML, JSON policies,
 * dashboards, scripts), 40 changed outputs of which some are over 10 KB and
 * three left alone, data source reads and drift, and module calls with a
 * `modules.json` and a base one to compare (`largePlanModules`).
 *
 * Used by `scripts/preview-entry.ts` and the test suite, never committed as
 * JSON. Deterministic: a seeded generator and no clock, so the same options
 * always give the same plan. Every value is made up: hosts are under
 * example.com / example.internal, the account is AWS's documentation account
 * 111122223333, and nothing looks like a credential.
 */

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };
type Action = "create" | "update" | "delete" | "replace";

export interface LargePlanOptions {
  /** Seed for the pseudo-random choices; the default gives the preview plan. */
  seed?: number;
  /** Multiplies every resource count; 7 gives about 2,000 resources. */
  scale?: number;
}

/** mulberry32: small, fast and good enough for picking fixture values. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ACCOUNT = "111122223333";
const REGION = "eu-west-1";

const clone = <T extends Json>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function tags(name: string, extra: Obj = {}): Obj {
  return { Name: name, Environment: "prod", ManagedBy: "terraform", ...extra };
}

function yamlValues(i: number, replicas: number, tag: string): string {
  const lines = [
    `# chart values for release ${i}`,
    `replicaCount: ${replicas}`,
    `image:`,
    `  repository: registry.example.com/platform/service-${i}`,
    `  tag: "${tag}"`,
    `  pullPolicy: IfNotPresent`,
    `resources:`,
    `  requests:`,
    `    cpu: 250m`,
    `    memory: 256Mi`,
    `  limits:`,
    `    cpu: "1"`,
    `    memory: 512Mi`,
    `service:`,
    `  type: ClusterIP`,
    `  port: 8080`,
    `ingress:`,
    `  enabled: true`,
    `  className: internal`,
    `  hosts:`,
    `    - host: service-${i}.example.internal`,
    `      paths:`,
    `        - path: /`,
    `          pathType: Prefix`,
    `podAnnotations:`,
    `  prometheus.io/scrape: "true"`,
    `  prometheus.io/port: "9090"`,
    `nodeSelector:`,
    `  workload: general`,
    `tolerations: []`,
    `affinity: {}`,
    `autoscaling:`,
    `  enabled: true`,
    `  minReplicas: ${replicas}`,
    `  maxReplicas: ${replicas * 4}`,
    `  targetCPUUtilizationPercentage: 70`,
  ];
  return lines.join("\n") + "\n";
}

function policy(i: number, actions: string[]): string {
  return JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Sid: `Service${i}Read`,
        Effect: "Allow",
        Action: actions,
        Resource: [`arn:aws:s3:::example-bucket-${i}`, `arn:aws:s3:::example-bucket-${i}/*`],
      },
      {
        Sid: "Logs",
        Effect: "Allow",
        Action: ["logs:CreateLogStream", "logs:PutLogEvents"],
        Resource: `arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/service/${i}:*`,
      },
    ],
  });
}

function dashboard(i: number, widgets: number): string {
  return JSON.stringify({
    widgets: Array.from({ length: widgets }, (_, w) => ({
      type: "metric",
      x: (w % 4) * 6,
      y: Math.floor(w / 4) * 6,
      width: 6,
      height: 6,
      properties: {
        title: `Service ${i} widget ${w}`,
        region: REGION,
        metrics: [["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", `app/service-${i}/${w}`]],
        period: 300,
        stat: "p99",
      },
    })),
  });
}

function userData(version: string): string {
  return [
    "#!/bin/bash",
    "set -euo pipefail",
    `echo "bootstrapping node, agent ${version}"`,
    "dnf install -y amazon-ssm-agent",
    `curl -fsSL https://downloads.example.com/agent/${version}/install.sh | bash`,
    "systemctl enable --now amazon-ssm-agent",
    "",
  ].join("\n");
}

/** One resource type inside one module. */
interface TypeSpec {
  type: string;
  count: number;
  /** Resource name; resources share it and differ by count index when `indexed`. */
  name: (i: number) => string;
  indexed?: boolean;
  provider?: string;
  /** Planned action by position; anything not listed is an update or, now and then, a create. */
  action?: (i: number) => Action | undefined;
  base: (i: number, rnd: () => number) => Obj;
  /** Turn a copy of the before state into the after state of an update or replace. */
  change: (after: Obj, i: number, rnd: () => number) => void;
  /** Attributes whose change forces the replacement. */
  replacePaths?: string[][];
  /** Computed after apply when the resource is created or replaced. */
  computed?: string[];
}

interface ModuleSpec {
  /** Module call name, "" for the root module. */
  name: string;
  types: TypeSpec[];
}

const MODULES: ModuleSpec[] = [
  {
    name: "",
    types: [
      {
        type: "aws_launch_template",
        count: 2,
        name: (i) => ["api", "worker"][i % 2]!,
        action: (i) => (i === 0 ? "replace" : undefined),
        base: (i) => ({ name_prefix: `node-${i}-`, image_id: "ami-0a1b2c3d4e5f60718", instance_type: "m6i.large", user_data: userData("7.2.0"), tags: tags(`lt-${i}`) }),
        change: (after) => {
          after["image_id"] = "ami-0f1e2d3c4b5a69788";
          after["user_data"] = userData("7.3.1");
        },
        replacePaths: [["image_id"]],
        computed: ["id", "arn", "latest_version"],
      },
      {
        type: "aws_s3_bucket",
        count: 6,
        name: (i) => `assets_${i}`,
        base: (i) => ({ bucket: `example-assets-${i}`, force_destroy: false, tags: tags(`assets-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`assets-${i}`, { CostCenter: "platform" });
        },
      },
      {
        type: "aws_iam_role",
        count: 4,
        name: (i) => `ci_${i}`,
        base: (i) => ({ name: `ci-role-${i}`, max_session_duration: 3600, assume_role_policy: policy(i, ["sts:AssumeRole"]), tags: tags(`ci-${i}`) }),
        change: (after) => {
          after["max_session_duration"] = 7200;
        },
      },
      {
        type: "aws_cloudwatch_log_group",
        count: 8,
        name: (i) => `service_${i}`,
        base: (i) => ({ name: `/service/${i}`, retention_in_days: 30, tags: tags(`logs-${i}`) }),
        change: (after) => {
          after["retention_in_days"] = 90;
        },
      },
      {
        type: "random_id",
        count: 2,
        provider: "registry.terraform.io/hashicorp/random",
        name: (i) => `suffix_${i}`,
        action: () => "create",
        base: () => ({ byte_length: 4 }),
        change: () => {},
        computed: ["hex", "b64_url", "id"],
      },
      {
        type: "null_resource",
        count: 2,
        provider: "registry.terraform.io/hashicorp/null",
        name: (i) => `migrate_${i}`,
        action: (i) => (i === 0 ? "delete" : undefined),
        base: (i) => ({ triggers: { schema: `v${i + 40}` } }),
        change: (after, i) => {
          after["triggers"] = { schema: `v${i + 41}` };
        },
      },
    ],
  },
  {
    name: "eks",
    types: [
      {
        type: "aws_eks_node_group",
        count: 6,
        name: (i) => ["system", "gpu", "general", "spot", "batch", "ingress"][i % 6]!,
        action: (i) => (i < 2 ? "replace" : undefined),
        base: (i) => ({
          node_group_name: `prod-${i}`,
          ami_type: "AL2_x86_64",
          instance_types: ["m6i.large"],
          scaling_config: [{ desired_size: 3, max_size: 6, min_size: 1 }],
          labels: { pool: `pool-${i}` },
          tags: tags(`ng-${i}`),
        }),
        change: (after, i) => {
          if (i < 2) {
            after["ami_type"] = "AL2023_x86_64_STANDARD";
            after["instance_types"] = ["m7i.large"];
          }
          after["scaling_config"] = [{ desired_size: 4, max_size: 6 + (i % 3), min_size: 1 }];
        },
        replacePaths: [["ami_type"], ["instance_types"]],
        computed: ["id", "arn"],
      },
      {
        type: "aws_security_group_rule",
        count: 48,
        name: () => "ingress",
        indexed: true,
        base: (i) => ({ type: "ingress", from_port: 443, to_port: 443, protocol: "tcp", cidr_blocks: [`10.${i % 4}.0.0/16`], description: "" }),
        change: (after) => {
          after["description"] = "Managed by Terraform";
        },
      },
      {
        type: "kubernetes_config_map",
        count: 3,
        provider: "registry.terraform.io/hashicorp/kubernetes",
        name: (i) => ["coredns", "aws_auth", "fluent_bit"][i]!,
        base: (i) => ({ metadata: [{ name: `cm-${i}`, namespace: "kube-system" }], data: { "config.yaml": yamlValues(100 + i, 2, "1.0.0") } }),
        change: (after, i) => {
          after["data"] = { "config.yaml": yamlValues(100 + i, 3, "1.0.1") };
        },
      },
      {
        type: "helm_release",
        count: 30,
        provider: "registry.terraform.io/hashicorp/helm",
        name: (i) => `service_${i}`,
        base: (i) => ({ name: `service-${i}`, chart: "service", repository: "https://charts.example.com", version: "1.14.2", values: [yamlValues(i, 2, `2.${i}.0`)] }),
        change: (after, i) => {
          after["values"] = [yamlValues(i, 3, `2.${i}.1`)];
          if (i % 5 < 2) after["version"] = "1.15.0";
        },
      },
    ],
  },
  {
    name: "network",
    types: [
      {
        type: "aws_subnet",
        count: 12,
        name: () => "private",
        indexed: true,
        base: (i) => ({ cidr_block: `10.0.${i}.0/24`, availability_zone: `${REGION}${"abc"[i % 3]}`, map_public_ip_on_launch: false, tags: tags(`private-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`private-${i}`, { CostCenter: "platform", Tier: "private" });
        },
      },
      {
        type: "aws_route_table",
        count: 8,
        name: () => "private",
        indexed: true,
        base: (i) => ({ vpc_id: "vpc-0123456789abcdef0", tags: tags(`rt-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`rt-${i}`, { CostCenter: "platform" });
        },
      },
      {
        type: "aws_route",
        count: 12,
        name: () => "nat",
        indexed: true,
        base: (i) => ({ destination_cidr_block: "0.0.0.0/0", nat_gateway_id: `nat-0${i % 3}aa`, route_table_id: `rtb-0${i}` }),
        change: (after, i) => {
          after["nat_gateway_id"] = `nat-0${(i + 1) % 3}bb`;
        },
      },
      {
        type: "aws_nat_gateway",
        count: 3,
        name: () => "main",
        indexed: true,
        action: (i) => (i > 0 ? "delete" : undefined),
        base: (i) => ({ allocation_id: `eipalloc-0${i}`, subnet_id: `subnet-0${i}`, tags: tags(`nat-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`nat-${i}`, { CostCenter: "platform" });
        },
      },
      {
        type: "aws_vpc_endpoint",
        count: 6,
        name: (i) => ["s3", "ecr_api", "ecr_dkr", "logs", "sts", "ssm"][i % 6]!,
        base: (i) => ({ vpc_endpoint_type: i === 0 ? "Gateway" : "Interface", private_dns_enabled: i !== 0, policy: policy(i, ["s3:GetObject"]) }),
        change: (after, i) => {
          after["policy"] = policy(i, ["s3:GetObject", "s3:ListBucket"]);
        },
      },
    ],
  },
  {
    name: "database",
    types: [
      {
        type: "aws_db_instance",
        count: 2,
        name: (i) => ["primary", "replica"][i]!,
        action: (i) => (i === 0 ? "replace" : undefined),
        base: (i) => ({ identifier: `prod-db-${i}`, engine: "postgres", engine_version: "15.7", instance_class: "db.r6g.large", allocated_storage: 200, storage_encrypted: i === 1 }),
        change: (after, i) => {
          if (i === 0) after["storage_encrypted"] = true;
          after["engine_version"] = "16.3";
        },
        replacePaths: [["storage_encrypted"]],
        computed: ["id", "endpoint", "address"],
      },
      {
        type: "aws_db_parameter_group",
        count: 4,
        name: (i) => `pg_${i}`,
        base: (i) => ({ family: "postgres15", name: `prod-pg-${i}`, parameter: [{ name: "log_min_duration_statement", value: "500" }] }),
        change: (after) => {
          after["family"] = "postgres16";
          after["parameter"] = [{ name: "log_min_duration_statement", value: "250" }];
        },
      },
      {
        type: "aws_secretsmanager_secret_version",
        // More than the default repeat threshold, all updates, so the same
        // sensitive change on each shows that a secret never forms a pattern.
        count: 6,
        name: (i) => `db_${i}`,
        action: () => "update",
        base: (i) => ({ secret_id: `arn:aws:secretsmanager:${REGION}:${ACCOUNT}:secret:db-${i}`, secret_string: "placeholder-not-a-secret" }),
        change: (after) => {
          after["secret_string"] = "placeholder-rotated";
        },
      },
      {
        type: "aws_db_subnet_group",
        count: 2,
        name: (i) => `db_${i}`,
        base: (i) => ({ name: `db-${i}`, subnet_ids: ["subnet-01", "subnet-02"] }),
        change: (after) => {
          after["subnet_ids"] = ["subnet-01", "subnet-02", "subnet-03"];
        },
      },
      {
        type: "aws_security_group",
        count: 6,
        name: (i) => `db_${i}`,
        action: (i) => (i === 5 ? "delete" : undefined),
        base: (i) => ({ name: `db-${i}`, description: "database access", vpc_id: "vpc-0123456789abcdef0", tags: tags(`sg-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`sg-${i}`, { CostCenter: "platform" });
        },
      },
    ],
  },
  {
    name: "iam",
    types: [
      {
        type: "aws_iam_policy",
        count: 20,
        name: (i) => `service_${i}`,
        base: (i) => ({ name: `service-${i}`, path: "/service/", policy: policy(i, ["s3:GetObject"]) }),
        change: (after, i) => {
          after["policy"] = policy(i, ["s3:GetObject", "s3:PutObject", "kms:Decrypt"]);
        },
      },
      {
        type: "aws_iam_role",
        count: 20,
        name: (i) => `service_${i}`,
        base: (i) => ({ name: `service-${i}`, max_session_duration: 3600, assume_role_policy: policy(i, ["sts:AssumeRole"]), tags: tags(`role-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`role-${i}`, { CostCenter: "platform" });
          if (i % 4 === 0) after["max_session_duration"] = 7200;
        },
      },
      {
        type: "aws_iam_role_policy_attachment",
        count: 24,
        name: (i) => `service_${i}`,
        action: (i) => (i >= 21 ? "delete" : undefined),
        base: (i) => ({ role: `service-${i % 20}`, policy_arn: `arn:aws:iam::${ACCOUNT}:policy/service/service-${i % 20}` }),
        change: (after, i) => {
          after["policy_arn"] = `arn:aws:iam::${ACCOUNT}:policy/service/service-${(i + 1) % 20}`;
        },
      },
    ],
  },
  {
    name: "monitoring",
    types: [
      {
        type: "aws_cloudwatch_metric_alarm",
        count: 20,
        name: (i) => `latency_${i}`,
        base: (i) => ({ alarm_name: `latency-${i}`, threshold: 500, evaluation_periods: 3, comparison_operator: "GreaterThanThreshold", alarm_actions: [`arn:aws:sns:${REGION}:${ACCOUNT}:alerts`] }),
        change: (after, i) => {
          after["threshold"] = 400 - (i % 3) * 50;
        },
      },
      {
        type: "aws_sns_topic",
        count: 4,
        name: (i) => ["alerts", "deploys", "billing", "security"][i]!,
        base: (i) => ({ name: `topic-${i}`, kms_master_key_id: "alias/aws/sns", tags: tags(`topic-${i}`) }),
        change: (after, i) => {
          after["tags"] = tags(`topic-${i}`, { CostCenter: "platform" });
        },
      },
      {
        type: "aws_cloudwatch_dashboard",
        count: 3,
        name: (i) => ["overview", "database", "edge"][i]!,
        base: (i) => ({ dashboard_name: `dash-${i}`, dashboard_body: dashboard(i, 24) }),
        change: (after, i) => {
          after["dashboard_body"] = dashboard(i, 28);
        },
      },
    ],
  },
  {
    name: "dns",
    types: [
      {
        type: "aws_route53_record",
        count: 30,
        name: (i) => `service_${i}`,
        base: (i) => ({ name: `service-${i}.example.com`, type: "CNAME", ttl: 300, records: [`lb-${i}.example.internal`] }),
        change: (after) => {
          after["ttl"] = 60;
        },
      },
      {
        type: "aws_acm_certificate",
        count: 3,
        name: (i) => ["apex", "wildcard", "internal"][i]!,
        base: (i) => ({ domain_name: ["example.com", "*.example.com", "*.example.internal"][i]!, validation_method: "DNS" }),
        change: (after) => {
          after["subject_alternative_names"] = ["www.example.com"];
        },
      },
    ],
  },
];

/** A copy of `value` with `true` at every key listed, for after_unknown and friends. */
function shadow(keys: readonly string[]): Obj {
  return Object.fromEntries(keys.map((key) => [key, true]));
}

function moduleAddress(name: string): string {
  return name === "" ? "" : `module.${name}`;
}

function resourceChanges(rnd: () => number, scale: number): Obj[] {
  const out: Obj[] = [];
  for (const mod of MODULES) {
    const prefix = mod.name === "" ? "" : `module.${mod.name}.`;
    for (const spec of mod.types) {
      for (let n = 0; n < spec.count * scale; n++) {
        const i = n % spec.count;
        const copy = Math.floor(n / spec.count);
        const baseName = spec.name(n);
        const name = copy === 0 || spec.indexed ? baseName : `${baseName}_${copy}`;
        const address = spec.indexed ? `${prefix}${spec.type}.${name}[${n}]` : `${prefix}${spec.type}.${name}`;
        // Destroys and replaces only on the first copy, so a scaled plan stays mostly updates.
        const planned = copy === 0 ? spec.action?.(i) : undefined;
        const action: Action = planned ?? (rnd() < 0.13 ? "create" : "update");

        const before = spec.base(n, rnd);
        const after = clone(before);
        spec.change(after, n, rnd);
        const computed = spec.computed ?? ["id"];

        const change: Obj = {
          actions:
            action === "replace"
              ? n % 2 === 0
                ? ["create", "delete"]
                : ["delete", "create"]
              : [action],
          before: action === "create" ? null : before,
          after: action === "delete" ? null : action === "create" ? before : after,
          after_unknown: action === "delete" ? false : action === "update" ? {} : shadow(computed),
          before_sensitive: action === "create" ? false : spec.type === "aws_secretsmanager_secret_version" ? { secret_string: true } : {},
          after_sensitive: action === "delete" ? false : spec.type === "aws_secretsmanager_secret_version" ? { secret_string: true } : {},
        };
        if (action === "replace") change["replace_paths"] = spec.replacePaths ?? [];

        const resource: Obj = {
          address,
          mode: "managed",
          type: spec.type,
          name: spec.indexed ? baseName : name,
          provider_name: spec.provider ?? "registry.terraform.io/hashicorp/aws",
          change,
        };
        if (spec.indexed) resource["index"] = n;
        if (mod.name !== "") resource["module_address"] = moduleAddress(mod.name);
        if (action === "replace") resource["action_reason"] = "replace_because_cannot_update";
        if (action === "delete") resource["action_reason"] = "delete_because_no_resource_config";
        out.push(resource);
      }
    }
  }
  return out;
}

function dataReads(): Obj[] {
  const reads: [string, string, string][] = [
    ["", "aws_caller_identity", "current"],
    ["", "aws_region", "current"],
    ["eks", "aws_ami", "eks_node"],
    ["eks", "aws_eks_cluster_auth", "this"],
    ["network", "aws_availability_zones", "available"],
    ...Array.from({ length: 8 }, (_, i): [string, string, string] => ["iam", "aws_iam_policy_document", `service_${i}`]),
    ["dns", "aws_route53_zone", "primary"],
  ];
  return reads.map(([mod, type, name]) => {
    const resource: Obj = {
      address: `${mod === "" ? "" : `module.${mod}.`}data.${type}.${name}`,
      mode: "data",
      type,
      name,
      provider_name: "registry.terraform.io/hashicorp/aws",
      action_reason: "read_because_config_unknown",
      change: { actions: ["read"], before: null, after: { id: `${type}-${name}` }, after_unknown: { json: true }, before_sensitive: false, after_sensitive: {} },
    };
    if (mod !== "") resource["module_address"] = `module.${mod}`;
    return resource;
  });
}

function drift(): Obj[] {
  const entry = (address: string, mod: string, type: string, name: string, actions: string[], before: Obj, after: Obj | null): Obj => {
    const out: Obj = {
      address,
      mode: "managed",
      type,
      name,
      provider_name: "registry.terraform.io/hashicorp/aws",
      change: { actions, before, after, after_unknown: {}, before_sensitive: {}, after_sensitive: after === null ? false : {} },
    };
    if (mod !== "") out["module_address"] = `module.${mod}`;
    return out;
  };
  return [
    entry("module.eks.aws_security_group_rule.ingress[3]", "eks", "aws_security_group_rule", "ingress", ["update"], { description: "" }, { description: "added in the console" }),
    entry("aws_s3_bucket.assets_1", "", "aws_s3_bucket", "assets_1", ["update"], { tags: tags("assets-1") }, { tags: tags("assets-1", { Owner: "someone" }) }),
    entry("module.network.aws_nat_gateway.main[2]", "network", "aws_nat_gateway", "main", ["delete"], { allocation_id: "eipalloc-02" }, null),
    entry("module.monitoring.aws_cloudwatch_metric_alarm.latency_4", "monitoring", "aws_cloudwatch_metric_alarm", "latency_4", ["update"], { threshold: 500 }, { threshold: 900 }),
    entry("module.iam.aws_iam_role.service_7", "iam", "aws_iam_role", "service_7", ["update"], { max_session_duration: 3600 }, { max_session_duration: 43200 }),
    // One of each remaining Drift tab outcome (all but `cut`, which takes a
    // `maxResources` below the plan's size). The plan adds this tag back:
    // a planned value that is the one from before the drift.
    entry("aws_s3_bucket.assets_4", "", "aws_s3_bucket", "assets_4", ["update"], { tags: tags("assets-4", { CostCenter: "platform" }) }, { tags: tags("assets-4") }),
    // More drifted attributes than a resource keeps (500), none of them the
    // tag the plan changes: the cut rows cannot be ruled out.
    entry("aws_s3_bucket.assets_2", "", "aws_s3_bucket", "assets_2", ["update"], driftTags("before"), driftTags("after")),
    // The plan creates this bucket, and refresh found it deleted.
    entry("aws_s3_bucket.assets_0", "", "aws_s3_bucket", "assets_0", ["delete"], { bucket: "example-assets-0" }, null),
    // Not in the plan at all.
    entry("aws_cloudwatch_log_group.drift_only_gone", "", "aws_cloudwatch_log_group", "drift_only_gone", ["delete"], { name: "drift-only-gone" }, null),
    entry("aws_s3_bucket.drift_only", "", "aws_s3_bucket", "drift_only", ["update"], { tags: tags("drift-only") }, { tags: tags("drift-only", { Owner: "someone" }) }),
    // Drift with no attribute rows: before and after read the same.
    entry("aws_s3_bucket.assets_3", "", "aws_s3_bucket", "assets_3", ["update"], { force_destroy: false }, { force_destroy: false }),
    // A policy edited in the console, in a resource the plan leaves alone:
    // a long value, so the row's body has a line diff.
    entry("aws_iam_policy.drift_console", "", "aws_iam_policy", "drift_console", ["update"], { policy: policy(90, ["s3:GetObject"]) }, { policy: policy(90, ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]) }),
  ];
}

/** 501 fake tags, each with another value after the drift. */
function driftTags(side: "before" | "after"): Obj {
  const out: Obj = {};
  for (let i = 0; i < 501; i++) out[`DriftTag${String(i).padStart(3, "0")}`] = `${side}-${i}`;
  return { tags: out };
}

function outputs(rnd: () => number): Obj {
  const out: Obj = {};
  const change = (before: Json, after: Json, extra: Obj = {}): Obj => ({
    actions: before === null ? ["create"] : ["update"],
    before,
    after,
    after_unknown: false,
    before_sensitive: false,
    after_sensitive: false,
    ...extra,
  });
  for (let i = 0; i < 30; i++) {
    const name = `service_${String(i).padStart(2, "0")}_endpoint`;
    out[name] = i % 7 === 0 ? change(null, `https://service-${i}.example.com`) : change(`https://lb-${i}.example.internal`, `https://service-${i}.example.com`);
  }
  out["vpc_id"] = change("vpc-0123456789abcdef0", "vpc-0fedcba9876543210");
  out["cluster_endpoint"] = change(null, null, { after_unknown: true });
  out["db_password"] = change("placeholder", "placeholder-rotated", { before_sensitive: true, after_sensitive: true });
  out["subnet_ids"] = change(
    Array.from({ length: 12 }, (_, i) => `subnet-0${i}`),
    Array.from({ length: 14 }, (_, i) => `subnet-0${i}`),
  );
  // Outputs over 10 KB.
  const catalog = (version: string): Obj =>
    Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [
        `service-${i}`,
        { url: `https://service-${i}.example.com`, port: 8080 + i, version, owners: ["team-a", "team-b"], weight: Math.round(rnd() * 100) },
      ]),
    );
  out["service_catalog"] = change(catalog("2.0.0"), catalog("2.1.0"));
  const records = (ttl: number): Json[] =>
    Array.from({ length: 120 }, (_, i) => ({ name: `service-${i}.example.com`, type: "CNAME", ttl, value: `lb-${i}.example.internal` }));
  out["dns_records"] = change(records(300), records(60));
  out["dashboards"] = change(null, Array.from({ length: 3 }, (_, i) => dashboard(i, 12)));
  out["iam_policies"] = change(
    Array.from({ length: 20 }, (_, i) => policy(i, ["s3:GetObject"])),
    Array.from({ length: 20 }, (_, i) => policy(i, ["s3:GetObject", "s3:PutObject"])),
  );
  // A map with a key of each kind: changed, added, removed and left alone.
  out["node_groups"] = change(
    { system: "AL2_x86_64", gpu: "AL2_x86_64_GPU", batch: "AL2_x86_64", spot: "AL2_x86_64", ingress: "BOTTLEROCKET_x86_64" },
    { system: "AL2023_x86_64_STANDARD", gpu: "AL2023_x86_64_NVIDIA", arm: "AL2023_ARM_64_STANDARD", spot: "AL2_x86_64", ingress: "BOTTLEROCKET_x86_64" },
  );
  out["region"] = change(null, REGION);
  // Left alone by this plan: listed only with All.
  const same = (value: Json, extra: Obj = {}): Obj => ({ ...change(value, value, extra), actions: ["no-op"] });
  out["account_id"] = same(ACCOUNT);
  out["default_tags"] = same({ environment: "production", owner: "platform", "cost-center": "1234" });
  out["admin_token"] = same("placeholder", { before_sensitive: true, after_sensitive: true });
  return out;
}

/** Terraform's types of the outputs, as `planned_values` states them; a few have none. */
function plannedOutputs(): Obj {
  const typed = (type: Json, sensitive = false): Obj => ({ sensitive, type });
  const out: Obj = {};
  for (let i = 0; i < 30; i++) out[`service_${String(i).padStart(2, "0")}_endpoint`] = typed("string");
  out["vpc_id"] = typed("string");
  out["cluster_endpoint"] = typed("string");
  out["db_password"] = typed("string", true);
  out["subnet_ids"] = typed(["list", "string"]);
  out["service_catalog"] = typed([
    "map",
    ["object", { url: "string", port: "number", version: "string", owners: ["list", "string"], weight: "number" }],
  ]);
  out["dns_records"] = typed(["list", ["object", { name: "string", type: "string", ttl: "number", value: "string" }]]);
  out["node_groups"] = typed(["map", "string"]);
  out["region"] = typed("string");
  out["account_id"] = typed("string");
  out["default_tags"] = typed(["map", "string"]);
  out["admin_token"] = typed("string", true);
  return out;
}

export function generateLargePlan(options: LargePlanOptions = {}): Obj {
  const rnd = prng(options.seed ?? 0x7f4a7c15);
  const scale = Math.max(1, Math.floor(options.scale ?? 1));
  return {
    format_version: "1.2",
    terraform_version: "1.9.8",
    timestamp: "2026-12-13T11:34:40Z",
    resource_changes: [...resourceChanges(rnd, scale), ...dataReads()],
    resource_drift: drift(),
    output_changes: outputs(rnd),
    planned_values: { outputs: plannedOutputs() },
    configuration: {
      provider_config: {
        aws: { name: "aws", full_name: "registry.terraform.io/hashicorp/aws", version_constraint: "~> 5.60", expressions: { region: { constant_value: REGION } } },
        "aws.us": { name: "aws", alias: "us", full_name: "registry.terraform.io/hashicorp/aws", expressions: { region: { constant_value: "us-east-1" } } },
        kubernetes: { name: "kubernetes", full_name: "registry.terraform.io/hashicorp/kubernetes", version_constraint: "~> 2.31" },
        helm: { name: "helm", full_name: "registry.terraform.io/hashicorp/helm", version_constraint: "~> 2.14" },
        random: { name: "random", full_name: "registry.terraform.io/hashicorp/random" },
        null: { name: "null", full_name: "registry.terraform.io/hashicorp/null" },
      },
      root_module: { module_calls: moduleCalls() },
    },
  };
}

/* ---------------------------------------------------------- modules ---- */

/**
 * The plan's module calls, as `configuration.root_module.module_calls`. No
 * resources are listed under them, so provider attribution is unchanged.
 * Every source is made up or points at example.com.
 */
function moduleCalls(): Obj {
  return {
    eks: {
      source: "terraform-aws-modules/eks/aws",
      version_constraint: "~> 20.8",
      module: {
        module_calls: {
          node_group: { source: "./modules/eks-managed-node-group", for_each_expression: { references: ["var.node_groups"] }, module: {} },
        },
      },
    },
    network: { source: "terraform-aws-modules/vpc/aws", version_constraint: ">= 5.5, < 6.0", module: {} },
    database: { source: "terraform-aws-modules/rds/aws", version_constraint: "~> 6.5", module: {} },
    iam: { source: "terraform-aws-modules/iam/aws//modules/iam-assumable-role", version_constraint: "5.39.1", module: {} },
    monitoring: { source: "git::https://git.example.com/platform/tf-monitoring.git?ref=v3.4.0", module: {} },
    dns: {
      source: "./modules/dns",
      module: { module_calls: { records: { source: "./records", count_expression: { constant_value: 2 }, module: {} } } },
    },
  };
}

/**
 * A `.terraform/modules/modules.json` for the plan above, as `terraform init`
 * writes it, and one for the base branch. Against the base: eks is a major
 * upgrade, network minor, database patch, iam the same, monitoring's ref
 * moved, `legacy_vpn` was removed, and `bastion` is a stale entry that the
 * configuration no longer calls. Both files also have the entries `terraform
 * init` writes for the modules of `terraform test` runs (`test.…` keys), which
 * the tab leaves out.
 */
export function largePlanModules(): { manifest: Obj; base: Obj } {
  const registry = (key: string, source: string, version: string): Obj => ({
    Key: key,
    Source: `registry.terraform.io/${source}`,
    Version: version,
    Dir: `.terraform/modules/${key}`,
  });
  const other = (key: string, source: string, dir: string): Obj => ({ Key: key, Source: source, Dir: dir });
  const monitoring = (ref: string) => other("monitoring", `git::https://git.example.com/platform/tf-monitoring.git?ref=${ref}`, ".terraform/modules/monitoring");
  const shared = [
    other("", "", "."),
    other("dns", "./modules/dns", "modules/dns"),
    other("dns.records", "./records", "modules/dns/records"),
    registry("iam", "terraform-aws-modules/iam/aws//modules/iam-assumable-role", "5.39.1"),
    other("test.tests.01_basic.setup", "./modules/dns", "modules/dns"),
  ];
  return {
    manifest: {
      Modules: [
        ...shared,
        registry("bastion", "terraform-aws-modules/ec2-instance/aws", "5.6.1"),
        registry("database", "terraform-aws-modules/rds/aws", "6.5.4"),
        registry("eks", "terraform-aws-modules/eks/aws", "20.8.4"),
        other("eks.node_group", "./modules/eks-managed-node-group", ".terraform/modules/eks/modules/eks-managed-node-group"),
        monitoring("v3.4.0"),
        registry("network", "terraform-aws-modules/vpc/aws", "5.8.1"),
        other("test.tests.01_basic.setup.records", "./records", "modules/dns/records"),
      ],
    },
    base: {
      Modules: [
        ...shared,
        registry("database", "terraform-aws-modules/rds/aws", "6.5.2"),
        registry("eks", "terraform-aws-modules/eks/aws", "19.21.0"),
        other("eks.node_group", "./modules/eks-managed-node-group", ".terraform/modules/eks/modules/eks-managed-node-group"),
        registry("legacy_vpn", "terraform-aws-modules/vpn-gateway/aws", "3.7.0"),
        monitoring("v3.3.1"),
        registry("network", "terraform-aws-modules/vpc/aws", "5.7.0"),
      ],
    },
  };
}
