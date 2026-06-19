#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { LaravelCloudClient, VERSION, registerLaravelCloudTools } from "./tools.js";

function requireApiToken(): string {
  const token = process.env.LARAVEL_CLOUD_API_TOKEN;

  if (!token) {
    throw new Error("LARAVEL_CLOUD_API_TOKEN is required to start the Laravel Cloud MCP server.");
  }

  return token;
}

async function main(): Promise<void> {
  const client = new LaravelCloudClient({
    apiToken: requireApiToken(),
    baseUrl: process.env.LARAVEL_CLOUD_API_BASE_URL,
    userAgent: process.env.LARAVEL_CLOUD_USER_AGENT,
  });

  const server = new McpServer({
    name: "laravel-cloud-mcp-server",
    version: VERSION,
  });

  registerLaravelCloudTools(server, client);

  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
