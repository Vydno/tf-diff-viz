/**
 * The only server terraform talks to while an example is planned, on
 * 127.0.0.1. It stands in for:
 *
 * - AWS: `AWS_ENDPOINT_URL` sends every AWS call here. STS answers with the
 *   documentation account; for the drift example, the read calls below answer
 *   from a list of objects (`world`), so the drift in that plan is what the
 *   real provider found when it refreshed.
 * - a private module registry, `registry.example.com`;
 * - Datadog's key check.
 *
 * It is also the HTTPS proxy of the plan step and refuses every tunnel, so a
 * call to a real API fails instead of leaving the machine. Anything it does
 * not know is an error that names the call.
 */
import { createServer } from "node:http";
import { ACCOUNT } from "./state.mjs";

const xmlText = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (name, inner) => `<${name}>${inner}</${name}>`;
const REQUEST = tag("requestId", "00000000-0000-4000-8000-000000000000");

/** Read calls with JSON bodies, by the operation in `X-Amz-Target`. Tags are `tags_all`: what AWS stores. */
const JSON_CALLS = {
  DescribeLogGroups: (world, input) => ({
    logGroups: world.all("aws_cloudwatch_log_group").filter((g) => g.name.startsWith(input.logGroupNamePrefix ?? "")).map((g) => ({
      logGroupName: g.name,
      arn: `${g.arn}:*`,
      logGroupArn: g.arn,
      retentionInDays: g.retention_in_days,
      logGroupClass: "STANDARD",
    })),
  }),
  ListTagsForResource: (world, input) => {
    if (input.ResourceType === "Parameter") return { TagList: tagList(world.find("aws_ssm_parameter", "name", input.ResourceId).tags_all, "Key", "Value") };
    return { tags: world.find("aws_cloudwatch_log_group", "arn", input.resourceArn).tags_all };
  },
  DescribeServices: (world, input) => ({
    failures: [],
    services: world.all("aws_ecs_service").filter((s) => input.services.some((id) => id === s.arn || id === s.name)).map((s) => ({
      serviceArn: s.arn,
      serviceName: s.name,
      clusterArn: `arn:aws:ecs:${s.region}:${ACCOUNT}:cluster/${s.cluster}`,
      status: "ACTIVE",
      launchType: s.launch_type,
      platformVersion: "LATEST",
      desiredCount: s.desired_count,
      runningCount: s.desired_count,
      pendingCount: 0,
      taskDefinition: s.task_definition,
      schedulingStrategy: "REPLICA",
      propagateTags: "NONE",
      enableECSManagedTags: false,
      enableExecuteCommand: s.enable_execute_command,
      availabilityZoneRebalancing: s.availability_zone_rebalancing ?? undefined,
      deploymentController: { type: "ECS" },
      deploymentConfiguration: { maximumPercent: s.deployment_maximum_percent, minimumHealthyPercent: s.deployment_minimum_healthy_percent },
      deployments: [],
      events: [],
      loadBalancers: [],
      serviceRegistries: [],
      networkConfiguration: {
        awsvpcConfiguration: {
          subnets: s.network_configuration[0].subnets,
          securityGroups: s.network_configuration[0].security_groups,
          assignPublicIp: "DISABLED",
        },
      },
      tags: tagList(s.tags_all, "key", "value"),
    })),
  }),
  GetQueueAttributes: (world, input) => {
    const q = world.find("aws_sqs_queue", "url", input.QueueUrl);
    if (!q) return undefined;
    return {
      Attributes: {
        QueueArn: q.arn,
        DelaySeconds: String(q.delay_seconds),
        MaximumMessageSize: String(q.max_message_size),
        MessageRetentionPeriod: String(q.message_retention_seconds),
        ReceiveMessageWaitTimeSeconds: String(q.receive_wait_time_seconds),
        VisibilityTimeout: String(q.visibility_timeout_seconds),
        SqsManagedSseEnabled: String(q.sqs_managed_sse_enabled ?? false),
      },
    };
  },
  ListQueueTags: (world, input) => ({ Tags: world.find("aws_sqs_queue", "url", input.QueueUrl).tags_all }),
  GetParameter: (world, input) => {
    const p = world.find("aws_ssm_parameter", "name", input.Name);
    return p && { Parameter: { Name: p.name, Type: p.type, Value: p.value, Version: p.version, ARN: p.arn, DataType: "text" } };
  },
  DescribeParameters: (world, input) => {
    const name = input.ParameterFilters[0].Values[0];
    const p = world.find("aws_ssm_parameter", "name", name);
    return { Parameters: p ? [{ Name: p.name, Type: p.type, Tier: p.tier, Version: p.version, DataType: "text", Description: p.description }] : [] };
  },
};
const NOT_FOUND = { GetParameter: "ParameterNotFound", GetQueueAttributes: "AWS.SimpleQueueService.NonExistentQueue" };

const tagList = (tags, key, value) => Object.entries(tags ?? {}).map(([k, v]) => ({ [key]: k, [value]: v }));

/** Read calls answered in XML, by `Action`. */
const XML_CALLS = {
  GetCallerIdentity: () =>
    tag("GetCallerIdentityResult", tag("Arn", `arn:aws:iam::${ACCOUNT}:user/example`) + tag("UserId", "EXAMPLE") + tag("Account", ACCOUNT)),
  DescribeSecurityGroups: (world, input) => {
    const g = world.find("aws_security_group", "id", input.get("GroupId.1"));
    const permission = (rule) =>
      tag("item",
        tag("ipProtocol", rule.protocol) + tag("fromPort", rule.from_port) + tag("toPort", rule.to_port) +
        tag("ipRanges", rule.cidr_blocks.map((cidr) => tag("item", tag("cidrIp", cidr) + (rule.description ? tag("description", xmlText(rule.description)) : ""))).join("")));
    return tag("securityGroupInfo", tag("item",
      tag("ownerId", ACCOUNT) + tag("groupId", g.id) + tag("groupName", g.name) + tag("groupDescription", xmlText(g.description)) +
      tag("vpcId", g.vpc_id) + tag("securityGroupArn", g.arn) +
      tag("ipPermissions", g.ingress.map(permission).join("")) + tag("ipPermissionsEgress", g.egress.map(permission).join("")) +
      tag("tagSet", Object.entries(g.tags_all).map(([k, v]) => tag("item", tag("key", xmlText(k)) + tag("value", xmlText(v)))).join(""))));
  },
  GetRolePolicy: (world, input) => {
    const p = world.find("aws_iam_role_policy", "id", `${input.get("RoleName")}:${input.get("PolicyName")}`);
    return tag("GetRolePolicyResult", tag("RoleName", p.role) + tag("PolicyName", p.name) + tag("PolicyDocument", encodeURIComponent(p.policy)));
  },
};

/** The objects the pretend account holds: state resources with the edits of `cloud.json` made outside terraform. */
export function worldOf(state, edits) {
  const objects = [];
  for (const resource of state.resources) {
    for (const instance of resource.instances) {
      const address = `${resource.module ? `${resource.module}.` : ""}${resource.type}.${resource.name}` +
        (instance.index_key === undefined ? "" : `[${JSON.stringify(instance.index_key)}]`);
      if (edits[address] === null) continue; // Deleted outside terraform.
      objects.push({ type: resource.type, attributes: { ...instance.attributes, ...edits[address] } });
    }
  }
  const all = (type) => objects.filter((o) => o.type === type).map((o) => o.attributes);
  return { all, find: (type, key, value) => all(type).find((o) => o[key] === value) };
}

const EMPTY = worldOf({ resources: [] }, {});

/**
 * Start the server. `modules` maps `namespace/name/provider` to its versions'
 * sources: `{ "platform/network/aws": { "2.3.1": "git::file:///…" } }`.
 */
export async function startMock(modules) {
  const mock = { world: EMPTY, refused: [], url: "", close: () => server.close() };

  function answer(req, body) {
    const path = new URL(req.url, "http://mock").pathname;
    const [, versionsOf] = /^\/v1\/modules\/(.+)\/versions$/.exec(path) ?? [];
    if (versionsOf && modules[versionsOf]) {
      return { json: { modules: [{ versions: Object.keys(modules[versionsOf]).map((version) => ({ version })) }] } };
    }
    const [, module, version] = /^\/v1\/modules\/(.+)\/([^/]+)\/download$/.exec(path) ?? [];
    if (module && modules[module]?.[version]) return { status: 204, headers: { "x-terraform-get": modules[module][version] } };

    if (path === "/api/v1/validate") return { json: { valid: true } };
    if (/^\/api\/v1\/monitor(\/\d+)?\/validate$/.test(path)) return { json: {} };

    const operation = String(req.headers["x-amz-target"] ?? "").split(".").pop();
    if (Object.hasOwn(JSON_CALLS, operation)) {
      const result = JSON_CALLS[operation](mock.world, JSON.parse(body));
      if (result) return { json: result };
      return { status: 400, json: { __type: NOT_FOUND[operation], message: "Not found." } };
    }
    const input = new URLSearchParams(body);
    const action = input.get("Action");
    if (action && Object.hasOwn(XML_CALLS, action)) {
      return { xml: tag(`${action}Response`, XML_CALLS[action](mock.world, input) + REQUEST) };
    }
    return undefined;
  }

  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      let reply;
      try {
        reply = answer(req, body);
      } catch (error) {
        mock.refused.push(`${req.method} ${req.url}: ${error.stack}`);
      }
      if (!reply) {
        mock.refused.push(`${req.method} ${req.url} ${req.headers["x-amz-target"] ?? new URLSearchParams(body).get("Action") ?? ""}`.trim());
        // 400, not 5xx: the providers retry a server error for minutes.
        res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ __type: "NotInTheExample", message: "The example's server has no answer to this call." }));
      } else if (reply.xml) res.writeHead(200, { "content-type": "text/xml" }).end(reply.xml);
      else if (reply.json) res.writeHead(reply.status ?? 200, { "content-type": "application/x-amz-json-1.1" }).end(JSON.stringify(reply.json));
      else res.writeHead(reply.status, reply.headers).end();
    });
  });
  server.on("connect", (req, socket) => {
    mock.refused.push(`CONNECT ${req.url}`);
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  mock.url = `http://127.0.0.1:${server.address().port}`;
  return mock;
}
