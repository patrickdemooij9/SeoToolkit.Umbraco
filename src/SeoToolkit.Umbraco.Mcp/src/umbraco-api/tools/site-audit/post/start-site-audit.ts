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

const inputSchema = {
  name: z.string().min(1).max(200).describe("A name for the audit, shown in the backoffice."),
  startContentId: z
    .uuid()
    .describe("Key of the published page the crawl starts from, usually the site's home page."),
  checkIds: z
    .array(z.number().int())
    .optional()
    .describe("Ids of the checks to run, from list-site-audit-checks. Leave out to run all of them."),
  maxPagesToCrawl: z
    .number()
    .int()
    .min(1)
    .max(10_000)
    .optional()
    .describe("Stop after this many pages. Defaults to 100; the crawl waits between requests, so large audits take long."),
};

const outputSchema = z.object({
  id: z.number().int().describe("The new audit's id, for get-site-audit."),
});

const startSiteAuditTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "start-site-audit",
  description:
    "Creates and starts a SeoToolkit site audit that crawls the live site from a page and runs SEO checks on every page " +
    "it finds. It runs in the background and sends real HTTP requests to the site: poll get-site-audit with the returned " +
    "id until status is Finished.",
  inputSchema,
  outputSchema,
  slices: ["create"],
  annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: true },
  handler: async ({ name, startContentId, checkIds, maxPagesToCrawl }) => {
    const client = getApiClient<SeoToolkitClient>();

    let checks = checkIds;
    if (!checks || checks.length === 0) {
      const config = (await client.getUmbracoSeoToolkitSiteAuditSiteAuditConfiguration(
        CAPTURE_RAW_HTTP_RESPONSE,
      )) as unknown as HttpResponse<SiteAuditCreateConfigViewModel>;
      if (config.status < 200 || config.status >= 300) {
        throw new UmbracoApiError(toProblemDetails(config));
      }
      checks = (config.data.checks ?? []).map((check) => check.id);
    }

    const response = (await client.postUmbracoSeoToolkitSiteAuditSiteAudit(
      {
        name,
        selectedNodeId: startContentId,
        checks,
        startAudit: true,
        maxPagesToCrawl: maxPagesToCrawl ?? 100,
        // The server replaces this with its configured minimum unless the site
        // allows overriding it; 0 asks for no extra delay.
        delayBetweenRequests: 0,
      },
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<number>;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult({ id: response.data });
  },
};

export default withStandardDecorators(startSiteAuditTool);
