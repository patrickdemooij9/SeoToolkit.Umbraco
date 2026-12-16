import {
  callTool,
  expectError,
  requestsTo,
  setupTestEnvironment,
  store,
  validateToolResponse,
  HOME_ID,
  NO_SEO_PAGE_ID,
} from "../../../../testing/tool-test-setup.js";
import getMetaFieldsTool from "../get/get-meta-fields.js";
import updateMetaFieldsTool from "../post/update-meta-fields.js";

const pageValues = () => Object.fromEntries(store.metaFields.get(HOME_ID)!.fields.map((it) => [it.alias, it.userValue]));

describe("meta-fields", () => {
  setupTestEnvironment();

  describe("get-meta-fields", () => {
    it("returns each field's rendered, page and default value, without the editor config", async () => {
      const result = await callTool(getMetaFieldsTool, { contentId: HOME_ID });

      const field = (alias: string, title: string, values: object) => ({
        alias,
        title,
        description: null,
        group: "meta",
        allowFallback: true,
        ...values,
      });
      expect(validateToolResponse(getMetaFieldsTool, result)).toEqual({
        seoEnabled: true,
        fields: [
          field("title", "Title", { value: "Welcome to Example", pageValue: "Welcome to Example", defaultValue: "Home" }),
          field("metaDescription", "Meta description", {
            value: "Coffee, roasted daily.",
            pageValue: "Coffee, roasted daily.",
            defaultValue: "Fallback description",
          }),
          field("canonicalUrl", "Canonical URL", { value: null, pageValue: null, defaultValue: null }),
          field("keywords", "Keywords", {
            value: "coffee, roasting",
            pageValue: ["coffee", "roasting"],
            defaultValue: null,
          }),
        ],
      });
    });

    // SeoToolkit's own `value` leaves the page's value out, so a page with its own
    // title and no document-type default came back with value: null.
    it("renders the page's own value when there is no default", async () => {
      store.metaFields.get(HOME_ID)!.fields[0].fallback = null;

      const result = await callTool(getMetaFieldsTool, { contentId: HOME_ID });

      expect(validateToolResponse(getMetaFieldsTool, result).fields[0]).toMatchObject({
        alias: "title",
        value: "Welcome to Example",
        pageValue: "Welcome to Example",
        defaultValue: null,
      });
    });

    it("renders the default for an empty page value", async () => {
      const page = store.metaFields.get(HOME_ID)!;
      page.fields[0].userValue = "";
      page.fields[3].userValue = [];

      const result = await callTool(getMetaFieldsTool, { contentId: HOME_ID });

      const fields = validateToolResponse(getMetaFieldsTool, result).fields;
      expect(fields[0]).toMatchObject({ value: "Home", defaultValue: "Home" });
      expect(fields[3]).toMatchObject({ value: null, pageValue: [] });
    });

    it("asks for the invariant culture unless one is given", async () => {
      await callTool(getMetaFieldsTool, { contentId: HOME_ID });
      await callTool(getMetaFieldsTool, { contentId: HOME_ID, culture: "nl-NL" });

      expect(requestsTo("seoToolkitMetaFields/metaFields").map((it) => it.query.culture)).toEqual([
        "invariant",
        "nl-NL",
      ]);
    });

    it("reports a page with SEO turned off", async () => {
      const result = await callTool(getMetaFieldsTool, { contentId: NO_SEO_PAGE_ID });

      expect(validateToolResponse(getMetaFieldsTool, result)).toEqual({ seoEnabled: false, fields: [] });
    });

    it("returns an error for an unknown page", async () => {
      const result = await callTool(getMetaFieldsTool, { contentId: "00000000-0000-4000-8000-000000000000" });

      expect(expectError(result).status).toBe(404);
    });
  });

  describe("update-meta-fields", () => {
    it("changes only the given field and keeps the page's other values", async () => {
      const result = await callTool(updateMetaFieldsTool, {
        contentId: HOME_ID,
        values: { canonicalUrl: "https://www.example.com/" },
      });

      expect(requestsTo("seoToolkitMetaFields/metaFields", "POST")[0].body).toEqual({
        nodeId: HOME_ID,
        culture: "invariant",
        userValues: {
          title: "Welcome to Example",
          metaDescription: "Coffee, roasted daily.",
          keywords: ["coffee", "roasting"],
          canonicalUrl: "https://www.example.com/",
        },
      });
      expect(pageValues()).toEqual({
        title: "Welcome to Example",
        metaDescription: "Coffee, roasted daily.",
        canonicalUrl: "https://www.example.com/",
        keywords: ["coffee", "roasting"],
      });
      const content = validateToolResponse(updateMetaFieldsTool, result);
      expect(content.fields.find((it) => it.alias === "canonicalUrl")?.value).toBe("https://www.example.com/");
    });

    it.each([null, ""])("removes the page's value when given %p, so the fallback applies", async (value) => {
      const result = await callTool(updateMetaFieldsTool, { contentId: HOME_ID, values: { title: value } });

      expect(pageValues()).toEqual({
        title: null,
        metaDescription: "Coffee, roasted daily.",
        canonicalUrl: null,
        keywords: ["coffee", "roasting"],
      });
      const title = validateToolResponse(updateMetaFieldsTool, result).fields.find((it) => it.alias === "title");
      expect(title).toMatchObject({ value: "Home", pageValue: null, defaultValue: "Home" });
    });

    it("saves for the given culture", async () => {
      await callTool(updateMetaFieldsTool, { contentId: HOME_ID, culture: "nl-NL", values: { title: "Welkom" } });

      expect(requestsTo("seoToolkitMetaFields/metaFields").map((it) => `${it.method} ${it.query.culture ?? ""}`)).toEqual([
        "GET nl-NL",
        "POST ",
      ]);
      expect(requestsTo("seoToolkitMetaFields/metaFields", "POST")[0].body).toMatchObject({ culture: "nl-NL" });
    });

    it("rejects an unknown alias without saving", async () => {
      const result = await callTool(updateMetaFieldsTool, { contentId: HOME_ID, values: { ogTitel: "x" } });

      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toContain("ogTitel");
      expect(requestsTo("seoToolkitMetaFields/metaFields", "POST")).toHaveLength(0);
    });

    it("rejects a page with SEO turned off without saving", async () => {
      const result = await callTool(updateMetaFieldsTool, { contentId: NO_SEO_PAGE_ID, values: { title: "x" } });

      expect(result.isError).toBe(true);
      expect(requestsTo("seoToolkitMetaFields/metaFields", "POST")).toHaveLength(0);
    });
  });
});
