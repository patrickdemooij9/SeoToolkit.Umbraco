import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import getMetaFieldsTool from "./get/get-meta-fields.js";
import updateMetaFieldsTool from "./post/update-meta-fields.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "meta-fields",
    displayName: "Meta fields",
    description: "Per-page SEO meta fields: title, description, Open Graph and more",
  },
  tools: () => [getMetaFieldsTool, updateMetaFieldsTool],
};

export default collection;
