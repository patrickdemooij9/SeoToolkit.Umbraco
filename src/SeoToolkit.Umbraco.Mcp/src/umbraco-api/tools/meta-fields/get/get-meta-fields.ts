import {
  withStandardDecorators,
  createToolResult,
  type ToolDefinition,
} from "@umbraco-cms/mcp-server-sdk";
import {
  contentIdSchema,
  cultureSchema,
  fetchMetaFields,
  metaFieldsOutputSchema,
  toMetaFieldsOutput,
} from "../shared.js";

const inputSchema = {
  contentId: contentIdSchema,
  culture: cultureSchema,
};

const outputSchema = metaFieldsOutputSchema;

const getMetaFieldsTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "get-meta-fields",
  description:
    "Gets a page's SEO meta fields (title, meta description, Open Graph, canonical, robots and any custom fields): " +
    "for each, the value the page renders, the value set on the page itself and the default it falls back to. " +
    "Use this before update-meta-fields, and to review a page's SEO.",
  inputSchema,
  outputSchema,
  slices: ["read"],
  annotations: { readOnlyHint: true },
  handler: async ({ contentId, culture }) =>
    createToolResult(toMetaFieldsOutput(await fetchMetaFields(contentId, culture))),
};

export default withStandardDecorators(getMetaFieldsTool);
