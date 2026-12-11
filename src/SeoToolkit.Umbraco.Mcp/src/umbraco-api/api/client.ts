/**
 * API Client Configuration
 *
 * The HTTP client the Orval-generated SeoToolkit client calls (the `mutator`
 * in orval.config.ts). It delegates to the SDK's UmbracoManagementClient,
 * which adds the API user's bearer token. In unit tests MSW answers the
 * requests (see src/mocks/).
 */

import { UmbracoManagementClient, type HttpResponse } from "@umbraco-cms/mcp-server-sdk";

interface RequestConfig {
  method?: string;
  url?: string;
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * Custom fetch-based instance for API calls, used by Orval-generated code.
 * Pass CAPTURE_RAW_HTTP_RESPONSE as options to get the full HttpResponse.
 */
export const customInstance = async <T>(
  config: RequestConfig,
  options?: RequestConfig,
): Promise<HttpResponse<T> | T> => {
  const mergedConfig = { ...config, ...options };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return UmbracoManagementClient<T>(mergedConfig as any, mergedConfig as any);
};

export default customInstance;
