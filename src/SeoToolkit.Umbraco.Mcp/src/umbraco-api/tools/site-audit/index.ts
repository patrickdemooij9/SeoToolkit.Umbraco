import type { ToolCollectionExport } from "@umbraco-cms/mcp-server-sdk";
import listSiteAuditsTool from "./get/list-site-audits.js";
import listSiteAuditChecksTool from "./get/list-site-audit-checks.js";
import getSiteAuditTool from "./get/get-site-audit.js";
import startSiteAuditTool from "./post/start-site-audit.js";

const collection: ToolCollectionExport = {
  metadata: {
    name: "site-audit",
    displayName: "Site audit",
    description: "Crawl the site for SEO problems and read the findings",
  },
  tools: () => [listSiteAuditsTool, listSiteAuditChecksTool, getSiteAuditTool, startSiteAuditTool],
};

export default collection;
