import { initializeUmbracoFetch } from "@umbraco-cms/mcp-server-sdk";

// Unit tests never reach a real Umbraco site: MSW (src/mocks) answers every
// request, including the token request, so .env is not loaded and these
// credentials don't need to be real. Without this, UmbracoManagementClient
// throws "not initialized" before MSW can intercept.
initializeUmbracoFetch({
  baseUrl: "http://localhost:9999",
  clientId: "test-client",
  clientSecret: "test-secret",
});
