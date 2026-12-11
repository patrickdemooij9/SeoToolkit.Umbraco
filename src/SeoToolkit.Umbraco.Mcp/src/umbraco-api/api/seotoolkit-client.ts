/**
 * The Orval-generated SeoToolkit client, as the SDK's api helpers see it.
 *
 * `configureApiClient(() => getSeoToolkit())` in index.ts makes this the client
 * that `getApiClient`, `executeGetApiCall` and `executeVoidApiCall` hand to tools.
 */
import type { getSeoToolkit } from "./generated/seoToolkitApi.js";

export type SeoToolkitClient = ReturnType<typeof getSeoToolkit>;
