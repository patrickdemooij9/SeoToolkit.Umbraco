import {
  callTool,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  DOMAIN_KEY,
  NOT_FOUND_PAGE_ID,
} from "../../../../testing/tool-test-setup.js";
import getNotFoundPageTool from "../get/get-not-found-page.js";

describe("not-found", () => {
  setupTestEnvironment();

  describe("get-not-found-page", () => {
    it("returns the site-wide 404 page", async () => {
      const result = await callTool(getNotFoundPageTool, {});

      expect(validateToolResponse(getNotFoundPageTool, result)).toEqual({ contentId: NOT_FOUND_PAGE_ID });
    });

    it("returns null when no 404 page is set (204 No Content)", async () => {
      const result = await callTool(getNotFoundPageTool, { domainId: DOMAIN_KEY });

      expect(validateToolResponse(getNotFoundPageTool, result)).toEqual({ contentId: null });
      expect(requestsTo("seoToolkitNotFound/notFound")[0].query).toEqual({ domainId: DOMAIN_KEY });
    });

    it("returns a domain's own 404 page", async () => {
      store.notFoundPages.set(DOMAIN_KEY, NOT_FOUND_PAGE_ID);

      const result = await callTool(getNotFoundPageTool, { domainId: DOMAIN_KEY });

      expect(validateToolResponse(getNotFoundPageTool, result)).toEqual({ contentId: NOT_FOUND_PAGE_ID });
    });
  });
});
