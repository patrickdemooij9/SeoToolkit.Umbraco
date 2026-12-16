import {
  callTool,
  expectError,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  HOME_ID,
  REDIRECT_BLOG_KEY,
  REDIRECT_OLD_KEY,
} from "../../../../testing/tool-test-setup.js";
import listRedirectsTool from "../get/list-redirects.js";
import getRedirectTool from "../get/get-redirect.js";
import listRedirectDomainsTool from "../get/list-redirect-domains.js";
import createRedirectTool from "../post/create-redirect.js";
import deleteRedirectsTool from "../delete/delete-redirects.js";

describe("redirects", () => {
  setupTestEnvironment();

  describe("list-redirects", () => {
    it("lists redirects newest first with the default paging", async () => {
      const result = await callTool(listRedirectsTool, {});

      const content = validateToolResponse(listRedirectsTool, result);
      expect(content.total).toBe(2);
      expect(content.items.map((it) => it.key)).toEqual([REDIRECT_BLOG_KEY, REDIRECT_OLD_KEY]);
      expect(requestsTo("seoToolkitRedirects/redirects")[0].query).toEqual({
        pageNumber: "1",
        pageSize: "25",
        search: "",
      });
    });

    it("filters by search and pages", async () => {
      const result = await callTool(listRedirectsTool, { search: "old", page: 1, pageSize: 10 });

      const content = validateToolResponse(listRedirectsTool, result);
      expect(content.total).toBe(1);
      expect(content.items[0]).toMatchObject({ oldUrl: "/old-page", newUrl: "/new-page", statusCode: 301 });
    });

    it("returns an empty page past the end", async () => {
      const result = await callTool(listRedirectsTool, { page: 2, pageSize: 25 });

      const content = validateToolResponse(listRedirectsTool, result);
      expect(content.total).toBe(2);
      expect(content.items).toEqual([]);
    });
  });

  describe("get-redirect", () => {
    it("returns the redirect by key", async () => {
      const result = await callTool(getRedirectTool, { id: REDIRECT_BLOG_KEY });

      const content = validateToolResponse(getRedirectTool, result);
      expect(content).toMatchObject({ key: REDIRECT_BLOG_KEY, isRegex: true, isEnabled: false, redirectCode: 302 });
    });

    it("returns an error for an unknown key", async () => {
      const result = await callTool(getRedirectTool, { id: "00000000-0000-4000-8000-000000000000" });

      expect(expectError(result).status).toBe(404);
    });
  });

  describe("list-redirect-domains", () => {
    it("wraps the domains in an object", async () => {
      const result = await callTool(listRedirectDomainsTool);

      expect(validateToolResponse(listRedirectDomainsTool, result)).toEqual({
        domains: [{ id: 1, name: "www.example.com" }],
      });
    });
  });

  describe("create-redirect", () => {
    it("creates a permanent, enabled redirect to a URL by default", async () => {
      const result = await callTool(createRedirectTool, { oldUrl: "/summer-sale", newUrl: "/sale" });

      const { id } = validateToolResponse(createRedirectTool, result);
      expect(requestsTo("seoToolkitRedirects/redirect", "POST")[0].body).toEqual({
        id: 0,
        key: id,
        oldUrl: "/summer-sale",
        newUrl: "/sale",
        newNodeId: null,
        newCultureId: null,
        redirectCode: 301,
        isRegex: false,
        isEnabled: true,
        domain: null,
        customDomain: null,
      });
      expect(store.redirects.get(id)).toMatchObject({ oldUrl: "/summer-sale", newUrl: "/sale" });
    });

    it("returns a key that get-redirect finds", async () => {
      const created = await callTool(createRedirectTool, {
        oldUrl: "/promo",
        newContentId: HOME_ID,
        newCulture: "en-US",
        statusCode: 302,
        isEnabled: false,
        domainId: 1,
      });
      const { id } = validateToolResponse(createRedirectTool, created);

      const result = await callTool(getRedirectTool, { id });

      expect(validateToolResponse(getRedirectTool, result)).toMatchObject({
        key: id,
        newUrl: null,
        newNodeId: HOME_ID,
        newCultureIso: "en-US",
        redirectCode: 302,
        isEnabled: false,
        domain: 1,
      });
    });

    it.each([
      ["neither newUrl nor newContentId", { oldUrl: "/a" }],
      ["both newUrl and newContentId", { oldUrl: "/a", newUrl: "/b", newContentId: HOME_ID }],
      ["newCulture without newContentId", { oldUrl: "/a", newUrl: "/b", newCulture: "en-US" }],
    ])("rejects %s without calling the API", async (_case, args) => {
      const result = await callTool(createRedirectTool, args);

      expect(result.isError).toBe(true);
      expect(requestsTo("seoToolkitRedirects/redirect", "POST")).toHaveLength(0);
    });

    it("passes on an API error", async () => {
      const result = await callTool(createRedirectTool, { oldUrl: "", newUrl: "/b" });

      expect(expectError(result).status).toBe(400);
    });
  });

  describe("delete-redirects", () => {
    it("deletes the given redirects and ignores unknown keys", async () => {
      const unknownKey = "00000000-0000-4000-8000-000000000000";

      const result = await callTool(deleteRedirectsTool, { ids: [REDIRECT_OLD_KEY, unknownKey] });

      expect(result.isError).toBeFalsy();
      expect(requestsTo("seoToolkitRedirects/redirect", "DELETE")[0].body).toEqual({
        ids: [REDIRECT_OLD_KEY, unknownKey],
      });
      expect([...store.redirects.keys()]).toEqual([REDIRECT_BLOG_KEY]);
    });
  });
});
