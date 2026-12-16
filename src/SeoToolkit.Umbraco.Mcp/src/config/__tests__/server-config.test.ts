/**
 * Server Config Tests
 *
 * The SDK's own tests cover parsing; these check that this server registers
 * its custom fields and combines and caches the result.
 */

import { jest, describe, it, expect, beforeEach } from "@jest/globals";

// Mock the SDK's getServerConfig before importing our module
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockGetServerConfig = jest.fn<(...args: any[]) => any>();
jest.unstable_mockModule("@umbraco-cms/mcp-server-sdk", () => ({
  getServerConfig: mockGetServerConfig,
  resetServerConfig: jest.fn(),
}));

const { loadServerConfig, clearConfigCache, getCustomFieldDefinitions } = await import("../server-config.js");

const umbracoConfig = {
  auth: { clientId: "test-client", clientSecret: "test-secret", baseUrl: "http://localhost:5000" },
  readonly: false,
};

describe("Server Config", () => {
  beforeEach(() => {
    clearConfigCache();
    mockGetServerConfig.mockReset();
  });

  it("registers the custom fields with their env vars and CLI flags", () => {
    expect(getCustomFieldDefinitions()).toEqual([
      { name: "disableMcpChaining", envVar: "DISABLE_MCP_CHAINING", cliFlag: "disable-mcp-chaining", type: "boolean" },
      {
        name: "expectedUmbracoMajor",
        envVar: "UMBRACO_EXPECTED_MAJOR",
        cliFlag: "umbraco-expected-major",
        type: "string",
      },
    ]);
  });

  it("passes the custom fields to the SDK and combines its result", async () => {
    mockGetServerConfig.mockResolvedValue({
      config: umbracoConfig,
      custom: { disableMcpChaining: true, expectedUmbracoMajor: "18" },
      cliFlags: {},
    });

    const { umbraco, custom } = await loadServerConfig(true);

    expect(mockGetServerConfig).toHaveBeenCalledWith(true, { additionalFields: getCustomFieldDefinitions() });
    expect(umbraco).toBe(umbracoConfig);
    expect(custom).toEqual({ disableMcpChaining: true, expectedUmbracoMajor: "18" });
  });

  it("caches the config until the cache is cleared", async () => {
    mockGetServerConfig.mockResolvedValue({ config: umbracoConfig, custom: {}, cliFlags: {} });

    const first = await loadServerConfig(true);
    const second = await loadServerConfig(true);
    clearConfigCache();
    await loadServerConfig(true);

    expect(second).toBe(first);
    expect(mockGetServerConfig).toHaveBeenCalledTimes(2);
  });
});
