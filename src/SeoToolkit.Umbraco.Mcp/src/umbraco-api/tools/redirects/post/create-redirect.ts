import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  withStandardDecorators,
  createToolResult,
  getApiClient,
  toProblemDetails,
  UmbracoApiError,
  ToolValidationError,
  CAPTURE_RAW_HTTP_RESPONSE,
  type HttpResponse,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../../api/seotoolkit-client.js";

const inputSchema = {
  oldUrl: z
    .string()
    .min(1)
    .max(2000)
    .describe("The URL to redirect from, as a relative path such as /old-page. With isRegex, a .NET regular expression."),
  newUrl: z
    .string()
    .max(2000)
    .optional()
    .describe("The URL to redirect to: a relative path or an absolute URL. Give this or newContentId, not both."),
  newContentId: z
    .uuid()
    .optional()
    .describe("Key of the Umbraco content or media item to redirect to, so the redirect follows it when its URL changes. Give this or newUrl, not both."),
  newCulture: z
    .string()
    .max(20)
    .optional()
    .describe("ISO code of the culture to use for newContentId's URL, such as en-US. Only with newContentId."),
  statusCode: z
    .union([z.literal(301), z.literal(302)])
    .optional()
    .describe("301 (permanent, the default) or 302 (temporary). SeoToolkit supports no other codes."),
  isRegex: z.boolean().optional().describe("Treat oldUrl as a regular expression. Defaults to false."),
  isEnabled: z.boolean().optional().describe("Whether the redirect is active right away. Defaults to true."),
  domainId: z
    .number()
    .int()
    .optional()
    .describe("Limit the redirect to one Umbraco domain, by the id list-redirect-domains returns. Leave out for all domains."),
};

const outputSchema = z.object({
  id: z.string().describe("Key of the new redirect, for get-redirect and delete-redirects."),
});

const createRedirectTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "create-redirect",
  description:
    "Creates a SeoToolkit redirect from an old URL to a new URL or to an Umbraco content item. " +
    "Check list-redirects with `search` first: a second redirect for the same old URL is not rejected. " +
    "Only 301 and 302 are supported.",
  inputSchema,
  outputSchema,
  slices: ["create"],
  annotations: { destructiveHint: false, idempotentHint: false },
  handler: async ({ oldUrl, newUrl, newContentId, newCulture, statusCode, isRegex, isEnabled, domainId }) => {
    if (!newUrl === !newContentId) {
      throw new ToolValidationError({
        title: "Missing or conflicting target",
        detail: "Give exactly one of newUrl or newContentId.",
      });
    }
    if (newCulture && !newContentId) {
      throw new ToolValidationError({
        title: "newCulture without newContentId",
        detail: "newCulture only applies when the redirect targets a content item.",
      });
    }

    // The endpoint returns no body, but saves by key (insert or update), so the
    // key is generated here to give the caller something to refer to.
    const key = randomUUID();
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.postUmbracoSeoToolkitRedirectsRedirect(
      {
        id: 0,
        key,
        oldUrl,
        newUrl: newUrl ?? null,
        newNodeId: newContentId ?? null,
        newCultureId: newCulture ?? null,
        redirectCode: statusCode ?? 301,
        isRegex: isRegex ?? false,
        isEnabled: isEnabled ?? true,
        domain: domainId ?? null,
        customDomain: null,
      },
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }

    return createToolResult({ id: key });
  },
};

export default withStandardDecorators(createRedirectTool);
