import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import getRobotsTxtTool from "./get/get-robots-txt.js";
import updateRobotsTxtTool from "./post/update-robots-txt.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "robots-txt",
    displayName: "Robots.txt",
    description: "Read and replace the robots.txt SeoToolkit serves",
  },
  tools: () => [getRobotsTxtTool, updateRobotsTxtTool],
};

export default collection;
