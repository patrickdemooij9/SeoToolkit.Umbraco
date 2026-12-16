/**
 * Umbraco Management API calls
 *
 * A few of Umbraco's own Management API endpoints, used where SeoToolkit's API
 * has no equivalent (finding pages). They go through the same authenticated
 * client as the generated SeoToolkit client, so they need no extra setup, but
 * the API user needs the Content section and the Read permission on documents.
 */

import {
  UmbracoManagementClient,
  CAPTURE_RAW_HTTP_RESPONSE,
  toProblemDetails,
  UmbracoApiError,
  type HttpResponse,
} from "@umbraco-cms/mcp-server-sdk";

const MANAGEMENT_API = "/umbraco/management/api/v1";

export type DocumentState = "NotCreated" | "Draft" | "Published" | "PublishedPendingChanges" | "Trashed";

export interface DocumentItem {
  id: string;
  isTrashed: boolean;
  parent?: { id: string } | null;
  documentType: { id: string; icon: string };
  variants: { name: string; culture?: string | null; state: DocumentState }[];
}

export interface PagedDocumentItems {
  total: number;
  items: DocumentItem[];
}

export interface DocumentUrls {
  id: string;
  urlInfos: { url: string | null; culture: string | null; provider: string; message: string | null }[];
}

export interface DocumentAncestors {
  id: string;
  ancestors: DocumentItem[];
}

export interface DocumentTypeItem {
  id: string;
  name: string;
}

async function managementGet<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = (await UmbracoManagementClient<T>(
    { url: `${MANAGEMENT_API}${path}`, method: "GET", params },
    CAPTURE_RAW_HTTP_RESPONSE,
  )) as unknown as HttpResponse<T>;

  if (response.status === 401 || response.status === 403) {
    throw new UmbracoApiError({
      ...toProblemDetails(response),
      detail:
        "The API user has no access to content. Give its user group the Content section, the Read permission on " +
        "documents and a content start node that includes the pages to find.",
    });
  }
  if (response.status < 200 || response.status >= 300) {
    throw new UmbracoApiError(toProblemDetails(response));
  }
  return response.data;
}

export const searchDocuments = (query: string, take: number, culture?: string) =>
  managementGet<PagedDocumentItems>("/item/document/search", { query, skip: 0, take, culture });

export const getDocumentRoots = (take: number) =>
  managementGet<PagedDocumentItems>("/tree/document/root", { skip: 0, take });

export const getDocumentUrls = (ids: string[]) => managementGet<DocumentUrls[]>("/document/urls", { id: ids });

export const getDocumentAncestors = (ids: string[]) =>
  managementGet<DocumentAncestors[]>("/item/document/ancestors", { id: ids });

export const getDocumentTypes = (ids: string[]) => managementGet<DocumentTypeItem[]>("/item/document-type", { id: ids });
