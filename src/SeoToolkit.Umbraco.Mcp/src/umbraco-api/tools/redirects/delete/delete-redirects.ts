import { z } from "zod";
import {
  withStandardDecorators,
  executeVoidApiCall,
  CAPTURE_RAW_HTTP_RESPONSE,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../../api/seotoolkit-client.js";

const inputSchema = {
  ids: z
    .array(z.uuid())
    .min(1)
    .max(100)
    .describe("Keys of the redirects to delete, as returned by list-redirects. At most 100 per call."),
};

const deleteRedirectsTool: ToolDefinition<typeof inputSchema> = {
  name: "delete-redirects",
  description:
    "Permanently deletes SeoToolkit redirects by key. This cannot be undone, and visitors to the old URLs get the site's " +
    "normal response again (often a 404). Keys that don't exist are ignored without an error. " +
    "To pause a redirect instead, there is no tool yet: ask the user to disable it in the backoffice.",
  inputSchema,
  slices: ["delete"],
  annotations: { destructiveHint: true, idempotentHint: false },
  handler: async ({ ids }) =>
    executeVoidApiCall<SeoToolkitClient>((client) =>
      client.deleteUmbracoSeoToolkitRedirectsRedirect({ ids }, CAPTURE_RAW_HTTP_RESPONSE),
    ),
};

export default withStandardDecorators(deleteRedirectsTool);
