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
    .describe("Key of a SeoToolkit domain whose own 404 page to read. Leave out for the site-wide setting."),
};

const outputSchema = z.object({
  contentId: z.string().nullable().describe("Key of the content item shown for 404s, or null when none is set."),
});

const getNotFoundPageTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "get-not-found-page",
  description:
    "Gets which Umbraco content item SeoToolkit renders when a URL is not found (the 404 page), site-wide or for one domain.",
  inputSchema,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async ({ domainId }) => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitNotFoundNotFound(
      domainId ? { domainId } : undefined,
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<string | null>;

    if (response.status === 204) {
      // ASP.NET answers a null Guid? with 204 No Content.
      return createToolResult({ contentId: null });
    }
    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({ contentId: response.data || null });
  },
};

export default withStandardDecorators(getNotFoundPageTool);
