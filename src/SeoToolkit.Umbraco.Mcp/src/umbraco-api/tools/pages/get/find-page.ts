import { z } from "zod";
import { withStandardDecorators, createToolResult, type ToolDefinition } from "@umbraco-cms/mcp-server-sdk";
import {
  getDocumentAncestors,
  getDocumentRoots,
  getDocumentTypes,
  getDocumentUrls,
  searchDocuments,
  type DocumentItem,
} from "../../../api/management.js";

const DEFAULT_TAKE = 10;
// A URL is matched against the pages whose name looks like its last segment;
// search more of them than we return, so the right one is among them.
const URL_CANDIDATES = 25;

const inputSchema = {
  query: z
    .string()
    .min(1)
    .max(500)
    .describe(
      "What to look for: a page name (or part of one), or the page's URL or path, such as /about-us or " +
        "https://www.example.com/about-us. Use / for the home page.",
    ),
  culture: z
    .string()
    .max(20)
    .optional()
    .describe("ISO code of the culture, such as en-US, on multilingual sites: names and URLs are given in it."),
  take: z.number().int().min(1).max(25).optional().describe(`How many pages to return. Defaults to ${DEFAULT_TAKE}.`),
};

const outputSchema = z.object({
  matchedBy: z
    .enum(["url", "name"])
    .describe("url: the pages have exactly the URL asked for. name: the pages' names match the query."),
  note: z.string().nullable().describe("Explains a partial result, such as a URL no page has."),
  pages: z.array(
    z.object({
      id: z.string().describe("The page's key: the contentId the meta-fields and site-audit tools take."),
      name: z.string().nullable(),
      documentType: z.string().nullable().describe("Name of the page's document type."),
      state: z.string().nullable().describe("Published, PublishedPendingChanges, Draft or NotCreated."),
      urls: z.array(z.string()).describe("The page's URLs. Empty when it is not published."),
      path: z.array(z.string()).describe("Names of the pages above it, from the root down."),
    }),
  ),
});

type Page = z.infer<typeof outputSchema>["pages"][number];

/** The path of a URL or path query, or null when the query is a name. */
function toUrlPath(query: string): string | null {
  const trimmed = query.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).pathname;
    } catch {
      return null;
    }
  }
  return trimmed.startsWith("/") ? trimmed.split(/[?#]/)[0] : null;
}

/** Compares paths case-insensitively, decoded, without a trailing slash. */
function normalizePath(path: string): string {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // keep it as it is
  }
  const withoutSlash = decoded.toLowerCase().replace(/\/+$/, "");
  return withoutSlash === "" ? "/" : withoutSlash;
}

function pathOfUrl(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url.split(/[?#]/)[0];
  }
}

function variantFor(item: DocumentItem, culture?: string) {
  return (
    (culture && item.variants.find((variant) => variant.culture?.toLowerCase() === culture.toLowerCase())) ||
    item.variants[0]
  );
}

/** Adds each page's URLs, ancestors and document type name, in three calls for all of them. */
async function toPages(items: DocumentItem[], culture?: string): Promise<Page[]> {
  const live = items.filter((item) => !item.isTrashed);
  if (live.length === 0) return [];

  const ids = live.map((item) => item.id);
  const documentTypeIds = [...new Set(live.map((item) => item.documentType.id))];
  const [urls, ancestors, documentTypes] = await Promise.all([
    getDocumentUrls(ids),
    getDocumentAncestors(ids),
    getDocumentTypes(documentTypeIds),
  ]);
  const urlsById = new Map(urls.map((it) => [it.id, it.urlInfos]));
  const ancestorsById = new Map(ancestors.map((it) => [it.id, it.ancestors]));
  const documentTypeNames = new Map(documentTypes.map((it) => [it.id, it.name]));

  return live.map((item) => {
    const variant = variantFor(item, culture);
    const pageUrls = (urlsById.get(item.id) ?? [])
      .filter((info) => info.url && (!culture || !info.culture || info.culture.toLowerCase() === culture.toLowerCase()))
      .map((info) => info.url!);
    return {
      id: item.id,
      name: variant?.name ?? null,
      documentType: documentTypeNames.get(item.documentType.id) ?? null,
      state: variant?.state ?? null,
      urls: [...new Set(pageUrls)],
      path: (ancestorsById.get(item.id) ?? [])
        .filter((ancestor) => ancestor.id !== item.id)
        .map((ancestor) => variantFor(ancestor, culture)?.name ?? ancestor.id),
    };
  });
}

async function findByUrl(urlPath: string, take: number, culture?: string) {
  const wanted = normalizePath(urlPath);
  const lastSegment = wanted.split("/").filter(Boolean).pop();

  // Umbraco can't look a page up by URL, so search by the name the last segment
  // suggests (about-us -> "about us") and keep the pages that have the URL.
  const candidates = lastSegment
    ? await searchDocuments(lastSegment.replace(/[-_]+/g, " "), URL_CANDIDATES, culture)
    : await getDocumentRoots(URL_CANDIDATES);
  const pages = await toPages(candidates.items, culture);
  if (!lastSegment && pages.length === 0) {
    // Umbraco's tree leaves out the pages the user can't read, without an error.
    return {
      matchedBy: "url" as const,
      note: "No home page found. If the site has one, the API user's group lacks the Read permission on documents.",
      pages: [],
    };
  }
  const exact = pages.filter((page) => page.urls.some((url) => normalizePath(pathOfUrl(url)) === wanted));

  if (exact.length > 0) {
    return { matchedBy: "url" as const, note: null, pages: exact.slice(0, take) };
  }
  return {
    matchedBy: "name" as const,
    note:
      pages.length > 0
        ? `No page has the URL ${urlPath}. These pages have a name like its last segment; the page may have moved, ` +
          "so a redirect may be what is needed."
        : `No page has the URL ${urlPath}, and no page is named like its last segment. Try searching by name.`,
    pages: pages.slice(0, take),
  };
}

const findPageTool: ToolDefinition<typeof inputSchema, typeof outputSchema> = {
  name: "find-page",
  description:
    "Finds Umbraco pages by name or by URL and returns their keys, which get-meta-fields, update-meta-fields and " +
    "start-site-audit need as contentId, with each page's URLs, document type, publish state and place in the tree. " +
    "Use it whenever the user refers to a page by name or URL. Needs the API user to have the Content section and " +
    "the Read permission on documents.",
  inputSchema,
  outputSchema,
  slices: ["search"],
  annotations: { readOnlyHint: true },
  handler: async ({ query, culture, take }) => {
    const limit = take ?? DEFAULT_TAKE;
    const urlPath = toUrlPath(query);
    if (urlPath !== null) {
      return createToolResult(await findByUrl(urlPath, limit, culture));
    }

    const result = await searchDocuments(query.trim(), limit, culture);
    const pages = await toPages(result.items, culture);
    return createToolResult({
      matchedBy: "name" as const,
      note: pages.length === 0 ? `No page is named like "${query}".` : null,
      pages,
    });
  },
};

export default withStandardDecorators(findPageTool);
