import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import listRedirectsTool from "./get/list-redirects.js";
import getRedirectTool from "./get/get-redirect.js";
import listRedirectDomainsTool from "./get/list-redirect-domains.js";
import createRedirectTool from "./post/create-redirect.js";
import deleteRedirectsTool from "./delete/delete-redirects.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "redirects",
    displayName: "Redirects",
    description: "SeoToolkit redirects: list, inspect, create and delete URL redirects",
  },
  tools: () => [listRedirectsTool, getRedirectTool, listRedirectDomainsTool, createRedirectTool, deleteRedirectsTool],
};

export default collection;
