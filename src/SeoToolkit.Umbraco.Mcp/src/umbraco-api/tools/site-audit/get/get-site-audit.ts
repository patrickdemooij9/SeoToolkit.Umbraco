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
import type { SiteAuditDetailViewModel } from "../../../api/generated/seoToolkitApi.js";

const inputSchema = {
  id: z.number().int().describe("The site audit's id, from list-site-audits or start-site-audit."),
  maxPages: z
    .number()
    .int()
    .min(0)
    .max(200)
    .optional()
    .describe("How many pages with issues to list, errors first. Defaults to 25; 0 returns the summary only."),
};

const outputSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable(),
  status: z.string().nullable().describe("Created, Scheduled, Running, Finished or Stopped."),
  progressPercent: z.number(),
  pagesCrawled: z.number().int(),
  pagesFound: z.number().int(),
  checks: z.array(
    z.object({
      id: z.number().int(),
      name: z.string().nullable(),
      errors: z.number().int().describe("Pages where this check failed."),
      warnings: z.number().int(),
    }),
  ),
  pagesWithIssues: z.number().int().describe("Total pages with at least one error or warning."),
  pages: z.array(
    z.object({
      url: z.string().nullable(),
      statusCode: z.number().int(),
      issues: z.array(z.object({ check: z.string().nullable(), severity: z.enum(["error", "warning"]), message: z.string().nullable() })),
    }),
  ),
});

const getSiteAuditTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "get-site-audit",
  description:
    "Gets a site audit's progress and findings: error and warning counts per check, and the pages with issues " +
    "(errors first, limited by maxPages). Pages without issues are left out. " +
    "While status is Running, call again later for more results.",
  inputSchema,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async ({ id, maxPages }) => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.getUmbracoSeoToolkitSiteAuditSiteAudit(
      { id },
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<SiteAuditDetailViewModel>;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }

    // The raw detail lists every crawled page with a result per check, which is
    // far too much to hand an agent: summarise per check, keep pages with issues.
    const audit = response.data;
    const checkNames = new Map((audit.checks ?? []).map((check) => [check.id, check.name ?? null]));
    const counts = new Map((audit.checks ?? []).map((check) => [check.id, { errors: 0, warnings: 0 }]));

    const pages = (audit.pagesCrawled ?? [])
      .map((page) => {
        const issues = (page.results ?? [])
          .filter((result) => result.isError || result.isWarning)
          .map((result) => {
            const count = counts.get(result.checkId) ?? { errors: 0, warnings: 0 };
            if (result.isError) count.errors++;
            else count.warnings++;
            counts.set(result.checkId, count);
            return {
              check: checkNames.get(result.checkId) ?? null,
              severity: result.isError ? ("error" as const) : ("warning" as const),
              message: result.message ?? null,
            };
          });
        return { url: page.url ?? null, statusCode: page.statusCode, issues };
      })
      .filter((page) => page.issues.length > 0)
      .sort(
        (a, b) =>
          b.issues.filter((i) => i.severity === "error").length - a.issues.filter((i) => i.severity === "error").length,
      );

    return createToolResult({
      id: audit.id,
      name: audit.name ?? null,
      status: audit.status ?? null,
      progressPercent: Math.round(audit.progress),
      pagesCrawled: audit.pagesCrawled?.length ?? 0,
      pagesFound: audit.totalPagesFound,
      checks: [...counts].map(([checkId, count]) => ({ id: checkId, name: checkNames.get(checkId) ?? null, ...count })),
      pagesWithIssues: pages.length,
      pages: pages.slice(0, maxPages ?? 25),
    });
  },
};

export default withStandardDecorators(getSiteAuditTool);
