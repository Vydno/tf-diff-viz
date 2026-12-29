/**
 * Prior state for the example plans, made without a cloud account.
 *
 * Terraform plans a configuration against an empty state, which gives every
 * attribute the configuration sets and marks the rest "known after apply".
 * `stateFromPlan` turns that plan into a state file, filling the unknown
 * attributes the way AWS would have (`computed`). References between resources
 * resolve one plan later, so `generate.mjs` plans again on the new state and
 * repeats until terraform itself says "No changes": only then is the state
 * taken as what the configuration would have left behind.
 */
import { createHash } from "node:crypto";

export const ACCOUNT = "123456789012"; // The account id AWS uses in its own documentation.

/** Hex digits that depend only on the address, so every run makes the same ids. */
function hex(seed, length) {
  return createHash("sha256").update(seed).digest("hex").slice(0, length);
}

/** Resources whose id is a prefix and 17 hex digits. */
const ID_PREFIX = {
  aws_instance: "i",
  aws_route_table: "rtb",
  aws_route_table_association: "rtbassoc",
  aws_security_group: "sg",
  aws_subnet: "subnet",
  aws_vpc: "vpc",
  aws_vpc_security_group_ingress_rule: "sgr",
};

/** The part of the ARN after `arn:aws:`; without a region for the global services. */
const ARN = {
  aws_acm_certificate: (a, id) => `acm:${a.region}:${ACCOUNT}:certificate/${id}`,
  aws_cloudfront_distribution: (a, id) => `cloudfront::${ACCOUNT}:distribution/${id}`,
  aws_cloudwatch_event_rule: (a) => `events:${a.region}:${ACCOUNT}:rule/${a.name}`,
  aws_cloudwatch_log_group: (a) => `logs:${a.region}:${ACCOUNT}:log-group:${a.name}`,
  aws_cloudwatch_metric_alarm: (a) => `cloudwatch:${a.region}:${ACCOUNT}:alarm:${a.alarm_name}`,
  aws_db_instance: (a) => `rds:${a.region}:${ACCOUNT}:db:${a.identifier}`,
  aws_db_parameter_group: (a) => `rds:${a.region}:${ACCOUNT}:pg:${a.name}`,
  aws_db_subnet_group: (a) => `rds:${a.region}:${ACCOUNT}:subgrp:${a.name}`,
  aws_dynamodb_table: (a) => `dynamodb:${a.region}:${ACCOUNT}:table/${a.name}`,
  aws_ecr_repository: (a) => `ecr:${a.region}:${ACCOUNT}:repository/${a.name}`,
  aws_ecs_cluster: (a) => `ecs:${a.region}:${ACCOUNT}:cluster/${a.name}`,
  aws_ecs_service: (a) => `ecs:${a.region}:${ACCOUNT}:service/${a.cluster}/${a.name}`,
  aws_ecs_task_definition: (a) => `ecs:${a.region}:${ACCOUNT}:task-definition/${a.family}:41`,
  aws_iam_role: (a) => `iam::${ACCOUNT}:role/${a.name}`,
  aws_instance: (a, id) => `ec2:${a.region}:${ACCOUNT}:instance/${id}`,
  aws_kms_key: (a, id) => `kms:${a.region}:${ACCOUNT}:key/${id}`,
  aws_lb_target_group: (a, id) => `elasticloadbalancing:${a.region}:${ACCOUNT}:targetgroup/${a.name}/${id}`,
  aws_route53_zone: (a, id) => `route53:::hostedzone/${id}`,
  aws_route_table: (a, id) => `ec2:${a.region}:${ACCOUNT}:route-table/${id}`,
  aws_s3_bucket: (a) => `s3:::${a.bucket}`,
  aws_security_group: (a, id) => `ec2:${a.region}:${ACCOUNT}:security-group/${id}`,
  aws_sns_topic: (a) => `sns:${a.region}:${ACCOUNT}:${a.name}`,
  aws_sqs_queue: (a) => `sqs:${a.region}:${ACCOUNT}:${a.name}`,
  aws_ssm_parameter: (a) => `ssm:${a.region}:${ACCOUNT}:parameter${a.name}`,
  aws_subnet: (a, id) => `ec2:${a.region}:${ACCOUNT}:subnet/${id}`,
  aws_vpc: (a, id) => `ec2:${a.region}:${ACCOUNT}:vpc/${id}`,
  aws_vpc_security_group_ingress_rule: (a, id) => `ec2:${a.region}:${ACCOUNT}:security-group-rule/${id}`,
  aws_wafv2_web_acl: (a, id) => `wafv2:${a.region}:${ACCOUNT}:global/webacl/${a.name}/${id}`,
};

const uuid = (seed) => hex(seed, 32).replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
const zoneId = (address) => `Z${hex(address, 20).toUpperCase()}`;
const arn = (type, attrs, address) => `arn:aws:${ARN[type](attrs, bareId(type, address))}`;

/** The identifier inside an ARN, for the types whose ARN is not made of their name. */
function bareId(type, address) {
  if (ID_PREFIX[type]) return `${ID_PREFIX[type]}-${hex(address, 17)}`;
  if (type === "aws_route53_zone") return zoneId(address);
  if (type === "aws_cloudfront_distribution") return `E${hex(address, 13).toUpperCase()}`;
  if (type === "aws_lb_target_group") return hex(address, 16);
  return uuid(address);
}

/** Types whose `id` is one of their other attributes, or is made of them. */
const ID = {
  aws_cloudwatch_dashboard: (a) => a.dashboard_name,
  aws_cloudwatch_event_rule: (a) => a.name,
  aws_cloudwatch_log_group: (a) => a.name,
  aws_cloudwatch_metric_alarm: (a) => a.alarm_name,
  aws_db_instance: (a, address) => `db-${hex(address, 26).toUpperCase()}`,
  aws_db_parameter_group: (a) => a.name,
  aws_db_subnet_group: (a) => a.name,
  aws_dynamodb_table: (a) => a.name,
  aws_ecr_repository: (a) => a.name,
  aws_ecs_task_definition: (a) => a.family,
  aws_iam_role: (a) => a.name,
  aws_iam_role_policy: (a) => `${a.role}:${a.name}`,
  aws_iam_role_policy_attachment: (a) => `${a.role}/${a.policy_arn}`,
  aws_kms_alias: (a) => a.name,
  aws_route53_record: (a) => `${a.zone_id}_${a.name}_${a.type}`,
  aws_s3_bucket: (a) => a.bucket,
  aws_s3_bucket_lifecycle_configuration: (a) => a.bucket,
  aws_s3_bucket_public_access_block: (a) => a.bucket,
  aws_s3_bucket_versioning: (a) => a.bucket,
  aws_sqs_queue: (a) => `https://sqs.${a.region}.amazonaws.com/${ACCOUNT}/${a.name}`,
  aws_ssm_parameter: (a) => a.name,
};
const ARN_IS_ID = new Set(["aws_acm_certificate", "aws_ecs_cluster", "aws_ecs_service", "aws_lb_target_group", "aws_sns_topic"]);

/** Computed attributes that a plan shows, or that another resource refers to. */
const OTHER = {
  "aws_acm_certificate.status": () => "ISSUED",
  "aws_cloudfront_distribution.domain_name": (a, address) => `d${hex(address, 13)}.cloudfront.example`,
  "aws_db_instance.address": (a) => `${a.identifier}.db.orchard.example`,
  "aws_db_instance.endpoint": (a) => `${a.identifier}.db.orchard.example:5432`,
  "aws_db_instance.port": () => 5432,
  "aws_ecr_repository.repository_url": (a) => `${ACCOUNT}.dkr.ecr.${a.region}.amazonaws.com/${a.name}`,
  "aws_ecs_task_definition.arn_without_revision": (a) => `arn:aws:ecs:${a.region}:${ACCOUNT}:task-definition/${a.family}`,
  "aws_ecs_task_definition.enable_fault_injection": () => false,
  "aws_ecs_task_definition.revision": () => 41,
  "aws_kms_key.key_id": (a, address) => uuid(address),
  "aws_lb_target_group.arn_suffix": (a, address) => `targetgroup/${a.name}/${bareId("aws_lb_target_group", address)}`,
  "aws_lb_target_group.connection_termination": () => false,
  "aws_lb_target_group.health_check.matcher": () => "200",
  "aws_lb_target_group.health_check.timeout": () => 5,
  "aws_lb_target_group.ip_address_type": () => "ipv4",
  "aws_lb_target_group.load_balancing_algorithm_type": () => "round_robin",
  "aws_lb_target_group.load_balancing_anomaly_mitigation": () => "off",
  "aws_lb_target_group.load_balancing_cross_zone_enabled": () => "use_load_balancer_configuration",
  "aws_lb_target_group.name_prefix": () => "",
  "aws_lb_target_group.protocol_version": () => "HTTP1",
  "aws_route53_zone.zone_id": (a, address) => zoneId(address),
  "aws_s3_bucket.bucket_domain_name": (a) => `${a.bucket}.s3.amazonaws.com`,
  "aws_s3_bucket.bucket_regional_domain_name": (a) => `${a.bucket}.s3.${a.region}.amazonaws.com`,
  "aws_sqs_queue.url": (a) => ID.aws_sqs_queue(a),
  "aws_ssm_parameter.version": () => 7,
  "aws_ssm_parameter.data_type": () => "text",
  "aws_subnet.private_dns_hostname_type_on_launch": () => "ip-name",
  "aws_vpc.enable_dns_hostnames": () => false,
  "aws_vpc_security_group_ingress_rule.security_group_rule_id": (a, address) => bareId("aws_vpc_security_group_ingress_rule", address),
  "cloudflare_dns_record.modified_on": () => "2025-11-03T10:12:00Z",
  "cloudflare_dns_record.proxiable": () => true,
};

/**
 * The value of an attribute only the provider knows. Where nothing in an
 * example shows it, an empty collection or `null` by its type in the
 * provider's schema: terraform takes those as "not set" and leaves them alone.
 */
function computed(type, address, attrs, name, schema) {
  if (name === "id") {
    if (ID[type]) return ID[type](attrs, address);
    if (ARN_IS_ID.has(type)) return arn(type, attrs, address);
    // Cloudflare's ids are 32 hex digits; Datadog's are numbers written as text.
    if (type.startsWith("cloudflare_")) return hex(address, 32);
    if (type.startsWith("datadog_")) return String(100_000_000 + (parseInt(hex(address, 8), 16) % 900_000_000));
    return bareId(type, address);
  }
  if (name === "arn" && ARN[type]) return arn(type, attrs, address);
  const other = OTHER[`${type}.${name}`];
  if (other) return other(attrs, address);
  const kind = schema.attributes[name]?.type?.[0];
  return kind === "list" || kind === "set" ? [] : kind === "map" ? {} : null;
}

/** `after` with every part `after_unknown` marks filled in by `make`, which gets the attribute's path without list positions. */
function fill(after, unknown, path, make) {
  if (unknown === true) return make(path);
  if (Array.isArray(unknown)) return unknown.map((part, i) => fill(after?.[i], part, path, make));
  if (unknown !== null && typeof unknown === "object") {
    const out = { ...after };
    for (const [key, part] of Object.entries(unknown)) out[key] = fill(after?.[key], part, path === "" ? key : `${path}.${key}`, make);
    return out;
  }
  return after;
}

/** The paths a `*_sensitive` shadow marks, as a state file writes them. */
function sensitivePaths(shadow, path = []) {
  if (shadow === true) return [path];
  if (Array.isArray(shadow)) {
    return shadow.flatMap((part, i) => sensitivePaths(part, [...path, { type: "index", value: { value: i, type: "number" } }]));
  }
  if (shadow !== null && typeof shadow === "object") {
    return Object.entries(shadow).flatMap(([key, part]) => sensitivePaths(part, [...path, { type: "get_attr", value: key }]));
  }
  return [];
}

/** Every resource of a `planned_values` module tree, by address: it has each one's schema version. */
function plannedResources(module, out = new Map()) {
  for (const resource of module?.resources ?? []) out.set(resource.address, resource);
  for (const child of module?.child_modules ?? []) plannedResources(child, out);
  return out;
}

/** The state (version 4) that applying `plan` would leave. `schemas` is `provider_schemas` of `terraform providers schema -json`. */
export function stateFromPlan(plan, schemas) {
  const planned = plannedResources(plan.planned_values.root_module);
  const resources = [];
  for (const rc of plan.resource_changes) {
    if (rc.mode !== "managed" || rc.change.after === null) continue;
    const { after, after_unknown: unknown, after_sensitive: sensitive } = rc.change;
    const schema = schemas[rc.provider_name].resource_schemas[rc.type].block;
    const attributes = fill(after, unknown, "", (name) => computed(rc.type, rc.address, after, name, schema));
    resources.push({
      ...(rc.module_address ? { module: rc.module_address } : {}),
      mode: "managed",
      type: rc.type,
      name: rc.name,
      provider: providerOf(plan, rc),
      instances: [
        {
          ...(rc.index !== undefined ? { index_key: rc.index } : {}),
          schema_version: planned.get(rc.address).schema_version,
          attributes,
          sensitive_attributes: sensitivePaths(sensitive),
        },
      ],
    });
  }
  const outputs = {};
  for (const [name, value] of Object.entries(plan.planned_values.outputs ?? {})) {
    if (value.type !== undefined) outputs[name] = { value: value.value, type: value.type, ...(value.sensitive ? { sensitive: true } : {}) };
  }
  return { version: 4, terraform_version: plan.terraform_version, serial: 1, lineage: "00000000-0000-4000-8000-000000000000", outputs, resources };
}

/** The provider configuration a resource uses, as a state file names it: `provider["…"]` with its alias. */
function providerOf(plan, rc) {
  let module = plan.configuration.root_module;
  // `module.edge["a"].module.waf` -> edge, waf. No example uses a dot in a key.
  for (const [, name] of (rc.module_address ?? "").matchAll(/(?:^|\.)module\.([^.[]+)/g)) module = module.module_calls[name].module;
  const config = module.resources.find((r) => r.mode === "managed" && r.type === rc.type && r.name === rc.name);
  // A resource only the state still has (being destroyed) is never asked for: its `after` is null.
  const alias = plan.configuration.provider_config[config.provider_config_key]?.alias;
  return `provider["${rc.provider_name}"]${alias ? `.${alias}` : ""}`;
}
