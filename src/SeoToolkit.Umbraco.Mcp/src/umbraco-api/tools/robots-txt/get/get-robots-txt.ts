import { z } from "zod";
import {
  withStandardDecorators,
  createToolResult,
  getApiClient,
  toProblemDetails,
  UmbracoApiError,
  CAPTURE_RAW_HTTP_RESPONSE,
  type HttpResponse,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../../api/seotoolkit-client.js";

const inputSchema = {
  domainId: z
    .uuid()
    .optional()
    .describe("Key of a SeoToolkit domain whose own robots.txt to read. Leave out for the site-wide robots.txt."),
};

// MCP requires a tool's outputSchema to be an object, so the text is wrapped.
const outputSchema = z.object({
  content: z.string().describe("The full robots.txt. Empty when nothing has been saved yet."),
});

const getRobotsTxtTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "get-robots-txt",
  description:
    "Gets the robots.txt content SeoToolkit serves, site-wide or for one domain.",
  inputSchema,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async ({ domainId }) => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitRobotsTxt(
      domainId ? { domainId } : undefined,
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<string>;
    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({ content: response.data ?? "" });
  },
};

export default withStandardDecorators(getRobotsTxtTool);
