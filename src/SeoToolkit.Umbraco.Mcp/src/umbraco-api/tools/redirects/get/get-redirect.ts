import { z } from "zod";
import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../../api/seotoolkit-client.js";
import { getUmbracoSeoToolkitRedirectsRedirectResponse } from "../../../api/generated/seoToolkitApi.zod.js";

const inputSchema = {
  id: z.uuid().describe("The redirect's key, as returned by list-redirects or create-redirect."),
};

const outputSchema = getUmbracoSeoToolkitRedirectsRedirectResponse;

const getRedirectTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "get-redirect",
  description:
    "Gets one SeoToolkit redirect by its key, including its domain, whether it is a regex, " +
    "and the target content item when it points at a page instead of a URL.",
  inputSchema,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async ({ id }) =>
    executeGetApiCall<ReturnType<SeoToolkitClient["getUmbracoSeoToolkitRedirectsRedirect"]>, SeoToolkitClient>(
      (client) => client.getUmbracoSeoToolkitRedirectsRedirect({ id }, CAPTURE_RAW_HTTP_RESPONSE),
    ),
};

export default withStandardDecorators(getRedirectTool);
