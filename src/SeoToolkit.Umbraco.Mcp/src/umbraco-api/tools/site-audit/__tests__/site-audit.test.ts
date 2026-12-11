import {
  callTool,
  expectError,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  FINISHED_AUDIT_ID,
  HOME_ID,
} from "../../../../testing/tool-test-setup.js";
import listSiteAuditsTool from "../get/list-site-audits.js";
import listSiteAuditChecksTool from "../get/list-site-audit-checks.js";
import getSiteAuditTool from "../get/get-site-audit.js";
import startSiteAuditTool from "../post/start-site-audit.js";

describe("site-audit", () => {
  setupTestEnvironment();

  describe("list-site-audits", () => {
    it("wraps the audits in an object", async () => {
      const result = await callTool(listSiteAuditsTool);

      expect(validateToolResponse(listSiteAuditsTool, result)).toEqual({
        audits: [{ id: FINISHED_AUDIT_ID, name: "Full audit", createdDate: "2026-11-03T09:00:00Z", status: "Finished" }],
      });
    });
  });

  describe("list-site-audit-checks", () => {
    it("lists the checks and the crawl delay", async () => {
      const result = await callTool(listSiteAuditChecksTool);

      const content = validateToolResponse(listSiteAuditChecksTool, result);
      expect(content.delayBetweenRequestsSeconds).toBe(5);
      expect(content.checks).toEqual([
        { id: 1, name: "Broken links", description: "Finds links that return an error" },
        { id: 2, name: "Missing title", description: "Finds pages without a title" },
        { id: 3, name: "Image alt text", description: "Finds images without alt text" },
      ]);
    });
  });

  describe("get-site-audit", () => {
    it("summarises counts per check and lists only pages with issues, errors first", async () => {
      const result = await callTool(getSiteAuditTool, { id: FINISHED_AUDIT_ID });

      expect(validateToolResponse(getSiteAuditTool, result)).toEqual({
        id: FINISHED_AUDIT_ID,
        name: "Full audit",
        status: "Finished",
        progressPercent: 100,
        pagesCrawled: 4,
        pagesFound: 4,
        checks: [
          { id: 1, name: "Broken links", errors: 2, warnings: 0 },
          { id: 2, name: "Missing title", errors: 1, warnings: 0 },
          { id: 3, name: "Image alt text", errors: 0, warnings: 1 },
        ],
        pagesWithIssues: 3,
        pages: [
          {
            url: "/contact",
            statusCode: 200,
            issues: [
              { check: "Broken links", severity: "error", message: "Link to /gone returns 404" },
              { check: "Missing title", severity: "error", message: "No title" },
            ],
          },
          {
            url: "/blog",
            statusCode: 200,
            issues: [{ check: "Broken links", severity: "error", message: "Link to /old returns 404" }],
          },
          {
            url: "/about",
            statusCode: 200,
            issues: [{ check: "Image alt text", severity: "warning", message: "2 images without alt text" }],
          },
        ],
      });
    });

    it.each([
      [0, []],
      [1, ["/contact"]],
    ])("lists at most maxPages=%p pages but still counts them all", async (maxPages, urls) => {
      const result = await callTool(getSiteAuditTool, { id: FINISHED_AUDIT_ID, maxPages });

      const content = validateToolResponse(getSiteAuditTool, result);
      expect(content.pages.map((it) => it.url)).toEqual(urls);
      expect(content.pagesWithIssues).toBe(3);
    });

    it("returns an error for an unknown audit", async () => {
      const result = await callTool(getSiteAuditTool, { id: 999 });

      expect(expectError(result).status).toBe(404);
    });
  });

  describe("start-site-audit", () => {
    it("runs every check by default, with no extra delay and at most 100 pages", async () => {
      const result = await callTool(startSiteAuditTool, { name: "Weekly", startContentId: HOME_ID });

      const { id } = validateToolResponse(startSiteAuditTool, result);
      expect(requestsTo("seoToolkitSiteAudit/siteAudit", "POST")[0].body).toEqual({
        name: "Weekly",
        selectedNodeId: HOME_ID,
        checks: [1, 2, 3],
        startAudit: true,
        maxPagesToCrawl: 100,
        delayBetweenRequests: 0,
      });
      expect(store.audits.get(id)?.status).toBe("Running");
    });

    it("runs only the given checks without reading the configuration", async () => {
      const result = await callTool(startSiteAuditTool, {
        name: "Links only",
        startContentId: HOME_ID,
        checkIds: [1],
        maxPagesToCrawl: 10,
      });

      expect(result.isError).toBeFalsy();
      expect(requestsTo("seoToolkitSiteAudit/siteAuditConfiguration")).toHaveLength(0);
      expect(requestsTo("seoToolkitSiteAudit/siteAudit", "POST")[0].body).toMatchObject({
        checks: [1],
        maxPagesToCrawl: 10,
      });
    });

    it("returns an id that list-site-audits and get-site-audit know", async () => {
      const started = await callTool(startSiteAuditTool, { name: "Weekly", startContentId: HOME_ID });
      const { id } = validateToolResponse(startSiteAuditTool, started);

      const list = validateToolResponse(listSiteAuditsTool, await callTool(listSiteAuditsTool));
      const audit = validateToolResponse(getSiteAuditTool, await callTool(getSiteAuditTool, { id }));

      expect(list.audits.map((it) => it.id)).toContain(id);
      expect(audit).toMatchObject({ id, name: "Weekly", status: "Running", pagesCrawled: 0, pages: [] });
    });

    it("passes on an API error", async () => {
      const result = await callTool(startSiteAuditTool, {
        name: "Nowhere",
        startContentId: "00000000-0000-4000-8000-000000000000",
      });

      expect(expectError(result).status).toBe(400);
    });
  });
});
