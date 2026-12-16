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
import type { RobotsTxtSaveResponseModel } from "../../../api/generated/seoToolkitApi.js";

const inputSchema = {
  content: z.string().max(100_000).describe("[raw] The complete new robots.txt. It replaces the current content entirely."),
  domainId: z
    .uuid()
    .optional()
    .describe("Key of a SeoToolkit domain to save this robots.txt for. Leave out for the site-wide robots.txt."),
  skipValidation: z
    .boolean()
    .optional()
    .describe("Save even when validation finds errors. Only set this after showing the user the errors. Defaults to false."),
};

const outputSchema = z.object({
  saved: z.boolean().describe("False when validation errors stopped the save."),
  errors: z
    .array(z.object({ lineNumber: z.number().int(), error: z.string() }))
    .describe("Validation errors by line. Empty when saved."),
});

const updateRobotsTxtTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "update-robots-txt",
  description:
    "Replaces the robots.txt SeoToolkit serves, site-wide or for one domain. Call get-robots-txt first and send the full " +
    "edited file, since this overwrites it. Mistakes here can stop search engines crawling the site. " +
    "The content is validated first: if there are errors nothing is saved and they are returned with saved=false.",
  inputSchema,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: true, idempotentHint: true },
  handler: async ({ content, domainId, skipValidation }) => {
    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.postUmbracoSeoToolkitRobotsTxt(
      { content, domainId: domainId ?? null, skipValidation: skipValidation ?? false },
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<RobotsTxtSaveResponseModel>;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }

    // The endpoint answers 200 either way; validation errors mean it did not save.
    const errors = (response.data?.errors ?? []).map((it) => ({
      lineNumber: it.lineNumber,
      error: it.error ?? "Invalid line",
    }));
    return createToolResult({ saved: errors.length === 0, errors });
  },
};

export default withStandardDecorators(updateRobotsTxtTool);
