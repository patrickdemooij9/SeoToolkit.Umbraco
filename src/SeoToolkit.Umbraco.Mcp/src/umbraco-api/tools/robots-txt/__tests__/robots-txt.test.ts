import {
  callTool,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  DOMAIN_KEY,
} from "../../../../testing/tool-test-setup.js";
import getRobotsTxtTool from "../get/get-robots-txt.js";
import updateRobotsTxtTool from "../post/update-robots-txt.js";

describe("robots-txt", () => {
  setupTestEnvironment();

  describe("get-robots-txt", () => {
    it("returns the site-wide robots.txt", async () => {
      const result = await callTool(getRobotsTxtTool, {});

      expect(validateToolResponse(getRobotsTxtTool, result)).toEqual({
        content: "User-agent: *\nDisallow: /umbraco/",
      });
      expect(requestsTo("seoToolkit/robotsTxt")[0].query).toEqual({});
    });

    it("returns a domain's own robots.txt", async () => {
      const result = await callTool(getRobotsTxtTool, { domainId: DOMAIN_KEY });

      expect(validateToolResponse(getRobotsTxtTool, result).content).toBe("User-agent: *\nDisallow: /");
      expect(requestsTo("seoToolkit/robotsTxt")[0].query).toEqual({ domainId: DOMAIN_KEY });
    });

    it("returns empty content when nothing has been saved", async () => {
      store.robotsTxt.clear();

      const result = await callTool(getRobotsTxtTool, {});

      expect(validateToolResponse(getRobotsTxtTool, result)).toEqual({ content: "" });
    });
  });

  describe("update-robots-txt", () => {
    const valid = "User-agent: *\n# keep the backoffice out\nDisallow: /umbraco/\nSitemap: https://www.example.com/sitemap.xml";
    const invalid = "User-agent: *\nDisalow /private";

    it("saves valid content", async () => {
      const result = await callTool(updateRobotsTxtTool, { content: valid });

      expect(validateToolResponse(updateRobotsTxtTool, result)).toEqual({ saved: true, errors: [] });
      expect(requestsTo("seoToolkit/robotsTxt", "POST")[0].body).toEqual({
        content: valid,
        domainId: null,
        skipValidation: false,
      });
      expect(store.robotsTxt.get("")).toBe(valid);
    });

    it("reports validation errors by line and saves nothing", async () => {
      const result = await callTool(updateRobotsTxtTool, { content: invalid });

      expect(validateToolResponse(updateRobotsTxtTool, result)).toEqual({
        saved: false,
        errors: [{ lineNumber: 2, error: "Unknown directive: Disalow /private" }],
      });
      expect(store.robotsTxt.get("")).toBe("User-agent: *\nDisallow: /umbraco/");
    });

    it("saves invalid content with skipValidation", async () => {
      const result = await callTool(updateRobotsTxtTool, { content: invalid, skipValidation: true });

      expect(validateToolResponse(updateRobotsTxtTool, result).saved).toBe(true);
      expect(store.robotsTxt.get("")).toBe(invalid);
    });

    it("saves for one domain only", async () => {
      const result = await callTool(updateRobotsTxtTool, { content: valid, domainId: DOMAIN_KEY });

      expect(validateToolResponse(updateRobotsTxtTool, result).saved).toBe(true);
      expect(store.robotsTxt.get(DOMAIN_KEY)).toBe(valid);
      expect(store.robotsTxt.get("")).toBe("User-agent: *\nDisallow: /umbraco/");
    });
  });
});
