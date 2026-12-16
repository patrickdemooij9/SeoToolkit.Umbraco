/**
 * MCP Server Chain Configuration
 *
 * External MCP servers this server connects to and proxies. Tools from a
 * chained server appear to the client with its name as prefix, such as
 * cms:get-document.
 *
 * Each server configured here will:
 * 1. Be available for internal delegation (tools calling mcpClientManager.callTool())
 * 2. Have its tools proxied to the parent client (if proxyTools is true)
 * 3. Receive this server's readonly mode and slice filters (see setFilterConfig in index.ts)
 */

import type { McpServerConfig } from "@umbraco-cms/mcp-server-sdk";

/**
 * Umbraco's CMS MCP server. Not chained yet: the SeoToolkit API user only has
 * the SeoToolkit section. To let agents look pages up by name, add this to
 * mcpServers and grant the API user the Content section.
 */
export const cmsServer: McpServerConfig = {
  name: "cms",
  command: "npx",
  args: ["-y", "@umbraco-cms/mcp-dev@18"],
  env: {
    UMBRACO_BASE_URL: process.env.UMBRACO_BASE_URL || "",
    UMBRACO_CLIENT_ID: process.env.UMBRACO_CLIENT_ID || "",
    UMBRACO_CLIENT_SECRET: process.env.UMBRACO_CLIENT_SECRET || "",
  },
  proxyTools: true,
};

export const mcpServers: McpServerConfig[] = [];
