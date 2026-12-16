import {
  callTool,
  expectError,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  ABOUT_ID,
  DRAFT_ID,
  HOME_ID,
  TEAM_ID,
} from "../../../../testing/tool-test-setup.js";
import findPageTool from "../get/find-page.js";

const find = async (args: { query: string; culture?: string; take?: number }) =>
  validateToolResponse(findPageTool, await callTool(findPageTool, args));

describe("find-page", () => {
  setupTestEnvironment();

  describe("by name", () => {
    it("returns each page's key, URLs, document type, state and place in the tree", async () => {
      const result = await find({ query: "our team" });

      expect(result).toEqual({
        matchedBy: "name",
        note: null,
        pages: [
          {
            id: TEAM_ID,
            name: "Our team",
            documentType: "Content Page",
            state: "Published",
            urls: ["/about-us/our-team/"],
            path: ["Home", "About us"],
          },
        ],
      });
    });

    it("includes unpublished pages but leaves out trashed ones", async () => {
      const result = await find({ query: "about us" });

      expect(result.pages.map((it) => [it.name, it.state])).toEqual([
        ["About us", "Published"],
        ["About us (new)", "Draft"],
      ]);
      expect(result.pages.find((it) => it.id === DRAFT_ID)?.urls).toEqual([]);
    });

    it("looks up URLs, ancestors and document types once for all pages", async () => {
      await find({ query: "about" });

      expect(requestsTo("document/urls")).toHaveLength(1);
      expect(requestsTo("item/document/ancestors")).toHaveLength(1);
      expect(requestsTo("item/document-type")).toHaveLength(1);
    });

    it("passes take on to the search", async () => {
      await find({ query: "about", take: 3 });

      expect(requestsTo("item/document/search")[0].query).toMatchObject({ query: "about", take: "3" });
    });

    it("says so when nothing matches, without further calls", async () => {
      const result = await find({ query: "careers" });

      expect(result).toEqual({ matchedBy: "name", note: 'No page is named like "careers".', pages: [] });
      expect(requestsTo("document/urls")).toHaveLength(0);
    });
  });

  describe("by URL", () => {
    it.each(["/about-us", "/about-us/", "/About-Us", "https://www.example.com/about-us/?utm=x"])(
      "finds the page with the URL %s",
      async (query) => {
        const result = await find({ query });

        expect(result.matchedBy).toBe("url");
        expect(result.pages.map((it) => it.id)).toEqual([ABOUT_ID]);
      },
    );

    it("searches by the name the last segment suggests", async () => {
      await find({ query: "/about-us/our-team" });

      expect(requestsTo("item/document/search")[0].query).toMatchObject({ query: "our team", take: "25" });
    });

    it("finds the home page from /", async () => {
      const result = await find({ query: "https://www.example.com/" });

      expect(result.matchedBy).toBe("url");
      expect(result.pages.map((it) => [it.id, it.documentType])).toEqual([[HOME_ID, "Home Page"]]);
      expect(requestsTo("tree/document/root")).toHaveLength(1);
    });

    it("points at the Read permission when the tree shows no home page", async () => {
      // Umbraco's tree leaves out the pages the user can't read, without an error.
      store.documents = store.documents.filter((it) => it.parentId !== null);

      const result = await find({ query: "/" });

      expect(result).toEqual({ matchedBy: "url", note: expect.stringContaining("Read permission"), pages: [] });
    });

    it("returns pages with a similar name when no page has the URL", async () => {
      const result = await find({ query: "/news/about-us" });

      expect(result.matchedBy).toBe("name");
      expect(result.note).toContain("No page has the URL /news/about-us");
      expect(result.pages.map((it) => it.id)).toContain(ABOUT_ID);
    });
  });

  it("explains that the API user needs the Content section", async () => {
    store.contentAccess = false;

    const result = await callTool(findPageTool, { query: "about" });

    const problem = expectError(result);
    expect(problem.status).toBe(403);
    expect(problem.detail).toContain("Content section");
  });
});
