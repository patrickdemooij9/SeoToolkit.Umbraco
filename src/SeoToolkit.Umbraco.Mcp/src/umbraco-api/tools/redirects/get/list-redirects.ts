import { z } from "zod";
import {
  withStandardDecorators,
  executeGetApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../../api/seotoolkit-client.js";
import { getUmbracoSeoToolkitRedirectsRedirectsResponse } from "../../../api/generated/seoToolkitApi.zod.js";

const inputSchema = {
  search: z
    .string()
    .max(500)
    .optional()
    .describe("Only return redirects whose old or new URL contains this text. Leave empty to list all."),
  page: z.number().int().min(1).optional().describe("1-based page number. Defaults to 1."),
  pageSize: z.number().int().min(1).max(100).optional().describe("Redirects per page, at most 100. Defaults to 25."),
};

const outputSchema = getUmbracoSeoToolkitRedirectsRedirectsResponse;

const listRedirectsTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "list-redirects",
  description:
    "Lists SeoToolkit redirects (old URL -> new URL, status code, enabled, last hit), newest first, with paging. " +
    "Use `search` to find redirects for a specific URL before creating one, to avoid duplicates. " +
    "`total` is the number of matching redirects across all pages.",
  inputSchema,
  outputSchema,
  slices: ["list", "search"],
  annotations: { readOnlyHint: true },
  handler: async ({ search, page, pageSize }) =>
    executeGetApiCall<ReturnType<SeoToolkitClient["getUmbracoSeoToolkitRedirectsRedirects"]>, SeoToolkitClient>(
      (client) =>
        client.getUmbracoSeoToolkitRedirectsRedirects(
          { pageNumber: page ?? 1, pageSize: pageSize ?? 25, search: search ?? "" },
          CAPTURE_RAW_HTTP_RESPONSE,
        ),
    ),
};

export default withStandardDecorators(listRedirectsTool);
