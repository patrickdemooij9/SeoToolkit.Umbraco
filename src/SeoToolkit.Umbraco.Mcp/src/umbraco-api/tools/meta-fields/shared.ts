import { z } from "zod";
import {
  getApiClient,
  toProblemDetails,
  UmbracoApiError,
  CAPTURE_RAW_HTTP_RESPONSE,
  type HttpResponse,
} from "@umbraco-cms/mcp-server-sdk";
import type { SeoToolkitClient } from "../../api/seotoolkit-client.js";
import type { MetaFieldsSettingsViewModel } from "../../api/generated/seoToolkitApi.js";

/**
 * The meta fields endpoints answer with everything the backoffice editor needs
 * (property editor views and config, previewers, groups). An agent needs far
 * less, so tools trim the response to this shape.
 */
export const metaFieldsOutputSchema = z.object({
  seoEnabled: z.boolean().describe("False when SEO is turned off for this page's document type; then there are no fields."),
  fields: z.array(
    z.object({
      alias: z.string().describe("Field alias, used as the key in update-meta-fields."),
      title: z.string().nullable(),
      description: z.string().nullable(),
      group: z.string().nullable(),
      value: z
        .string()
        .nullable()
        .describe("The value the page renders: pageValue when the page has one, else defaultValue. Null when neither is set."),
      pageValue: z
        .unknown()
        .describe("The value set on this page itself, which wins over defaultValue. Null when the page has none."),
      defaultValue: z
        .string()
        .nullable()
        .describe("What the field renders without a page value: from the document type's SEO settings or the field's default."),
      allowFallback: z.boolean().describe("Whether the field can take its value from the document type's SEO settings."),
    }),
  ),
});

export type MetaFieldsOutput = z.infer<typeof metaFieldsOutputSchema>;

export const contentIdSchema = z.uuid().describe("Key (GUID) of the Umbraco content item (page).");
export const cultureSchema = z
  .string()
  .max(20)
  .optional()
  .describe("ISO code of the culture, such as en-US, for multilingual sites. Leave out for the default language.");

export async function fetchMetaFields(contentId: string, culture?: string): Promise<MetaFieldsSettingsViewModel> {
  const client = getApiClient<SeoToolkitClient>();
  const response = (await client.getUmbracoSeoToolkitMetaFieldsMetaFields(
    { nodeGuid: contentId, culture: culture ?? "invariant" },
    CAPTURE_RAW_HTTP_RESPONSE,
  )) as unknown as HttpResponse<MetaFieldsSettingsViewModel>;

  if (response.status < 200 || response.status >= 300) {
    throw new UmbracoApiError(toProblemDetails(response));
  }
  return response.data;
}

/** A page value as text, or null when it is empty or not text (such as the schema field's object). */
function pageValueAsText(pageValue: unknown): string | null {
  if (typeof pageValue === "string") return pageValue || null;
  if (Array.isArray(pageValue) && pageValue.length > 0 && pageValue.every((it) => typeof it === "string")) {
    return pageValue.join(", ");
  }
  return null;
}

export function toMetaFieldsOutput(model: MetaFieldsSettingsViewModel): MetaFieldsOutput {
  return {
    seoEnabled: model.seoEnabled,
    fields: (model.fields ?? [])
      .filter((field) => !!field.alias)
      .map((field) => ({
        alias: field.alias!,
        title: field.title ?? null,
        description: field.description ?? null,
        group: field.groupAlias ?? null,
        // SeoToolkit's `value` leaves the page's own value out (includeUserValues: false),
        // so on its own it is only the default.
        value: pageValueAsText(field.userValue) ?? field.value ?? null,
        pageValue: field.userValue ?? null,
        defaultValue: field.value ?? null,
        allowFallback: field.allowFallback,
      })),
  };
}
