/**
 * MSW Request Handlers
 *
 * A mock of the SeoToolkit backoffice API endpoints the tools call, backed by
 * store.ts. Each handler copies the real endpoint's behaviour where a tool
 * depends on it, such as the meta fields save clearing every field it isn't
 * sent, and robots.txt answering 200 with validation errors.
 */

import { http, HttpResponse } from "msw";
import type {
  DeleteRedirectsPostModel,
  MetaFieldsSettingsPostViewModel,
  MetaFieldsSettingsViewModel,
  PagedRedirectListModel,
  RobotsTxtSavePostModel,
  RobotsTxtSaveResponseModel,
  SaveRedirectPostModel,
  SiteAuditCreateConfigViewModel,
  SiteAuditOverviewViewModel,
} from "../umbraco-api/api/generated/seoToolkitApi.js";
import { store, type MockDocument, type MockMetaFieldsPage } from "./store.js";

/** Create a ProblemDetails error response (RFC 7807). */
function problemDetails(status: number, title: string, detail: string) {
  return HttpResponse.json(
    { type: "https://tools.ietf.org/html/rfc7231#section-6.5.4", title, status, detail },
    { status },
  );
}

/** Records the request in store.requests and returns its JSON body, if any. */
async function record<T = unknown>(request: { url: string; method: string; text(): Promise<string> }): Promise<T> {
  const url = new URL(request.url);
  const text = request.method === "GET" ? "" : await request.text();
  const body = text ? JSON.parse(text) : undefined;
  store.requests.push({
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    body,
  });
  return body as T;
}

const ROBOTS_DIRECTIVES = new Set(["user-agent", "allow", "disallow", "sitemap", "crawl-delay", "host"]);

function validateRobotsTxt(content: string) {
  return content.split(/\r?\n/).flatMap((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return [];
    const directive = trimmed.split(":")[0].trim().toLowerCase();
    return trimmed.includes(":") && ROBOTS_DIRECTIVES.has(directive)
      ? []
      : [{ lineNumber: index + 1, error: `Unknown directive: ${trimmed}` }];
  });
}

function toDocumentItem(document: MockDocument) {
  return {
    id: document.id,
    isTrashed: document.isTrashed,
    isProtected: false,
    hasChildren: store.documents.some((it) => it.parentId === document.id),
    parent: document.parentId ? { id: document.parentId } : null,
    documentType: { id: document.documentTypeId, icon: "icon-document" },
    variants: [{ id: document.id, flags: [], state: document.state, name: document.name, culture: null }],
    flags: [],
  };
}

/** The Management API's content endpoints answer 403 to an API user without the Content section. */
function contentForbidden() {
  return store.contentAccess ? null : problemDetails(403, "Forbidden", "Access denied");
}

function ancestorsOf(document: MockDocument): MockDocument[] {
  const parent = store.documents.find((it) => it.id === document.parentId);
  return parent ? [...ancestorsOf(parent), parent] : [];
}

function toMetaFieldsViewModel(page: MockMetaFieldsPage): MetaFieldsSettingsViewModel {
  return {
    seoEnabled: page.seoEnabled,
    // The real response also has editor config, previewers and groups, which the tools drop.
    groups: [{ alias: "meta", name: "Meta" }],
    previewers: [{ group: "meta", view: "googlePreview" }],
    fields: page.fields.map((field) => ({
      alias: field.alias,
      title: field.title,
      description: null,
      groupAlias: field.groupAlias,
      // Like SeoToolkit, which builds `value` with includeUserValues: false: the page's own value is left out.
      value: field.fallback,
      allowFallback: field.allowFallback,
      userValue: field.userValue,
      editView: "textbox",
      editConfig: null,
    })),
  };
}

export const handlers = [
  // OAuth token endpoint - returns a mock token for tests
  http.post("*/umbraco/management/api/v1/security/back-office/token", () =>
    HttpResponse.json({ access_token: "mock-access-token", token_type: "Bearer", expires_in: 3600 }),
  ),

  // Redirects

  http.get("*/seoToolkitRedirects/redirects", async ({ request }) => {
    await record(request);
    const params = new URL(request.url).searchParams;
    const pageNumber = Number(params.get("pageNumber") ?? 1);
    const pageSize = Number(params.get("pageSize") ?? 20);
    const search = (params.get("search") ?? "").toLowerCase();

    const matches = [...store.redirects.values()]
      .filter((it) => !search || `${it.oldUrl} ${it.newUrl}`.toLowerCase().includes(search))
      .sort((a, b) => (b.lastUpdated ?? "").localeCompare(a.lastUpdated ?? ""));
    const body: PagedRedirectListModel = {
      total: matches.length,
      items: matches.slice((pageNumber - 1) * pageSize, pageNumber * pageSize).map((it) => ({
        key: it.key,
        isEnabled: it.isEnabled,
        domain: store.redirectDomains.find((domain) => domain.id === it.domain)?.name ?? null,
        oldUrl: it.oldUrl,
        newUrl: it.newUrl,
        statusCode: it.redirectCode,
        lastUpdated: it.lastUpdated,
        lastHit: null,
      })),
    };
    return HttpResponse.json(body);
  }),

  http.get("*/seoToolkitRedirects/redirect", async ({ request }) => {
    await record(request);
    const id = new URL(request.url).searchParams.get("id") ?? "";
    const redirect = store.redirects.get(id);
    return redirect ? HttpResponse.json(redirect) : problemDetails(404, "Not Found", `Redirect '${id}' not found`);
  }),

  http.post("*/seoToolkitRedirects/redirect", async ({ request }) => {
    const body = await record<SaveRedirectPostModel>(request);
    if (!body.oldUrl) {
      return problemDetails(400, "Bad Request", "Old URL is required");
    }
    const key = body.key ?? crypto.randomUUID();
    const existing = store.redirects.get(key);
    store.redirects.set(key, {
      id: existing?.id ?? store.redirects.size + 1,
      key,
      domain: body.domain ?? null,
      customDomain: body.customDomain ?? null,
      isEnabled: body.isEnabled,
      isRegex: body.isRegex,
      oldUrl: body.oldUrl,
      newUrl: body.newUrl ?? null,
      newNodeId: body.newNodeId ?? null,
      newNodeType: body.newNodeId ? "content" : null,
      newCultureIso: body.newCultureId ?? null,
      redirectCode: body.redirectCode,
      lastUpdated: new Date().toISOString(),
    });
    return new HttpResponse(null, { status: 200 });
  }),

  http.delete("*/seoToolkitRedirects/redirect", async ({ request }) => {
    const body = await record<DeleteRedirectsPostModel>(request);
    for (const id of body?.ids ?? []) {
      store.redirects.delete(id);
    }
    return new HttpResponse(null, { status: 200 });
  }),

  http.get("*/seoToolkitRedirects/domains", async ({ request }) => {
    await record(request);
    return HttpResponse.json(store.redirectDomains);
  }),

  // robots.txt

  http.get("*/seoToolkit/robotsTxt", async ({ request }) => {
    await record(request);
    const domainId = new URL(request.url).searchParams.get("domainId") ?? "";
    return HttpResponse.json(store.robotsTxt.get(domainId) ?? "");
  }),

  http.post("*/seoToolkit/robotsTxt", async ({ request }) => {
    const body = await record<RobotsTxtSavePostModel>(request);
    const content = body.content ?? "";
    const errors = body.skipValidation ? [] : validateRobotsTxt(content);
    if (errors.length === 0) {
      store.robotsTxt.set(body.domainId ?? "", content);
    }
    const response: RobotsTxtSaveResponseModel = { content, errors };
    return HttpResponse.json(response);
  }),

  // Meta fields

  http.get("*/seoToolkitMetaFields/metaFields", async ({ request }) => {
    await record(request);
    const nodeGuid = new URL(request.url).searchParams.get("nodeGuid") ?? "";
    const page = store.metaFields.get(nodeGuid);
    return page
      ? HttpResponse.json(toMetaFieldsViewModel(page))
      : problemDetails(404, "Not Found", `Content '${nodeGuid}' not found`);
  }),

  http.post("*/seoToolkitMetaFields/metaFields", async ({ request }) => {
    const body = await record<MetaFieldsSettingsPostViewModel>(request);
    const page = store.metaFields.get(body.nodeId);
    if (!page) {
      return problemDetails(404, "Not Found", `Content '${body.nodeId}' not found`);
    }
    // Like SeoToolkit: every field missing from userValues loses its value.
    const userValues = (body.userValues ?? {}) as Record<string, unknown>;
    for (const field of page.fields) {
      const value = userValues[field.alias];
      field.userValue = value === undefined || value === null || value === "" ? null : value;
    }
    return HttpResponse.json(toMetaFieldsViewModel(page));
  }),

  // Site audit

  http.get("*/seoToolkitSiteAudit/siteAuditConfiguration", async ({ request }) => {
    await record(request);
    const body: SiteAuditCreateConfigViewModel = {
      checks: store.auditChecks,
      minimumDelayBetweenRequest: store.minimumDelayBetweenRequest,
      allowMinimumDelayBetweenRequestSetting: false,
    };
    return HttpResponse.json(body);
  }),

  http.get("*/seoToolkitSiteAudit/siteAudits", async ({ request }) => {
    await record(request);
    const body: SiteAuditOverviewViewModel[] = [...store.audits.values()].map((audit) => ({
      id: audit.id,
      name: audit.name,
      createdDate: audit.createdDate,
      status: audit.status,
    }));
    return HttpResponse.json(body);
  }),

  http.get("*/seoToolkitSiteAudit/siteAudit", async ({ request }) => {
    await record(request);
    const id = Number(new URL(request.url).searchParams.get("id"));
    const audit = store.audits.get(id);
    if (!audit) {
      return problemDetails(404, "Not Found", `Site audit ${id} not found`);
    }
    const { createdDate: _createdDate, ...detail } = audit;
    return HttpResponse.json(detail);
  }),

  http.post("*/seoToolkitSiteAudit/siteAudit", async ({ request }) => {
    const body = await record<{
      name: string;
      selectedNodeId: string;
      checks: number[];
      startAudit: boolean;
      maxPagesToCrawl?: number;
    }>(request);
    if (!store.metaFields.has(body.selectedNodeId)) {
      return problemDetails(400, "Bad Request", "The start page does not exist");
    }
    const id = Math.max(0, ...store.audits.keys()) + 1;
    store.audits.set(id, {
      id,
      name: body.name,
      createdDate: new Date().toISOString(),
      maxPagesToCrawl: body.maxPagesToCrawl ?? null,
      totalPagesFound: 0,
      progress: 0,
      status: body.startAudit ? "Running" : "Created",
      checks: store.auditChecks.filter((check) => body.checks.includes(check.id)),
      pagesCrawled: [],
    });
    return HttpResponse.json(id);
  }),

  // Umbraco Management API: content, for find-page

  http.get("*/umbraco/management/api/v1/item/document/search", async ({ request }) => {
    await record(request);
    const params = new URL(request.url).searchParams;
    const words = (params.get("query") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const take = Number(params.get("take") ?? 100);
    const matches = store.documents.filter((it) => words.every((word) => it.name.toLowerCase().includes(word)));
    return (
      contentForbidden() ?? HttpResponse.json({ total: matches.length, items: matches.slice(0, take).map(toDocumentItem) })
    );
  }),

  http.get("*/umbraco/management/api/v1/tree/document/root", async ({ request }) => {
    await record(request);
    const roots = store.documents.filter((it) => it.parentId === null);
    return contentForbidden() ?? HttpResponse.json({ total: roots.length, items: roots.map(toDocumentItem) });
  }),

  http.get("*/umbraco/management/api/v1/document/urls", async ({ request }) => {
    await record(request);
    const ids = new URL(request.url).searchParams.getAll("id");
    const body = store.documents
      .filter((it) => ids.includes(it.id))
      .map((it) => ({
        id: it.id,
        urlInfos: it.urls.map((url) => ({ url, culture: null, provider: "umbDocumentUrlProvider", message: null })),
      }));
    return contentForbidden() ?? HttpResponse.json(body);
  }),

  http.get("*/umbraco/management/api/v1/item/document/ancestors", async ({ request }) => {
    await record(request);
    const ids = new URL(request.url).searchParams.getAll("id");
    const body = store.documents
      .filter((it) => ids.includes(it.id))
      .map((it) => ({ id: it.id, ancestors: ancestorsOf(it).map(toDocumentItem) }));
    return contentForbidden() ?? HttpResponse.json(body);
  }),

  http.get("*/umbraco/management/api/v1/item/document-type", async ({ request }) => {
    await record(request);
    const ids = new URL(request.url).searchParams.getAll("id");
    const body = ids
      .filter((id) => store.documentTypes.has(id))
      .map((id) => ({ id, name: store.documentTypes.get(id), isElement: false, allowedInLibrary: false, flags: [] }));
    return HttpResponse.json(body);
  }),

  // 404 page

  http.get("*/seoToolkitNotFound/notFound", async ({ request }) => {
    await record(request);
    const domainId = new URL(request.url).searchParams.get("domainId") ?? "";
    const contentId = store.notFoundPages.get(domainId);
    // ASP.NET answers a null Guid? with 204 No Content.
    return contentId ? HttpResponse.json(contentId) : new HttpResponse(null, { status: 204 });
  }),
];
