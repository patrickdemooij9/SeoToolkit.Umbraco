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
import { getUmbracoSeoToolkitRedirectsDomainsResponse } from "../../../api/generated/seoToolkitApi.zod.js";

// MCP requires a tool's outputSchema to be an object, so the array is wrapped.
const outputSchema = z.object({ domains: getUmbracoSeoToolkitRedirectsDomainsResponse });

const listRedirectDomainsTool: ToolDefinition<undefined, typeof outputSchema> = {
  name: "list-redirect-domains",
  description:
    "Lists the Umbraco domains (hostnames) a redirect can be limited to, with the numeric id create-redirect takes as domainId. " +
    "An empty list means the site has no domains set up, so redirects apply site-wide.",
  outputSchema,
  slices: ["list"],
  annotations: { readOnlyHint: true },
  handler: async () => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitRedirectsDomains(
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<z.infer<typeof getUmbracoSeoToolkitRedirectsDomainsResponse>>;
    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({ domains: response.data ?? [] });
  },
};

export default withStandardDecorators(listRedirectDomainsTool);
