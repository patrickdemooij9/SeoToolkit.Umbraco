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
import type { SiteAuditCreateConfigViewModel } from "../../../api/generated/seoToolkitApi.js";

const outputSchema = z.object({
  checks: z.array(z.object({ id: z.number().int(), name: z.string().nullable(), description: z.string().nullable() })),
  delayBetweenRequestsSeconds: z
    .number()
    .int()
    .describe("Seconds the crawler waits between page requests (the site's minimum)."),
});

const listSiteAuditChecksTool: ToolDefinition<undefined, typeof outputSchema> = {
  name: "list-site-audit-checks",
  description:
    "Lists the checks a site audit can run (such as broken links, missing titles or missing image alt text), " +
    "with the ids start-site-audit takes as checkIds.",
  outputSchema,
  slices: ["list"],
  annotations: { readOnlyHint: true },
  handler: async () => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitSiteAuditSiteAuditConfiguration(
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<SiteAuditCreateConfigViewModel>;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({
      checks: (response.data.checks ?? []).map((check) => ({
        id: check.id,
        name: check.name ?? null,
        description: check.description ?? null,
      })),
      delayBetweenRequestsSeconds: response.data.minimumDelayBetweenRequest,
    });
  },
};

export default withStandardDecorators(listSiteAuditChecksTool);
