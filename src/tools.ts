import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

export const VERSION = "1.0.0";
export const DEFAULT_BASE_URL = "https://cloud.laravel.com/api";
export const DEFAULT_USER_AGENT = `laravel-cloud-mcp-server/${VERSION}`;

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";
type QueryValue = string | number | boolean | string[] | undefined;
type QueryParams = Record<string, QueryValue>;
type JsonObject = Record<string, unknown>;

export interface LaravelCloudClientConfig {
  apiToken: string;
  baseUrl?: string;
  userAgent?: string;
}

export class LaravelCloudApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly response: unknown,
  ) {
    super(message);
    this.name = "LaravelCloudApiError";
  }
}

export class LaravelCloudClient {
  private readonly apiToken: string;
  private readonly baseUrl: string;
  private readonly userAgent: string;

  constructor(config: LaravelCloudClientConfig) {
    this.apiToken = config.apiToken;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.userAgent = config.userAgent ?? DEFAULT_USER_AGENT;
  }

  async request(
    method: HttpMethod,
    path: string,
    options: { query?: QueryParams; body?: JsonObject } = {},
  ): Promise<unknown> {
    const url = new URL(`${this.baseUrl}/${path.replace(/^\//, "")}`);

    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        if (value.length > 0) {
          url.searchParams.set(key, value.join(","));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }

    const response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.apiToken}`,
        "Content-Type": "application/json",
        "User-Agent": this.userAgent,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const text = await response.text();
    const payload = parseResponseBody(text);

    if (!response.ok) {
      throw new LaravelCloudApiError(buildErrorMessage(response.status, payload), response.status, payload);
    }

    return payload;
  }
}

function parseResponseBody(text: string): unknown {
  if (text.length === 0) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function buildErrorMessage(status: number, payload: unknown): string {
  if (isJsonObject(payload) && typeof payload.message === "string") {
    return `Laravel Cloud API request failed with status ${status}: ${payload.message}`;
  }

  return `Laravel Cloud API request failed with status ${status}`;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function compactRecord(values: JsonObject): JsonObject {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

function compactQuery(values: QueryParams): QueryParams {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

function toToolResult(result: unknown): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
    structuredContent: {
      result,
    },
  };
}

const readOnly: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const mutating: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

const destructive: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
};

// ---------------------------------------------------------------------------
// Shared enums (mirrored from the Laravel Cloud OpenAPI spec).
// ---------------------------------------------------------------------------

const REGIONS = [
  "us-east-2",
  "us-east-1",
  "ca-central-1",
  "eu-central-1",
  "eu-west-1",
  "eu-west-2",
  "me-central-1",
  "ap-southeast-1",
  "ap-southeast-2",
  "ap-northeast-1",
] as const;

const INSTANCE_SIZES = [
  "flex-512mb",
  "flex-1gb",
  "flex-2gb",
  "flex.c-1vcpu-256mb",
  "flex.g-1vcpu-512mb",
  "flex.m-1vcpu-1gb",
  "flex.c-2vcpu-512mb",
  "flex.g-2vcpu-1gb",
  "flex.m-2vcpu-2gb",
  "flex.c-4vcpu-1gb",
  "flex.g-4vcpu-2gb",
  "flex.m-4vcpu-4gb",
  "flex.c-8vcpu-2gb",
  "flex.g-8vcpu-4gb",
  "flex.m-8vcpu-8gb",
  "pro.c-1vcpu-1gb",
  "pro.g-1vcpu-2gb",
  "pro.m-1vcpu-4gb",
  "pro.c-2vcpu-2gb",
  "pro.g-2vcpu-4gb",
  "pro.m-2vcpu-8gb",
  "pro.c-4vcpu-4gb",
  "pro.g-4vcpu-8gb",
  "pro.m-4vcpu-16gb",
  "pro.c-8vcpu-8gb",
  "pro.g-8vcpu-16gb",
  "pro.m-8vcpu-32gb",
  "dedicated.c-1vcpu-2gb",
  "dedicated.g-1vcpu-4gb",
  "dedicated.m-1vcpu-8gb",
  "dedicated.c-2vcpu-4gb",
  "dedicated.g-2vcpu-8gb",
  "dedicated.m-2vcpu-16gb",
  "dedicated.c-4vcpu-8gb",
  "dedicated.g-4vcpu-16gb",
  "dedicated.m-4vcpu-32gb",
  "dedicated.c-8vcpu-16gb",
  "dedicated.g-8vcpu-32gb",
  "dedicated.m-8vcpu-64gb",
  "mq-pro-256mb",
  "mq-pro-512mb",
  "mq-pro-1gb",
  "mq-pro-2gb",
  "mq-pro-4gb",
  "mq-pro-8gb",
  "mq-dedicated-256mb",
  "mq-dedicated-512mb",
  "mq-dedicated-1gb",
  "mq-dedicated-2gb",
  "mq-dedicated-4gb",
  "mq-dedicated-8gb",
] as const;

const CACHE_TYPES = ["laravel_valkey", "upstash_redis", "aws_elasticache_valkey", "aws_elasticache_redis"] as const;

const CACHE_SIZES = [
  "250mb",
  "1gb",
  "2.5gb",
  "5gb",
  "12gb",
  "50gb",
  "100gb",
  "500gb",
  "valkey-flex-250mb",
  "valkey-flex-1gb",
  "valkey-flex-2.5gb",
  "valkey-pro.250mb",
  "valkey-pro.1gb",
  "valkey-pro.2.5gb",
  "valkey-pro.5gb",
  "valkey-pro.12gb",
  "valkey-pro.25gb",
  "valkey-pro.50gb",
  "elasticache.cache.r7g.large",
  "elasticache.cache.r7g.xlarge",
  "elasticache.cache.r7g.2xlarge",
  "elasticache.cache.r7g.4xlarge",
  "elasticache.cache.r7g.8xlarge",
  "elasticache.cache.r7g.12xlarge",
  "elasticache.cache.r7g.16xlarge",
] as const;

const EVICTION_POLICIES = [
  "allkeys-lru",
  "noeviction",
  "volatile-lru",
  "allkeys-random",
  "volatile-random",
  "volatile-ttl",
  "allkeys-lfu",
  "volatile-lfu",
] as const;

const DATABASE_TYPES = [
  "laravel_mysql_84",
  "laravel_mysql_8",
  "aws_rds_mysql_8",
  "aws_rds_postgres_18",
  "neon_serverless_postgres_18",
  "neon_serverless_postgres_17",
  "neon_serverless_postgres_16",
] as const;

const ENVIRONMENT_COLORS = ["blue", "green", "orange", "purple", "red", "yellow", "cyan", "gray"] as const;
const PHP_VERSIONS = ["8.2:1", "8.3:1", "8.4:1", "8.5:1"] as const;
const NODE_VERSIONS = ["20", "22", "24"] as const;
const SOURCE_CONTROL_PROVIDERS = ["github", "gitlab", "bitbucket"] as const;

// ---------------------------------------------------------------------------
// Shared schema fragments.
// ---------------------------------------------------------------------------

const regionEnum = z.enum(REGIONS).describe("Cloud region. Use laravel_cloud_list_regions to discover valid values.");
const include = z.array(z.string()).optional().describe("Relationships to include in the response, e.g. [\"environments\"].");
const period = z.string().optional().describe("Metrics period window, e.g. 1h, 24h, 7d, 30d.");
const confirm = z.literal(true).describe("Must be true to confirm this destructive operation.");
const passthroughObject = z.record(z.string(), z.unknown());

const applicationId = z.string().min(1).describe("Application ID.");
const environmentId = z.string().min(1).describe("Environment ID.");
const databaseClusterId = z.string().min(1).describe("Database cluster ID.");
const schemaName = z.string().min(1).describe("Database (schema) name.");
const instanceId = z.string().min(1).describe("Instance ID.");
const cacheId = z.string().min(1).describe("Cache ID.");
const domainId = z.string().min(1).describe("Domain ID.");
const deploymentId = z.string().min(1).describe("Deployment ID.");
const commandId = z.string().min(1).describe("Command ID.");
const bucketId = z.string().min(1).describe("Object storage bucket (filesystem) ID.");
const bucketKeyId = z.string().min(1).describe("Object storage bucket key ID.");
const snapshotId = z.string().min(1).describe("Database snapshot ID.");
const backgroundProcessId = z.string().min(1).describe("Background process ID.");
const websocketServerId = z.string().min(1).describe("WebSocket cluster ID.");
const websocketApplicationId = z.string().min(1).describe("WebSocket application ID.");
const jobId = z.string().min(1).describe("Failed job ID.");

const backgroundProcessShape = {
  type: z.enum(["worker", "custom"]).describe("Process type."),
  processes: z.coerce.number().int().positive().describe("Number of processes to run."),
  command: z.string().optional().describe("Custom command to run. Required when type is 'custom'."),
  config: passthroughObject.optional().describe("Additional process configuration."),
};

/**
 * Register every Laravel Cloud tool on the given MCP server. Shared by the stdio
 * entrypoint (src/index.ts) and the Cloudflare Worker entrypoint (src/worker.ts).
 */
export function registerLaravelCloudTools(server: McpServer, client: LaravelCloudClient): void {
  // -------------------------------------------------------------------------
  // Meta
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_get_organization",
    {
      title: "Get organization",
      description: "Get details about the currently authenticated Laravel Cloud organization.",
      annotations: readOnly,
    },
    async () => toToolResult(await client.request("GET", "/meta/organization")),
  );

  server.registerTool(
    "laravel_cloud_list_regions",
    {
      title: "List regions",
      description: "List all available Laravel Cloud regions.",
      annotations: readOnly,
    },
    async () => toToolResult(await client.request("GET", "/meta/regions")),
  );

  server.registerTool(
    "laravel_cloud_get_usage",
    {
      title: "Get usage",
      description: "Get billing and usage data for the authenticated organization.",
      inputSchema: {
        period: z.coerce.number().int().optional().describe("Billing period to report on."),
        environment: z.string().optional().describe("Limit usage to a single environment ID."),
      },
      annotations: readOnly,
    },
    async (args) => toToolResult(await client.request("GET", "/usage", { query: compactQuery(args) })),
  );

  server.registerTool(
    "laravel_cloud_list_dedicated_clusters",
    {
      title: "List dedicated clusters",
      description: "Get a list of all dedicated clusters for the authenticated organization.",
      inputSchema: {
        region: z.string().optional().describe("Filter by region."),
        type: z.string().optional().describe("Filter by type."),
        status: z.string().optional().describe("Filter by status."),
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/dedicated-clusters", {
          query: compactQuery({
            "filter[region]": args.region,
            "filter[type]": args.type,
            "filter[status]": args.status,
          }),
        }),
      ),
  );

  // -------------------------------------------------------------------------
  // Applications
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_applications",
    {
      title: "List applications",
      description: "Get a list of all applications for the authenticated organization.",
      inputSchema: {
        name: z.string().optional().describe("Filter by name."),
        region: z.string().optional().describe("Filter by region."),
        slug: z.string().optional().describe("Filter by slug."),
        include,
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/applications", {
          query: compactQuery({
            "filter[name]": args.name,
            "filter[region]": args.region,
            "filter[slug]": args.slug,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_get_application",
    {
      title: "Get application",
      description: "Get a specific application.",
      inputSchema: { application: applicationId, include },
      annotations: readOnly,
    },
    async ({ application, include: inc }) =>
      toToolResult(await client.request("GET", `/applications/${application}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_create_application",
    {
      title: "Create application",
      description: "Create a new application from a source control repository.",
      inputSchema: {
        name: z.string().min(1).describe("Application name."),
        repository: z.string().min(1).describe("Repository identifier, e.g. owner/repo."),
        region: regionEnum,
        source_control_provider_type: z
          .enum(SOURCE_CONTROL_PROVIDERS)
          .optional()
          .describe("Source control provider."),
        cluster_id: z.string().optional().describe("Dedicated cluster ID to deploy to. Only set if your organization has one."),
      },
      annotations: mutating,
    },
    async (args) => toToolResult(await client.request("POST", "/applications", { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_update_application",
    {
      title: "Update application",
      description: "Update an application.",
      inputSchema: {
        application: applicationId,
        name: z.string().optional().describe("New application name."),
        slug: z.string().optional().describe("New application slug."),
        repository: z.string().optional().describe("New repository identifier."),
        source_control_provider_type: z.enum(SOURCE_CONTROL_PROVIDERS).optional().describe("Source control provider."),
        default_environment_id: z.string().optional().describe("Default environment ID."),
        slack_channel: z.string().nullable().optional().describe("Slack channel for notifications, or null to unset."),
      },
      annotations: mutating,
    },
    async ({ application, ...args }) =>
      toToolResult(await client.request("PATCH", `/applications/${application}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_application",
    {
      title: "Delete application",
      description: "Delete an application and all of its environments. This is irreversible.",
      inputSchema: { application: applicationId, confirm },
      annotations: destructive,
    },
    async ({ application }) => toToolResult(await client.request("DELETE", `/applications/${application}`)),
  );

  server.registerTool(
    "laravel_cloud_delete_application_avatar",
    {
      title: "Delete application avatar",
      description: "Remove the avatar from an application.",
      inputSchema: { application: applicationId },
      annotations: mutating,
    },
    async ({ application }) => toToolResult(await client.request("DELETE", `/applications/${application}/avatar`)),
  );

  // -------------------------------------------------------------------------
  // Environments
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_environments",
    {
      title: "List environments",
      description: "Get a list of all environments for the given application.",
      inputSchema: {
        application: applicationId,
        name: z.string().optional().describe("Filter by name."),
        status: z.string().optional().describe("Filter by status."),
        slug: z.string().optional().describe("Filter by slug."),
        include,
      },
      annotations: readOnly,
    },
    async ({ application, ...args }) =>
      toToolResult(
        await client.request("GET", `/applications/${application}/environments`, {
          query: compactQuery({
            "filter[name]": args.name,
            "filter[status]": args.status,
            "filter[slug]": args.slug,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_environment",
    {
      title: "Create environment",
      description: "Create a new environment for an application.",
      inputSchema: {
        application: applicationId,
        name: z.string().min(1).describe("Environment name."),
        branch: z.string().min(1).describe("Git branch to deploy."),
        cluster_id: z.string().optional().describe("Dedicated cluster ID to deploy to. Only set if your organization has one."),
      },
      annotations: mutating,
    },
    async ({ application, ...args }) =>
      toToolResult(await client.request("POST", `/applications/${application}/environments`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_environment",
    {
      title: "Get environment",
      description: "Get a specific environment.",
      inputSchema: { environment: environmentId, include },
      annotations: readOnly,
    },
    async ({ environment, include: inc }) =>
      toToolResult(await client.request("GET", `/environments/${environment}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_update_environment",
    {
      title: "Update environment",
      description: "Update an environment's deployment settings, runtime, and attached resources.",
      inputSchema: {
        environment: environmentId,
        name: z.string().optional().describe("Environment name."),
        slug: z.string().optional().describe("Environment slug."),
        color: z.enum(ENVIRONMENT_COLORS).optional().describe("UI color."),
        branch: z.string().optional().describe("Git branch to deploy."),
        uses_push_to_deploy: z.boolean().optional().describe("Auto-deploy on push to the branch."),
        uses_deploy_hook: z.boolean().optional().describe("Enable the deploy hook."),
        timeout: z.coerce.number().int().optional().describe("Deployment timeout in seconds."),
        php_version: z.enum(PHP_VERSIONS).optional().describe("PHP version."),
        node_version: z.enum(NODE_VERSIONS).optional().describe("Node version."),
        build_command: z.string().nullable().optional().describe("Build command, or null to clear."),
        deploy_command: z.string().nullable().optional().describe("Deploy command, or null to clear."),
        uses_vanity_domain: z.boolean().optional().describe("Use the Laravel Cloud vanity domain."),
        database_schema_id: z.string().nullable().optional().describe("Database schema to attach. Send null/empty to detach."),
        cache_id: z.string().nullable().optional().describe("Cache to attach. Send null/empty to detach."),
        websocket_application_id: z.string().nullable().optional().describe("WebSocket application to attach. Send null/empty to detach."),
        uses_octane: z.boolean().optional().describe("Run with Laravel Octane."),
        sleep_timeout: z.coerce.number().int().optional().describe("Sleep timeout in minutes."),
        shutdown_timeout: z.coerce.number().int().optional().describe("Shutdown timeout in seconds."),
        uses_purge_edge_cache_on_deploy: z.boolean().optional().describe("Purge edge cache on each deploy."),
        nightwatch_token: z.string().nullable().optional().describe("Nightwatch token, or null to clear."),
        cache_strategy: z.enum(["default", "bypass"]).optional().describe("Edge cache strategy."),
        response_headers_frame: z.enum(["deny", "sameorigin", "all"]).optional().describe("X-Frame-Options policy."),
        response_headers_content_type: z.enum(["nosniff", "none"]).optional().describe("X-Content-Type-Options policy."),
        response_headers_robots_tag: z
          .enum(["index, follow", "noindex, nofollow"])
          .optional()
          .describe("X-Robots-Tag policy."),
        response_headers_hsts: passthroughObject.optional().describe("HSTS response header configuration."),
        firewall_block_path: z.boolean().optional().describe("Block requests to sensitive paths."),
        firewall_browser_integrity_check: z.boolean().optional().describe("Enable browser integrity check."),
        filesystem_keys: z
          .array(
            z.object({
              id: z.string().describe("Object storage bucket ID."),
              disk: z.string().describe("Laravel filesystem disk name."),
              is_default_disk: z.boolean().describe("Whether this is the default disk."),
            }),
          )
          .optional()
          .describe("Object storage buckets to attach. Send [] to detach all."),
      },
      annotations: mutating,
    },
    async ({ environment, ...args }) =>
      toToolResult(await client.request("PATCH", `/environments/${environment}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_environment",
    {
      title: "Delete environment",
      description: "Delete an environment. This is irreversible.",
      inputSchema: { environment: environmentId, confirm },
      annotations: destructive,
    },
    async ({ environment }) => toToolResult(await client.request("DELETE", `/environments/${environment}`)),
  );

  server.registerTool(
    "laravel_cloud_start_environment",
    {
      title: "Start environment",
      description: "Start an environment and trigger a deployment.",
      inputSchema: {
        environment: environmentId,
        redeploy: z.boolean().optional().describe("Redeploy with the same commit as the latest deployment."),
      },
      annotations: mutating,
    },
    async ({ environment, ...args }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/start`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_stop_environment",
    {
      title: "Stop environment",
      description: "Stop an environment and cancel any in-progress deployment.",
      inputSchema: { environment: environmentId },
      annotations: mutating,
    },
    async ({ environment }) => toToolResult(await client.request("POST", `/environments/${environment}/stop`)),
  );

  server.registerTool(
    "laravel_cloud_get_environment_metrics",
    {
      title: "Get environment metrics",
      description: "Get metrics for a specific environment.",
      inputSchema: { environment: environmentId, period },
      annotations: readOnly,
    },
    async ({ environment, period: p }) =>
      toToolResult(await client.request("GET", `/environments/${environment}/metrics`, { query: compactQuery({ period: p }) })),
  );

  server.registerTool(
    "laravel_cloud_list_environment_logs",
    {
      title: "List environment logs",
      description: "Get a list of logs for the given environment within a time range.",
      inputSchema: {
        environment: environmentId,
        from: z.string().describe("Start of the time range (ISO 8601 or epoch)."),
        to: z.string().describe("End of the time range (ISO 8601 or epoch)."),
        query: z.string().optional().describe("Search query."),
        type: z.string().optional().describe("Log type filter."),
        case_sensitive: z.boolean().optional().describe("Match the query case-sensitively."),
        whole_word: z.boolean().optional().describe("Match whole words only."),
        instances: z.array(z.string()).optional().describe("Limit to specific instance IDs."),
        cursor: z.string().optional().describe("Pagination cursor."),
      },
      annotations: readOnly,
    },
    async ({ environment, instances, ...args }) =>
      toToolResult(
        await client.request("GET", `/environments/${environment}/logs`, {
          query: compactQuery({ ...args, "instances[]": instances }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_purge_edge_cache",
    {
      title: "Purge edge cache",
      description: "Purge the edge cache for all domains associated with the environment.",
      inputSchema: { environment: environmentId },
      annotations: mutating,
    },
    async ({ environment }) => toToolResult(await client.request("POST", `/environments/${environment}/purge-edge-cache`)),
  );

  server.registerTool(
    "laravel_cloud_add_environment_variables",
    {
      title: "Add environment variables",
      description: "Add or replace environment variables on an environment.",
      inputSchema: {
        environment: environmentId,
        method: z.enum(["append", "set"]).describe("'append' merges with existing variables; 'set' replaces them all."),
        variables: z
          .array(z.object({ key: z.string().describe("Variable name."), value: z.string().describe("Variable value.") }))
          .min(1)
          .describe("Variables to add."),
      },
      annotations: mutating,
    },
    async ({ environment, ...args }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/variables`, { body: args })),
  );

  server.registerTool(
    "laravel_cloud_delete_environment_variables",
    {
      title: "Delete environment variables",
      description: "Remove specific environment variables by key name.",
      inputSchema: {
        environment: environmentId,
        keys: z.array(z.string()).min(1).describe("Variable key names to remove."),
        confirm,
      },
      annotations: destructive,
    },
    async ({ environment, keys }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/variables/delete`, { body: { keys } })),
  );

  // -------------------------------------------------------------------------
  // Domains
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_domains",
    {
      title: "List domains",
      description: "List all domains for the given environment.",
      inputSchema: {
        environment: environmentId,
        name: z.string().optional().describe("Filter by name."),
        hostname_status: z.string().optional().describe("Filter by hostname status."),
        ssl_status: z.string().optional().describe("Filter by SSL status."),
        origin_status: z.string().optional().describe("Filter by origin status."),
        include,
      },
      annotations: readOnly,
    },
    async ({ environment, ...args }) =>
      toToolResult(
        await client.request("GET", `/environments/${environment}/domains`, {
          query: compactQuery({
            "filter[name]": args.name,
            "filter[hostname_status]": args.hostname_status,
            "filter[ssl_status]": args.ssl_status,
            "filter[origin_status]": args.origin_status,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_domain",
    {
      title: "Create domain",
      description: "Create a new domain for the given environment.",
      inputSchema: {
        environment: environmentId,
        name: z.string().min(1).describe("Domain name, e.g. example.com."),
        www_redirect: z.enum(["root_to_www", "www_to_root"]).optional().describe("WWW redirect behavior."),
        wildcard_enabled: z.boolean().nullable().optional().describe("Enable a wildcard subdomain (*.example.com)."),
        allow_downtime: z.boolean().nullable().optional().describe("Allow downtime during verification (flexible mode)."),
        cloudflare_strategy: z.enum(["dns_proxy", "dns", "none"]).optional().describe("Cloudflare DNS strategy."),
        verification_method: z.enum(["pre_verification", "real_time"]).optional().describe("Domain verification method."),
      },
      annotations: mutating,
    },
    async ({ environment, ...args }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/domains`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_domain",
    {
      title: "Get domain",
      description: "Show a specific domain.",
      inputSchema: {
        domain: domainId,
        verify: z.boolean().optional().describe("Re-check DNS verification while fetching."),
        include,
      },
      annotations: readOnly,
    },
    async ({ domain, ...args }) =>
      toToolResult(await client.request("GET", `/domains/${domain}`, { query: compactQuery(args) })),
  );

  server.registerTool(
    "laravel_cloud_update_domain",
    {
      title: "Update domain",
      description: "Update a specific domain.",
      inputSchema: {
        domain: domainId,
        verification_method: z.enum(["pre_verification", "real_time"]).describe("Domain verification method."),
      },
      annotations: mutating,
    },
    async ({ domain, verification_method }) =>
      toToolResult(await client.request("PATCH", `/domains/${domain}`, { body: { verification_method } })),
  );

  server.registerTool(
    "laravel_cloud_delete_domain",
    {
      title: "Delete domain",
      description: "Delete a specific domain.",
      inputSchema: { domain: domainId, confirm },
      annotations: destructive,
    },
    async ({ domain }) => toToolResult(await client.request("DELETE", `/domains/${domain}`)),
  );

  server.registerTool(
    "laravel_cloud_verify_domain",
    {
      title: "Verify domain",
      description: "Check whether the DNS records for a given domain have been properly set up.",
      inputSchema: { domain: domainId },
      annotations: mutating,
    },
    async ({ domain }) => toToolResult(await client.request("POST", `/domains/${domain}/verify`)),
  );

  // -------------------------------------------------------------------------
  // Commands
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_commands",
    {
      title: "List commands",
      description: "Get a list of all commands for the given environment.",
      inputSchema: {
        environment: environmentId,
        status: z.string().optional().describe("Filter by status."),
        command: z.string().optional().describe("Filter by command."),
        include,
      },
      annotations: readOnly,
    },
    async ({ environment, ...args }) =>
      toToolResult(
        await client.request("GET", `/environments/${environment}/commands`, {
          query: compactQuery({
            "filter[status]": args.status,
            "filter[command]": args.command,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_get_command",
    {
      title: "Get command",
      description: "Get the details of a specific command.",
      inputSchema: { command: commandId, include },
      annotations: readOnly,
    },
    async ({ command, include: inc }) =>
      toToolResult(await client.request("GET", `/commands/${command}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_run_command",
    {
      title: "Run command",
      description: "Run an Artisan or shell command on the given environment.",
      inputSchema: {
        environment: environmentId,
        command: z.string().min(1).describe("Command to run, e.g. 'php artisan migrate --force'."),
      },
      annotations: mutating,
    },
    async ({ environment, command }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/commands`, { body: { command } })),
  );

  // -------------------------------------------------------------------------
  // Deployments
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_deployments",
    {
      title: "List deployments",
      description: "Get a list of all deployments for the given environment.",
      inputSchema: {
        environment: environmentId,
        status: z.string().optional().describe("Filter by status."),
        branch_name: z.string().optional().describe("Filter by branch name."),
        commit_hash: z.string().optional().describe("Filter by commit hash."),
        include,
      },
      annotations: readOnly,
    },
    async ({ environment, ...args }) =>
      toToolResult(
        await client.request("GET", `/environments/${environment}/deployments`, {
          query: compactQuery({
            "filter[status]": args.status,
            "filter[branch_name]": args.branch_name,
            "filter[commit_hash]": args.commit_hash,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_initiate_deployment",
    {
      title: "Initiate deployment",
      description: "Initiate a deployment for the given environment.",
      inputSchema: { environment: environmentId },
      annotations: mutating,
    },
    async ({ environment }) => toToolResult(await client.request("POST", `/environments/${environment}/deployments`)),
  );

  server.registerTool(
    "laravel_cloud_get_deployment",
    {
      title: "Get deployment",
      description: "Get the details of a specific deployment.",
      inputSchema: { deployment: deploymentId, include },
      annotations: readOnly,
    },
    async ({ deployment, include: inc }) =>
      toToolResult(await client.request("GET", `/deployments/${deployment}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_get_deployment_logs",
    {
      title: "Get deployment logs",
      description: "Get the build and deploy logs for a specific deployment.",
      inputSchema: { deployment: deploymentId },
      annotations: readOnly,
    },
    async ({ deployment }) => toToolResult(await client.request("GET", `/deployments/${deployment}/logs`)),
  );

  // -------------------------------------------------------------------------
  // Instances
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_instances",
    {
      title: "List instances",
      description: "Get a list of all instances for the given environment.",
      inputSchema: {
        environment: environmentId,
        name: z.string().optional().describe("Filter by name."),
        type: z.string().optional().describe("Filter by type."),
        size: z.string().optional().describe("Filter by size."),
        scaling_type: z.string().optional().describe("Filter by scaling type."),
        include,
      },
      annotations: readOnly,
    },
    async ({ environment, ...args }) =>
      toToolResult(
        await client.request("GET", `/environments/${environment}/instances`, {
          query: compactQuery({
            "filter[name]": args.name,
            "filter[type]": args.type,
            "filter[size]": args.size,
            "filter[scaling_type]": args.scaling_type,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_instance",
    {
      title: "Create instance",
      description: "Create a new instance (service or managed queue) for an environment.",
      inputSchema: {
        environment: environmentId,
        name: z.string().min(1).describe("Instance name."),
        type: z.enum(["service", "managed_queue"]).describe("Instance type."),
        size: z.enum(INSTANCE_SIZES).describe("Instance size. Use laravel_cloud_list_instance_sizes to discover values."),
        scaling_type: z.enum(["none", "custom", "auto"]).describe("Scaling strategy."),
        min_replicas: z.coerce.number().int().describe("Minimum replicas (custom scaling)."),
        max_replicas: z.coerce.number().int().optional().describe("Maximum replicas (custom scaling)."),
        uses_scheduler: z.boolean().optional().describe("Run the Laravel scheduler on this instance."),
        sleep_with_app: z.boolean().optional().describe("Scale worker replicas to zero alongside the app."),
        scaling_cpu_threshold_percentage: z.coerce.number().int().nullable().optional().describe("CPU threshold for auto-scaling."),
        scaling_memory_threshold_percentage: z.coerce.number().int().nullable().optional().describe("Memory threshold for auto-scaling."),
        visibility_timeout: z.coerce.number().int().describe("Managed queue visibility timeout in seconds."),
        polling_interval: z.coerce.number().int().describe("Managed queue polling interval in seconds."),
        shutdown_timeout: z.coerce.number().int().describe("Shutdown timeout in seconds."),
        background_processes: z
          .array(z.object(backgroundProcessShape))
          .optional()
          .describe("Background processes to run on this instance."),
      },
      annotations: mutating,
    },
    async ({ environment, ...args }) =>
      toToolResult(await client.request("POST", `/environments/${environment}/instances`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_instance",
    {
      title: "Get instance",
      description: "Get the details of a specific instance.",
      inputSchema: { instance: instanceId, include },
      annotations: readOnly,
    },
    async ({ instance, include: inc }) =>
      toToolResult(await client.request("GET", `/instances/${instance}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_update_instance",
    {
      title: "Update instance",
      description: "Update an instance's size, scaling, and runtime settings.",
      inputSchema: {
        instance: instanceId,
        name: z.string().optional().describe("Instance name."),
        size: z.enum(INSTANCE_SIZES).optional().describe("Instance size."),
        scaling_type: z.enum(["none", "custom", "auto"]).optional().describe("Scaling strategy."),
        min_replicas: z.coerce.number().int().optional().describe("Minimum replicas (custom scaling)."),
        max_replicas: z.coerce.number().int().optional().describe("Maximum replicas (custom scaling)."),
        hibernation_timeout: z.coerce.number().int().nullable().optional().describe("Minutes before hibernation; null disables it."),
        uses_scheduler: z.boolean().optional().describe("Run the Laravel scheduler on this instance."),
        sleep_with_app: z.boolean().optional().describe("Scale worker replicas to zero alongside the app."),
        uses_octane: z.boolean().optional().describe("Run with Laravel Octane."),
        uses_inertia_ssr: z.boolean().optional().describe("Enable Inertia SSR."),
        scaling_cpu_threshold_percentage: z.coerce.number().int().nullable().optional().describe("CPU threshold for auto-scaling."),
        scaling_memory_threshold_percentage: z.coerce.number().int().nullable().optional().describe("Memory threshold for auto-scaling."),
        visibility_timeout: z.coerce.number().int().optional().describe("Managed queue visibility timeout in seconds."),
        polling_interval: z.coerce.number().int().optional().describe("Managed queue polling interval in seconds."),
        shutdown_timeout: z.coerce.number().int().optional().describe("Shutdown timeout in seconds."),
      },
      annotations: mutating,
    },
    async ({ instance, ...args }) =>
      toToolResult(await client.request("PATCH", `/instances/${instance}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_instance",
    {
      title: "Delete instance",
      description: "Delete an instance.",
      inputSchema: { instance: instanceId, confirm },
      annotations: destructive,
    },
    async ({ instance }) => toToolResult(await client.request("DELETE", `/instances/${instance}`)),
  );

  server.registerTool(
    "laravel_cloud_list_instance_sizes",
    {
      title: "List instance sizes",
      description: "List all available instance sizes grouped by category.",
      annotations: readOnly,
    },
    async () => toToolResult(await client.request("GET", "/instances/sizes")),
  );

  server.registerTool(
    "laravel_cloud_set_default_managed_queue",
    {
      title: "Set default managed queue",
      description: "Make this queue the environment's default, used when a job does not specify a queue.",
      inputSchema: { instance: instanceId },
      annotations: mutating,
    },
    async ({ instance }) => toToolResult(await client.request("POST", `/instances/${instance}/default`)),
  );

  server.registerTool(
    "laravel_cloud_pause_managed_queue",
    {
      title: "Pause managed queue",
      description: "Stop dispatching jobs to the queue's workers; queued messages are retained until resumed.",
      inputSchema: { instance: instanceId },
      annotations: mutating,
    },
    async ({ instance }) => toToolResult(await client.request("POST", `/instances/${instance}/pause`)),
  );

  server.registerTool(
    "laravel_cloud_resume_managed_queue",
    {
      title: "Resume managed queue",
      description: "Resume dispatching jobs to the queue's workers after it was paused.",
      inputSchema: { instance: instanceId },
      annotations: mutating,
    },
    async ({ instance }) => toToolResult(await client.request("POST", `/instances/${instance}/resume`)),
  );

  server.registerTool(
    "laravel_cloud_purge_managed_queue",
    {
      title: "Purge managed queue",
      description: "Permanently delete all messages currently in the queue. This cannot be undone.",
      inputSchema: { instance: instanceId, confirm },
      annotations: destructive,
    },
    async ({ instance }) => toToolResult(await client.request("POST", `/instances/${instance}/purge`)),
  );

  server.registerTool(
    "laravel_cloud_list_failed_jobs",
    {
      title: "List managed queue failed jobs",
      description: "Get a list of the jobs that have failed on the given managed queue.",
      inputSchema: { instance: instanceId },
      annotations: readOnly,
    },
    async ({ instance }) => toToolResult(await client.request("GET", `/instances/${instance}/failed-jobs`)),
  );

  server.registerTool(
    "laravel_cloud_retry_failed_job",
    {
      title: "Retry managed queue failed job",
      description: "Re-queue a failed job so it is processed again.",
      inputSchema: { instance: instanceId, job_id: jobId },
      annotations: mutating,
    },
    async ({ instance, job_id }) =>
      toToolResult(await client.request("POST", `/instances/${instance}/failed-jobs/${job_id}/retry`)),
  );

  server.registerTool(
    "laravel_cloud_delete_failed_job",
    {
      title: "Delete managed queue failed job",
      description: "Permanently remove a failed job from the given managed queue.",
      inputSchema: { instance: instanceId, job_id: jobId, confirm },
      annotations: destructive,
    },
    async ({ instance, job_id }) =>
      toToolResult(await client.request("DELETE", `/instances/${instance}/failed-jobs/${job_id}`)),
  );

  // -------------------------------------------------------------------------
  // Background processes
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_background_processes",
    {
      title: "List background processes",
      description: "Get a list of all background processes for the given instance.",
      inputSchema: { instance: instanceId, include },
      annotations: readOnly,
    },
    async ({ instance, include: inc }) =>
      toToolResult(
        await client.request("GET", `/instances/${instance}/background-processes`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_background_process",
    {
      title: "Create background process",
      description: "Create a new background process for an instance.",
      inputSchema: { instance: instanceId, ...backgroundProcessShape },
      annotations: mutating,
    },
    async ({ instance, ...args }) =>
      toToolResult(
        await client.request("POST", `/instances/${instance}/background-processes`, { body: compactRecord(args) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_get_background_process",
    {
      title: "Get background process",
      description: "Get the details of a specific background process.",
      inputSchema: { background_process: backgroundProcessId, include },
      annotations: readOnly,
    },
    async ({ background_process, include: inc }) =>
      toToolResult(
        await client.request("GET", `/background-processes/${background_process}`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_update_background_process",
    {
      title: "Update background process",
      description: "Update a background process.",
      inputSchema: {
        background_process: backgroundProcessId,
        type: z.enum(["worker", "custom"]).optional().describe("Process type."),
        processes: z.coerce.number().int().positive().optional().describe("Number of processes to run."),
        command: z.string().optional().describe("Custom command to run. Required when type is 'custom'."),
        config: passthroughObject.optional().describe("Additional process configuration."),
      },
      annotations: mutating,
    },
    async ({ background_process, ...args }) =>
      toToolResult(
        await client.request("PATCH", `/background-processes/${background_process}`, { body: compactRecord(args) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_delete_background_process",
    {
      title: "Delete background process",
      description: "Delete a background process.",
      inputSchema: { background_process: backgroundProcessId, confirm },
      annotations: destructive,
    },
    async ({ background_process }) =>
      toToolResult(await client.request("DELETE", `/background-processes/${background_process}`)),
  );

  // -------------------------------------------------------------------------
  // Caches
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_caches",
    {
      title: "List caches",
      description: "Get a list of all caches for the authenticated organization.",
      inputSchema: {
        type: z.string().optional().describe("Filter by type."),
        region: z.string().optional().describe("Filter by region."),
        status: z.string().optional().describe("Filter by status."),
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/caches", {
          query: compactQuery({
            "filter[type]": args.type,
            "filter[region]": args.region,
            "filter[status]": args.status,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_list_cache_types",
    {
      title: "List cache types",
      description: "List all available cache types with their configuration options.",
      annotations: readOnly,
    },
    async () => toToolResult(await client.request("GET", "/caches/types")),
  );

  server.registerTool(
    "laravel_cloud_create_cache",
    {
      title: "Create cache",
      description: "Create a new cache.",
      inputSchema: {
        type: z.enum(CACHE_TYPES).describe("Cache type."),
        name: z.string().min(1).describe("Cache name."),
        region: regionEnum,
        size: z.enum(CACHE_SIZES).describe("Cache size."),
        auto_upgrade_enabled: z.boolean().describe("Automatically upgrade the cache when needed."),
        is_public: z.boolean().describe("Whether the cache is publicly accessible."),
        eviction_policy: z.enum(EVICTION_POLICIES).optional().describe("Key eviction policy."),
      },
      annotations: mutating,
    },
    async (args) => toToolResult(await client.request("POST", "/caches", { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_cache",
    {
      title: "Get cache",
      description: "Get a specific cache.",
      inputSchema: { cache: cacheId },
      annotations: readOnly,
    },
    async ({ cache }) => toToolResult(await client.request("GET", `/caches/${cache}`)),
  );

  server.registerTool(
    "laravel_cloud_update_cache",
    {
      title: "Update cache",
      description: "Update a cache.",
      inputSchema: {
        cache: cacheId,
        name: z.string().optional().describe("Cache name."),
        size: z.enum(CACHE_SIZES).optional().describe("Cache size."),
        auto_upgrade_enabled: z.boolean().optional().describe("Automatically upgrade the cache when needed."),
        is_public: z.boolean().optional().describe("Whether the cache is publicly accessible."),
        eviction_policy: z.enum(EVICTION_POLICIES).optional().describe("Key eviction policy."),
      },
      annotations: mutating,
    },
    async ({ cache, ...args }) =>
      toToolResult(await client.request("PATCH", `/caches/${cache}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_cache",
    {
      title: "Delete cache",
      description: "Delete a cache.",
      inputSchema: { cache: cacheId, confirm },
      annotations: destructive,
    },
    async ({ cache }) => toToolResult(await client.request("DELETE", `/caches/${cache}`)),
  );

  server.registerTool(
    "laravel_cloud_get_cache_metrics",
    {
      title: "Get cache metrics",
      description: "Get metrics for a specific cache.",
      inputSchema: { cache: cacheId, period },
      annotations: readOnly,
    },
    async ({ cache, period: p }) =>
      toToolResult(await client.request("GET", `/caches/${cache}/metrics`, { query: compactQuery({ period: p }) })),
  );

  // -------------------------------------------------------------------------
  // Database clusters
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_database_clusters",
    {
      title: "List database clusters",
      description: "Get a list of all database clusters for the authenticated organization.",
      inputSchema: {
        type: z.string().optional().describe("Filter by type."),
        region: z.string().optional().describe("Filter by region."),
        status: z.string().optional().describe("Filter by status."),
        include,
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/databases/clusters", {
          query: compactQuery({
            "filter[type]": args.type,
            "filter[region]": args.region,
            "filter[status]": args.status,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_list_database_types",
    {
      title: "List database types",
      description: "List all available database types with their configuration schemas.",
      annotations: readOnly,
    },
    async () => toToolResult(await client.request("GET", "/databases/types")),
  );

  server.registerTool(
    "laravel_cloud_create_database_cluster",
    {
      title: "Create database cluster",
      description: "Create a new database cluster. The config object's fields vary by database type; see laravel_cloud_list_database_types.",
      inputSchema: {
        type: z.enum(DATABASE_TYPES).describe("Database type."),
        name: z.string().min(1).describe("Database cluster name."),
        region: regionEnum,
        config: passthroughObject.describe("Configuration object. Fields vary by database type."),
        cluster_id: z.coerce.number().int().nullable().optional().describe("Dedicated cluster ID, if applicable."),
      },
      annotations: mutating,
    },
    async (args) => toToolResult(await client.request("POST", "/databases/clusters", { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_database_cluster",
    {
      title: "Get database cluster",
      description: "Get a specific database cluster.",
      inputSchema: { database: databaseClusterId, include },
      annotations: readOnly,
    },
    async ({ database, include: inc }) =>
      toToolResult(await client.request("GET", `/databases/clusters/${database}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_update_database_cluster",
    {
      title: "Update database cluster",
      description: "Update a database cluster. The config object's fields vary by database type.",
      inputSchema: {
        database: databaseClusterId,
        config: passthroughObject.describe("Configuration object. Fields vary by database type."),
      },
      annotations: mutating,
    },
    async ({ database, config }) =>
      toToolResult(await client.request("PATCH", `/databases/clusters/${database}`, { body: { config } })),
  );

  server.registerTool(
    "laravel_cloud_delete_database_cluster",
    {
      title: "Delete database cluster",
      description: "Delete a database cluster. This is irreversible.",
      inputSchema: { database: databaseClusterId, confirm },
      annotations: destructive,
    },
    async ({ database }) => toToolResult(await client.request("DELETE", `/databases/clusters/${database}`)),
  );

  server.registerTool(
    "laravel_cloud_get_database_cluster_metrics",
    {
      title: "Get database cluster metrics",
      description: "Get metrics for a specific database cluster.",
      inputSchema: { database: databaseClusterId, period },
      annotations: readOnly,
    },
    async ({ database, period: p }) =>
      toToolResult(await client.request("GET", `/databases/clusters/${database}/metrics`, { query: compactQuery({ period: p }) })),
  );

  // -------------------------------------------------------------------------
  // Databases (schemas within a cluster)
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_databases",
    {
      title: "List databases",
      description: "Get a list of all databases for a specific database cluster.",
      inputSchema: { database: databaseClusterId, include },
      annotations: readOnly,
    },
    async ({ database, include: inc }) =>
      toToolResult(
        await client.request("GET", `/databases/clusters/${database}/databases`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_database",
    {
      title: "Create database",
      description: "Create a new database in a database cluster.",
      inputSchema: {
        database: databaseClusterId,
        name: z.string().min(1).describe("Database (schema) name."),
      },
      annotations: mutating,
    },
    async ({ database, name }) =>
      toToolResult(await client.request("POST", `/databases/clusters/${database}/databases`, { body: { name } })),
  );

  server.registerTool(
    "laravel_cloud_get_database",
    {
      title: "Get database",
      description: "Get a specific database within a cluster.",
      inputSchema: { database: databaseClusterId, schema: schemaName, include },
      annotations: readOnly,
    },
    async ({ database, schema, include: inc }) =>
      toToolResult(
        await client.request("GET", `/databases/clusters/${database}/databases/${schema}`, {
          query: compactQuery({ include: inc }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_delete_database",
    {
      title: "Delete database",
      description: "Delete a database from a database cluster.",
      inputSchema: { database: databaseClusterId, schema: schemaName, confirm },
      annotations: destructive,
    },
    async ({ database, schema }) =>
      toToolResult(await client.request("DELETE", `/databases/clusters/${database}/databases/${schema}`)),
  );

  // -------------------------------------------------------------------------
  // Database snapshots & restores
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_database_snapshots",
    {
      title: "List database snapshots",
      description: "Get a list of all snapshots for a specific database cluster.",
      inputSchema: { database: databaseClusterId, include },
      annotations: readOnly,
    },
    async ({ database, include: inc }) =>
      toToolResult(
        await client.request("GET", `/databases/clusters/${database}/snapshots`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_database_snapshot",
    {
      title: "Create database snapshot",
      description: "Create a new manual snapshot for a database cluster.",
      inputSchema: {
        database: databaseClusterId,
        name: z.string().min(1).describe("Snapshot name."),
        description: z.string().nullable().optional().describe("Optional description."),
      },
      annotations: mutating,
    },
    async ({ database, ...args }) =>
      toToolResult(await client.request("POST", `/databases/clusters/${database}/snapshots`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_database_snapshot",
    {
      title: "Get database snapshot",
      description: "Get a specific database snapshot.",
      inputSchema: { database_snapshot: snapshotId, include },
      annotations: readOnly,
    },
    async ({ database_snapshot, include: inc }) =>
      toToolResult(
        await client.request("GET", `/database-snapshots/${database_snapshot}`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_delete_database_snapshot",
    {
      title: "Delete database snapshot",
      description: "Delete a database snapshot.",
      inputSchema: { database_snapshot: snapshotId, confirm },
      annotations: destructive,
    },
    async ({ database_snapshot }) =>
      toToolResult(await client.request("DELETE", `/database-snapshots/${database_snapshot}`)),
  );

  server.registerTool(
    "laravel_cloud_create_database_restore",
    {
      title: "Create database restore",
      description: "Restore a database cluster from a point in time or snapshot into a new database.",
      inputSchema: {
        database: databaseClusterId,
        name: z.string().min(1).describe("Name of the new database created from the restore."),
        restore_time: z
          .string()
          .nullable()
          .optional()
          .describe("Point in time to restore to (ISO 8601). Must not be used with database_snapshot_id."),
        database_snapshot_id: z.string().nullable().optional().describe("Snapshot ID to restore from."),
      },
      annotations: mutating,
    },
    async ({ database, ...args }) =>
      toToolResult(await client.request("POST", `/databases/clusters/${database}/restore`, { body: compactRecord(args) })),
  );

  // -------------------------------------------------------------------------
  // Object storage buckets
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_buckets",
    {
      title: "List object storage buckets",
      description: "Get a list of all object storage buckets for the authenticated organization.",
      inputSchema: {
        type: z.string().optional().describe("Filter by type."),
        status: z.string().optional().describe("Filter by status."),
        visibility: z.string().optional().describe("Filter by visibility."),
        include,
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/buckets", {
          query: compactQuery({
            "filter[type]": args.type,
            "filter[status]": args.status,
            "filter[visibility]": args.visibility,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_bucket",
    {
      title: "Create object storage bucket",
      description: "Create a new object storage bucket with an initial access key.",
      inputSchema: {
        name: z.string().min(1).describe("Bucket name."),
        visibility: z.enum(["private", "public"]).describe("Bucket visibility."),
        jurisdiction: z.enum(["default", "eu"]).describe("Data jurisdiction."),
        key_name: z.string().min(1).describe("Name for the initial access key."),
        key_permission: z.enum(["read_write", "read_only"]).describe("Permission for the initial access key."),
        cors_settings: passthroughObject.optional().describe("CORS settings, e.g. { allowed_origins: [...] }."),
      },
      annotations: mutating,
    },
    async (args) => toToolResult(await client.request("POST", "/buckets", { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_bucket",
    {
      title: "Get object storage bucket",
      description: "Get a specific object storage bucket.",
      inputSchema: { filesystem: bucketId, include },
      annotations: readOnly,
    },
    async ({ filesystem, include: inc }) =>
      toToolResult(await client.request("GET", `/buckets/${filesystem}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_update_bucket",
    {
      title: "Update object storage bucket",
      description: "Update an object storage bucket.",
      inputSchema: {
        filesystem: bucketId,
        name: z.string().optional().describe("Bucket name."),
        visibility: z.enum(["private", "public"]).optional().describe("Bucket visibility."),
        cors_settings: passthroughObject.optional().describe("CORS settings, e.g. { allowed_origins: [...] }."),
      },
      annotations: mutating,
    },
    async ({ filesystem, ...args }) =>
      toToolResult(await client.request("PATCH", `/buckets/${filesystem}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_bucket",
    {
      title: "Delete object storage bucket",
      description: "Delete an object storage bucket.",
      inputSchema: { filesystem: bucketId, confirm },
      annotations: destructive,
    },
    async ({ filesystem }) => toToolResult(await client.request("DELETE", `/buckets/${filesystem}`)),
  );

  // -------------------------------------------------------------------------
  // Bucket keys
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_bucket_keys",
    {
      title: "List object storage keys",
      description: "Get a list of all keys for a specific object storage bucket.",
      inputSchema: { filesystem: bucketId, include },
      annotations: readOnly,
    },
    async ({ filesystem, include: inc }) =>
      toToolResult(await client.request("GET", `/buckets/${filesystem}/keys`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_create_bucket_key",
    {
      title: "Create object storage key",
      description: "Create a new key for an object storage bucket.",
      inputSchema: {
        filesystem: bucketId,
        name: z.string().min(1).describe("Key name."),
        permission: z.enum(["read_write", "read_only"]).describe("Key permission."),
      },
      annotations: mutating,
    },
    async ({ filesystem, ...args }) =>
      toToolResult(await client.request("POST", `/buckets/${filesystem}/keys`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_bucket_key",
    {
      title: "Get object storage key",
      description: "Get a specific object storage key.",
      inputSchema: { filesystem_key: bucketKeyId, include },
      annotations: readOnly,
    },
    async ({ filesystem_key, include: inc }) =>
      toToolResult(await client.request("GET", `/bucket-keys/${filesystem_key}`, { query: compactQuery({ include: inc }) })),
  );

  server.registerTool(
    "laravel_cloud_update_bucket_key",
    {
      title: "Update object storage key",
      description: "Update an object storage key.",
      inputSchema: { filesystem_key: bucketKeyId, name: z.string().min(1).describe("Key name.") },
      annotations: mutating,
    },
    async ({ filesystem_key, name }) =>
      toToolResult(await client.request("PATCH", `/bucket-keys/${filesystem_key}`, { body: { name } })),
  );

  server.registerTool(
    "laravel_cloud_delete_bucket_key",
    {
      title: "Delete object storage key",
      description: "Delete an object storage key.",
      inputSchema: { filesystem_key: bucketKeyId, confirm },
      annotations: destructive,
    },
    async ({ filesystem_key }) => toToolResult(await client.request("DELETE", `/bucket-keys/${filesystem_key}`)),
  );

  // -------------------------------------------------------------------------
  // WebSocket clusters
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_websocket_clusters",
    {
      title: "List WebSocket clusters",
      description: "Get a list of all WebSocket clusters for the authenticated organization.",
      inputSchema: {
        type: z.string().optional().describe("Filter by type."),
        region: z.string().optional().describe("Filter by region."),
        status: z.string().optional().describe("Filter by status."),
        include,
      },
      annotations: readOnly,
    },
    async (args) =>
      toToolResult(
        await client.request("GET", "/websocket-servers", {
          query: compactQuery({
            "filter[type]": args.type,
            "filter[region]": args.region,
            "filter[status]": args.status,
            include: args.include,
          }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_websocket_cluster",
    {
      title: "Create WebSocket cluster",
      description: "Create a new WebSocket cluster with a default application.",
      inputSchema: {
        name: z.string().min(1).describe("Cluster name."),
        type: z.enum(["reverb"]).describe("WebSocket server type."),
        region: regionEnum,
        max_connections: z.coerce.number().int().positive().describe("Maximum concurrent connections."),
      },
      annotations: mutating,
    },
    async (args) => toToolResult(await client.request("POST", "/websocket-servers", { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_get_websocket_cluster",
    {
      title: "Get WebSocket cluster",
      description: "Get a specific WebSocket cluster.",
      inputSchema: { websocket_server: websocketServerId, include },
      annotations: readOnly,
    },
    async ({ websocket_server, include: inc }) =>
      toToolResult(
        await client.request("GET", `/websocket-servers/${websocket_server}`, { query: compactQuery({ include: inc }) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_update_websocket_cluster",
    {
      title: "Update WebSocket cluster",
      description: "Update a WebSocket cluster.",
      inputSchema: {
        websocket_server: websocketServerId,
        name: z.string().optional().describe("Cluster name."),
        max_connections: z
          .union([z.literal(100), z.literal(200), z.literal(500), z.literal(2000), z.literal(5000), z.literal(10000)])
          .optional()
          .describe("Maximum concurrent connections."),
      },
      annotations: mutating,
    },
    async ({ websocket_server, ...args }) =>
      toToolResult(await client.request("PATCH", `/websocket-servers/${websocket_server}`, { body: compactRecord(args) })),
  );

  server.registerTool(
    "laravel_cloud_delete_websocket_cluster",
    {
      title: "Delete WebSocket cluster",
      description: "Delete a WebSocket cluster and all its applications.",
      inputSchema: { websocket_server: websocketServerId, confirm },
      annotations: destructive,
    },
    async ({ websocket_server }) => toToolResult(await client.request("DELETE", `/websocket-servers/${websocket_server}`)),
  );

  server.registerTool(
    "laravel_cloud_get_websocket_cluster_metrics",
    {
      title: "Get WebSocket cluster metrics",
      description: "Get metrics for a specific WebSocket cluster.",
      inputSchema: { websocket_server: websocketServerId, period },
      annotations: readOnly,
    },
    async ({ websocket_server, period: p }) =>
      toToolResult(
        await client.request("GET", `/websocket-servers/${websocket_server}/metrics`, { query: compactQuery({ period: p }) }),
      ),
  );

  // -------------------------------------------------------------------------
  // WebSocket applications
  // -------------------------------------------------------------------------

  server.registerTool(
    "laravel_cloud_list_websocket_applications",
    {
      title: "List WebSocket applications",
      description: "Get a list of all applications for a specific WebSocket cluster.",
      inputSchema: { websocket_server: websocketServerId, include },
      annotations: readOnly,
    },
    async ({ websocket_server, include: inc }) =>
      toToolResult(
        await client.request("GET", `/websocket-servers/${websocket_server}/applications`, {
          query: compactQuery({ include: inc }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_create_websocket_application",
    {
      title: "Create WebSocket application",
      description: "Create a new application for a WebSocket cluster.",
      inputSchema: {
        websocket_server: websocketServerId,
        name: z.string().min(1).describe("Application name."),
        ping_interval: z.coerce.number().int().optional().describe("Ping interval in seconds."),
        activity_timeout: z.coerce.number().int().optional().describe("Activity timeout in seconds."),
        allowed_origins: z.array(z.string()).nullable().optional().describe("Allowed origins."),
      },
      annotations: mutating,
    },
    async ({ websocket_server, ...args }) =>
      toToolResult(
        await client.request("POST", `/websocket-servers/${websocket_server}/applications`, { body: compactRecord(args) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_get_websocket_application",
    {
      title: "Get WebSocket application",
      description: "Get a specific WebSocket application including credentials.",
      inputSchema: { websocket_application: websocketApplicationId, include },
      annotations: readOnly,
    },
    async ({ websocket_application, include: inc }) =>
      toToolResult(
        await client.request("GET", `/websocket-applications/${websocket_application}`, {
          query: compactQuery({ include: inc }),
        }),
      ),
  );

  server.registerTool(
    "laravel_cloud_update_websocket_application",
    {
      title: "Update WebSocket application",
      description: "Update a WebSocket application.",
      inputSchema: {
        websocket_application: websocketApplicationId,
        name: z.string().optional().describe("Application name."),
        ping_interval: z.coerce.number().int().optional().describe("Ping interval in seconds."),
        activity_timeout: z.coerce.number().int().optional().describe("Activity timeout in seconds."),
        allowed_origins: z.array(z.string()).optional().describe("Allowed origins."),
      },
      annotations: mutating,
    },
    async ({ websocket_application, ...args }) =>
      toToolResult(
        await client.request("PATCH", `/websocket-applications/${websocket_application}`, { body: compactRecord(args) }),
      ),
  );

  server.registerTool(
    "laravel_cloud_delete_websocket_application",
    {
      title: "Delete WebSocket application",
      description: "Delete a WebSocket application.",
      inputSchema: { websocket_application: websocketApplicationId, confirm },
      annotations: destructive,
    },
    async ({ websocket_application }) =>
      toToolResult(await client.request("DELETE", `/websocket-applications/${websocket_application}`)),
  );

  server.registerTool(
    "laravel_cloud_get_websocket_application_metrics",
    {
      title: "Get WebSocket application metrics",
      description: "Get metrics for a specific WebSocket application.",
      inputSchema: { websocket_application: websocketApplicationId, period },
      annotations: readOnly,
    },
    async ({ websocket_application, period: p }) =>
      toToolResult(
        await client.request("GET", `/websocket-applications/${websocket_application}/metrics`, {
          query: compactQuery({ period: p }),
        }),
      ),
  );
}
