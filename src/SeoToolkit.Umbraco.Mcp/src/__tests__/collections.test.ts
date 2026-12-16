/**
 * Checks every tool in every collection against rules MCP clients and the
 * SDK's filtering rely on, so a new tool can't break them unnoticed.
 */

import { z } from "zod";
import { collections, allModes } from "../collections.js";

const tools = collections.flatMap((collection) =>
  collection.tools(undefined as never).map((tool) => ({ collection: collection.metadata.name, tool })),
);
const writeSlices = new Set(["create", "update", "delete"]);

describe("tool collections", () => {
  it("have unique tool names", () => {
    const names = tools.map(({ tool }) => tool.name);

    expect(names).toEqual([...new Set(names)]);
  });

  it.each(tools.map(({ tool }) => [tool.name, tool]))(
    "%s has an object outputSchema, if any (MCP clients reject anything else)",
    (_name, tool) => {
      if (!tool.outputSchema) return;
      const schema = tool.outputSchema instanceof z.ZodType ? tool.outputSchema : z.object(tool.outputSchema);

      expect(z.toJSONSchema(schema, { io: "output" }).type).toBe("object");
    },
  );

  it.each(tools.map(({ tool }) => [tool.name, tool]))(
    "%s is either read-only or in a write slice, never both",
    (_name, tool) => {
      const writes = (tool.slices ?? []).some((slice: string) => writeSlices.has(slice));
      const readOnly = tool.annotations?.readOnlyHint === true;

      expect(writes).toBe(!readOnly);
    },
  );

  it("put every SeoToolkit collection in the seo mode", () => {
    const seo = allModes.find((mode) => mode.name === "seo");
    const seoToolkitCollections = collections.map((it) => it.metadata.name).filter((name) => name !== "umbraco-server");

    expect([...(seo?.collections ?? [])].sort()).toEqual(seoToolkitCollections.sort());
  });
});
