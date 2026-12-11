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
import { getUmbracoSeoToolkitSiteAuditSiteAuditsResponse } from "../../../api/generated/seoToolkitApi.zod.js";

// MCP requires a tool's outputSchema to be an object, so the array is wrapped.
const outputSchema = z.object({ audits: getUmbracoSeoToolkitSiteAuditSiteAuditsResponse });

const listSiteAuditsTool: ToolDefinition<undefined, typeof outputSchema> = {
  name: "list-site-audits",
  description:
    "Lists SeoToolkit site audits with their id, name, creation date and status " +
    "(Created, Scheduled, Running, Finished, Stopped). Use get-site-audit for an audit's findings.",
  outputSchema,
  slices: ["list"],
  annotations: { readOnlyHint: true },
  handler: async () => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitSiteAuditSiteAudits(
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<z.infer<typeof getUmbracoSeoToolkitSiteAuditSiteAuditsResponse>>;
    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({ audits: response.data ?? [] });
  },
};

export default withStandardDecorators(listSiteAuditsTool);
