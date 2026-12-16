import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import findPageTool from "./get/find-page.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "pages",
    displayName: "Pages",
    description: "Find Umbraco pages by name or URL, for the tools that need a page's key",
  },
  tools: () => [findPageTool],
};

export default collection;
