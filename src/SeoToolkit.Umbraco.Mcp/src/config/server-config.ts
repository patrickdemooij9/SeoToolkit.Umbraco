/**
 * Server Configuration
 *
 * Extends the base Umbraco MCP config with this server's own fields.
 * Each field gets a CLI flag and an environment variable.
 */

import {
  getServerConfig,
  resetServerConfig,
  type ConfigFieldDefinition,
  type UmbracoServerConfig,
  type GetServerConfigResult,
} from "@umbraco-cms/mcp-server-sdk";

// ============================================================================
// Custom Config Interface
// ============================================================================

/**
 * Custom configuration specific to this MCP server.
 * Define your own fields here - they will be parsed from CLI args or env vars.
 */
export interface SeoToolkitCustomConfig {
  /** Disable MCP server chaining (useful for testing or isolated deployments) */
  disableMcpChaining?: boolean;
  /**
   * Overrides the Umbraco major version this server targets (e.g. "17") for the
   * startup version-compatibility check: connecting to a different major warns
   * and blocks the first tool call until the user retries.
   *
   * Leave unset (the normal case) to use `UMBRACO_TARGET_MAJOR` from
   * `config/umbraco-target.generated.ts`, which `npm run generate` derives from
   * the OpenAPI spec's `info.version` — i.e. the Umbraco version the tools were
   * actually generated against. Set this only to deliberately point the server
   * at a different Umbraco major.
   */
  expectedUmbracoMajor?: string;
}

// ============================================================================
// Custom Field Definitions
// ============================================================================

/**
 * Define additional config fields for this server.
 * Each field automatically gets a CLI argument, an environment variable and
 * parsing based on its type.
 */
const customFields: ConfigFieldDefinition[] = [
  {
    name: "disableMcpChaining",
    envVar: "DISABLE_MCP_CHAINING",
    cliFlag: "disable-mcp-chaining",
    type: "boolean",
  },
  {
    name: "expectedUmbracoMajor",
    envVar: "UMBRACO_EXPECTED_MAJOR",
    cliFlag: "umbraco-expected-major",
    type: "string",
  },
];

// ============================================================================
// Config Loading
// ============================================================================

export interface ServerConfig {
  /** Base Umbraco MCP configuration */
  umbraco: UmbracoServerConfig;
  /** Custom configuration for this server */
  custom: SeoToolkitCustomConfig;
  /** CLI introspection flags */
  cliFlags: GetServerConfigResult["cliFlags"];
}

let cachedConfig: ServerConfig | null = null;

/**
 * Load server configuration from CLI arguments and environment variables.
 *
 * @param isStdioMode - Whether the server is running in stdio mode (suppresses logging)
 * @returns Combined base and custom configuration
 *
 * @example
 * ```typescript
 * const { umbraco, custom } = loadServerConfig(true);
 *
 * // Access base Umbraco config
 * console.log(umbraco.auth.baseUrl);
 * console.log(umbraco.readonly);
 *
 * // Access custom config
 * if (custom.disableMcpChaining) { ... }
 * ```
 */
export async function loadServerConfig(isStdioMode: boolean): Promise<ServerConfig> {
  if (cachedConfig) {
    return cachedConfig;
  }

  const { config, custom, cliFlags } = await getServerConfig(isStdioMode, {
    additionalFields: customFields,
  });

  cachedConfig = {
    umbraco: config,
    custom: custom as SeoToolkitCustomConfig,
    cliFlags,
  };

  return cachedConfig;
}

/**
 * Clear cached config (useful for testing)
 */
export function clearConfigCache(): void {
  cachedConfig = null;
  // Also let the SDK reload .env and re-apply dry-run/output mode on the next load.
  resetServerConfig();
}

/**
 * Get the custom field definitions (useful for testing/documentation)
 */
export function getCustomFieldDefinitions(): ConfigFieldDefinition[] {
  return [...customFields];
}
