/**
 * Tool Collections Export
 *
 * Lightweight entry point for in-process chaining.
 * Import this from another MCP server to chain tools without spawning a process.
 *
 * @example
 * ```typescript
 * import { collections, allModes, allModeNames, allSliceNames } from "seotoolkit-umbraco-mcp/collections";
 *
 * manager.registerServer({
 *   transport: "in-process",
 *   name: "seotoolkit",
 *   collections,
 *   modeRegistry: allModes,
 *   allModeNames,
 *   allSliceNames,
 * });
 * ```
 */

import redirectsCollection from "./umbraco-api/tools/redirects/index.js";
import robotsTxtCollection from "./umbraco-api/tools/robots-txt/index.js";
import metaFieldsCollection from "./umbraco-api/tools/meta-fields/index.js";
import siteAuditCollection from "./umbraco-api/tools/site-audit/index.js";
import notFoundCollection from "./umbraco-api/tools/not-found/index.js";
import pagesCollection from "./umbraco-api/tools/pages/index.js";
import umbracoServerCollection from "./umbraco-api/tools/umbraco-server/index.js";

export const collections = [
  redirectsCollection,
  robotsTxtCollection,
  metaFieldsCollection,
  siteAuditCollection,
  notFoundCollection,
  pagesCollection,
  umbracoServerCollection,
];

export { allModes, allModeNames } from "./config/mode-registry.js";
export { allSliceNames } from "./config/slice-registry.js";
