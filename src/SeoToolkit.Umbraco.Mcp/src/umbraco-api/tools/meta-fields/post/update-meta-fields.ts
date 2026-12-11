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
import type { MetaFieldsSettingsViewModel } from "../../../api/generated/seoToolkitApi.js";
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
  values: z
    .record(z.string(), z.string().max(2000).nullable())
    .describe(
      "Field alias -> new value for this page, e.g. { \"title\": \"...\", \"metaDescription\": \"...\" }. " +
        "Null removes the page's own value so the fallback applies again. Fields you leave out keep their current value.",
    ),
};

const outputSchema = metaFieldsOutputSchema;

const updateMetaFieldsTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "update-meta-fields",
  description:
    "Sets SEO meta field values on one page, such as title and meta description. Only the fields you pass change. " +
    "Get the field aliases from get-meta-fields first. Values are saved straight away, separately from publishing the page. " +
    "Returns the page's meta fields after saving.",
  inputSchema,
  outputSchema,
  slices: ["update"],
  annotations: { destructiveHint: false, idempotentHint: true },
  handler: async ({ contentId, culture, values }) => {
    const current = await fetchMetaFields(contentId, culture);
    if (!current.seoEnabled) {
      throw new ToolValidationError({
        title: "SEO is turned off for this page",
        detail: "Meta fields are disabled for this page's document type in SeoToolkit's settings.",
      });
    }

    const knownAliases = new Set((current.fields ?? []).map((field) => field.alias).filter(Boolean));
    const unknown = Object.keys(values).filter((alias) => !knownAliases.has(alias));
    if (unknown.length > 0) {
      throw new ToolValidationError({
        title: "Unknown field alias",
        detail: `Not a meta field on this page: ${unknown.join(", ")}. Valid aliases: ${[...knownAliases].join(", ")}.`,
      });
    }

    // The save endpoint clears every field missing from userValues, so start
    // from the page's current values and only change what was asked for.
    const userValues: Record<string, unknown> = {};
    for (const field of current.fields ?? []) {
      if (field.alias && field.userValue !== undefined && field.userValue !== null) {
        userValues[field.alias] = field.userValue;
      }
    }
    for (const [alias, value] of Object.entries(values)) {
      if (value === null || value === "") {
        delete userValues[alias];
      } else {
        userValues[alias] = value;
      }
    }

    const client = getApiClient<SeoToolkitClient>();
    const response = (await client.postUmbracoSeoToolkitMetaFieldsMetaFields(
      { nodeId: contentId, culture: culture ?? "invariant", userValues },
      CAPTURE_RAW_HTTP_RESPONSE,
    )) as unknown as HttpResponse<MetaFieldsSettingsViewModel>;

    if (response.status < 200 || response.status >= 300) {
      throw new UmbracoApiError(toProblemDetails(response));
    }
    return createToolResult(toMetaFieldsOutput(response.data));
  },
};

export default withStandardDecorators(updateMetaFieldsTool);
