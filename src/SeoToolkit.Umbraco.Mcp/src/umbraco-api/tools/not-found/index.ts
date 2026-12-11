import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import getNotFoundPageTool from "./get/get-not-found-page.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "not-found",
    displayName: "404 page",
    description: "Which content item SeoToolkit shows for URLs that don't exist",
  },
  tools: () => [getNotFoundPageTool],
};

export default collection;
