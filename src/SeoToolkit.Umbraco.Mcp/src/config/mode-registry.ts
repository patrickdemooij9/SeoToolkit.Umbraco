/**
 * Tool Mode Registry
 *
 * Defines tool modes that group tools by domain/functionality.
 * Modes map to collections, allowing users to enable groups of related tools.
 *
 * This is the SINGLE SOURCE OF TRUTH for mode definitions in this project.
 */

import type { ToolModeDefinition } from "@umbraco-cms/mcp-server-sdk";

/**
 * Tool mode definitions for this project.
 *
 * Each mode groups related tool collections together.
 * Users can enable modes in their config to include all tools in those collections.
 *
 * @example
 * ```typescript
 * // In server config
 * {
 *   toolModes: ['content', 'media']  // Enables all tools in content and media collections
 * }
 * ```
 */
export const toolModes: ToolModeDefinition[] = [
  {
    name: 'seo',
    displayName: 'All SeoToolkit tools',
    description: 'Redirects, robots.txt, meta fields, site audits and the 404 page (combine with UMBRACO_READONLY for read-only)',
    collections: ['redirects', 'robots-txt', 'meta-fields', 'site-audit', 'not-found', 'pages']
  },
  {
    name: 'redirects',
    displayName: 'Redirects',
    description: 'Manage URL redirects',
    collections: ['redirects']
  },
  {
    name: 'content-seo',
    displayName: 'Page SEO',
    description: 'Meta fields per page and site audits, with find-page to look pages up',
    collections: ['meta-fields', 'site-audit', 'pages']
  },
  {
    name: 'site-settings',
    displayName: 'Site SEO settings',
    description: 'robots.txt and the 404 page',
    collections: ['robots-txt', 'not-found']
  },
  {
    name: 'umbraco-server',
    displayName: 'Umbraco Server',
    description: 'Server information and status from the Umbraco Management API',
    collections: ['umbraco-server']
  },
  // Add your modes here as you build out your MCP server
  // {
  //   name: 'content',
  //   displayName: 'Content Management',
  //   description: 'Document creation, editing, and versioning',
  //   collections: ['document', 'document-version', 'document-blueprint']
  // },
  // {
  //   name: 'media',
  //   displayName: 'Media Management',
  //   description: 'Media library and file operations',
  //   collections: ['media', 'imaging', 'temporary-file']
  // },
];

/**
 * All mode definitions (alias for toolModes).
 */
export const allModes: ToolModeDefinition[] = [...toolModes];

/**
 * All valid mode names for configuration validation.
 */
export const allModeNames: readonly string[] = toolModes.map(m => m.name);

/**
 * Valid mode name type.
 */
export type ToolModeName = typeof allModeNames[number];
