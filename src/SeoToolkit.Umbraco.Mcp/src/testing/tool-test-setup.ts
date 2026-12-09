/**
 * Shared setup for the tool tests in src/umbraco-api/tools/{collection}/__tests__.
 *
 * MSW is started for every test file by src/mocks/jest-setup.ts and answers
 * with the in-memory SeoToolkit API in src/mocks. Importing this file points
 * the tools at the generated SeoToolkit client, as src/index.ts does.
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { configureApiClient } from "@umbraco-cms/mcp-server-sdk";
import {
  createMockRequestHandlerExtra,
  setupTestEnvironment,
  validateErrorResult,
  validateToolResponse,
} from "@umbraco-cms/mcp-server-sdk/testing";
import { getSeoToolkit } from "../umbraco-api/api/generated/seoToolkitApi.js";

configureApiClient(() => getSeoToolkit());

type Extra = ReturnType<typeof createMockRequestHandlerExtra>;
type ToolResult = CallToolResult | Promise<CallToolResult>;

/** A handler's arguments with the optional inputs optional, as a client may leave them out. */
type ToolArgs<T> = { [K in keyof T as undefined extends T[K] ? K : never]?: T[K] } & {
  [K in keyof T as undefined extends T[K] ? never : K]: T[K];
};

/** Calls a tool's handler the way the MCP server would, after input validation. */
export async function callTool(tool: { handler: (extra: Extra) => ToolResult }): Promise<CallToolResult>;
export async function callTool<TArgs>(
  tool: { handler: (args: TArgs, extra: Extra) => ToolResult },
  args: ToolArgs<TArgs>,
): Promise<CallToolResult>;
export async function callTool(
  tool: { handler: (...params: never[]) => ToolResult },
  args?: unknown,
): Promise<CallToolResult> {
  const extra = createMockRequestHandlerExtra();
  // A tool without an inputSchema gets only the request context.
  const handler = tool.handler as (...params: unknown[]) => ToolResult;
  return args === undefined ? handler(extra) : handler(args, extra);
}

/** The ProblemDetails of a failed call, after asserting it failed. */
export function expectError(result: CallToolResult) {
  return validateErrorResult(result);
}

export { setupTestEnvironment, validateToolResponse };
export * from "../mocks/store.js";
