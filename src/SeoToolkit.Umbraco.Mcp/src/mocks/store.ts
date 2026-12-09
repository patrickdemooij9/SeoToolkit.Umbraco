/**
 * Mock Data Store
 *
 * In-memory state behind the MSW handlers: a small SeoToolkit site with a few
 * redirects, a robots.txt, two pages with meta fields, one finished site audit
 * and a 404 page. resetStore() runs after every test (see jest-setup.ts).
 */

import type {
  DomainViewModel,
  RedirectViewModel,
  SiteAuditCheckViewModel,
  SiteAuditDetailViewModel,
} from "../umbraco-api/api/generated/seoToolkitApi.js";

export const HOME_ID = "11111111-1111-4111-8111-111111111111";
export const NO_SEO_PAGE_ID = "22222222-2222-4222-8222-222222222222";
export const NOT_FOUND_PAGE_ID = "33333333-3333-4333-8333-333333333333";
export const DOMAIN_KEY = "44444444-4444-4444-8444-444444444444";
export const REDIRECT_OLD_KEY = "55555555-5555-4555-8555-555555555555";
export const REDIRECT_BLOG_KEY = "66666666-6666-4666-8666-666666666666";
export const FINISHED_AUDIT_ID = 1;
export const ABOUT_ID = "77777777-7777-4777-8777-777777777777";
export const TEAM_ID = "88888888-8888-4888-8888-888888888888";
export const DRAFT_ID = "99999999-9999-4999-8999-999999999999";
export const TRASHED_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const HOME_TYPE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const CONTENT_TYPE_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

/** A page in Umbraco's content tree, as the Management API endpoints see it. */
export interface MockDocument {
  id: string;
  name: string;
  parentId: string | null;
  documentTypeId: string;
  state: "Draft" | "Published" | "PublishedPendingChanges";
  urls: string[];
  isTrashed: boolean;
}

export interface MockMetaField {
  alias: string;
  title: string;
  groupAlias: string;
  /** What the field renders without a page value; the API returns this as `value`. */
  fallback: string | null;
  allowFallback: boolean;
  /** The page's own value: a string, or a list for fields such as keywords. */
  userValue: unknown;
}

export interface MockMetaFieldsPage {
  seoEnabled: boolean;
  fields: MockMetaField[];
}

export interface RecordedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

export interface MockStore {
  redirects: Map<string, RedirectViewModel>;
  redirectDomains: DomainViewModel[];
  /** robots.txt per SeoToolkit domain key; "" is the site-wide file. */
  robotsTxt: Map<string, string>;
  metaFields: Map<string, MockMetaFieldsPage>;
  auditChecks: SiteAuditCheckViewModel[];
  minimumDelayBetweenRequest: number;
  audits: Map<number, SiteAuditDetailViewModel & { createdDate: string }>;
  /** 404 page per SeoToolkit domain key; "" is the site-wide setting. */
  notFoundPages: Map<string, string>;
  /** Umbraco's content tree, for the Management API endpoints find-page calls. */
  documents: MockDocument[];
  documentTypes: Map<string, string>;
  /** False makes the content endpoints answer 403, as for an API user without the Content section. */
  contentAccess: boolean;
  /** Every API call the tools made, oldest first, for assertions. */
  requests: RecordedRequest[];
}

export const store: MockStore = {
  redirects: new Map(),
  redirectDomains: [],
  robotsTxt: new Map(),
  metaFields: new Map(),
  auditChecks: [],
  minimumDelayBetweenRequest: 0,
  audits: new Map(),
  notFoundPages: new Map(),
  documents: [],
  documentTypes: new Map(),
  contentAccess: true,
  requests: [],
};

function page(
  id: string,
  name: string,
  parentId: string | null,
  urls: string[],
  overrides: Partial<MockDocument> = {},
): MockDocument {
  return { id, name, parentId, documentTypeId: CONTENT_TYPE_ID, state: "Published", urls, isTrashed: false, ...overrides };
}

function metaField(alias: string, title: string, fallback: string | null, userValue: unknown): MockMetaField {
  return { alias, title, groupAlias: "meta", fallback, allowFallback: true, userValue };
}

/** Restores the seed data. Runs after every test. */
export function resetStore(): void {
  store.redirects = new Map([
    [
      REDIRECT_OLD_KEY,
      {
        id: 1,
        key: REDIRECT_OLD_KEY,
        domain: null,
        customDomain: null,
        isEnabled: true,
        isRegex: false,
        oldUrl: "/old-page",
        newUrl: "/new-page",
        newNodeId: null,
        newNodeType: null,
        newCultureIso: null,
        redirectCode: 301,
        lastUpdated: "2026-11-01T10:00:00Z",
      },
    ],
    [
      REDIRECT_BLOG_KEY,
      {
        id: 2,
        key: REDIRECT_BLOG_KEY,
        domain: 1,
        customDomain: null,
        isEnabled: false,
        isRegex: true,
        oldUrl: "^/blog/(.*)$",
        newUrl: "/news/$1",
        newNodeId: null,
        newNodeType: null,
        newCultureIso: null,
        redirectCode: 302,
        lastUpdated: "2026-11-02T10:00:00Z",
      },
    ],
  ]);
  store.redirectDomains = [{ id: 1, name: "www.example.com" }];

  store.robotsTxt = new Map([
    ["", "User-agent: *\nDisallow: /umbraco/"],
    [DOMAIN_KEY, "User-agent: *\nDisallow: /"],
  ]);

  store.metaFields = new Map([
    [
      HOME_ID,
      {
        seoEnabled: true,
        fields: [
          metaField("title", "Title", "Home", "Welcome to Example"),
          metaField("metaDescription", "Meta description", "Fallback description", "Coffee, roasted daily."),
          metaField("canonicalUrl", "Canonical URL", null, null),
          metaField("keywords", "Keywords", null, ["coffee", "roasting"]),
        ],
      },
    ],
    [NO_SEO_PAGE_ID, { seoEnabled: false, fields: [] }],
  ]);

  store.auditChecks = [
    { id: 1, name: "Broken links", description: "Finds links that return an error" },
    { id: 2, name: "Missing title", description: "Finds pages without a title" },
    { id: 3, name: "Image alt text", description: "Finds images without alt text" },
  ];
  store.minimumDelayBetweenRequest = 5;
  store.audits = new Map([
    [
      FINISHED_AUDIT_ID,
      {
        id: FINISHED_AUDIT_ID,
        name: "Full audit",
        createdDate: "2026-11-03T09:00:00Z",
        maxPagesToCrawl: 100,
        totalPagesFound: 4,
        progress: 99.6,
        status: "Finished",
        checks: store.auditChecks,
        pagesCrawled: [
          {
            url: "/",
            statusCode: 200,
            results: [
              { checkId: 1, isError: false, isWarning: false, message: null },
              { checkId: 2, isError: false, isWarning: false, message: null },
            ],
          },
          {
            url: "/about",
            statusCode: 200,
            results: [{ checkId: 3, isError: false, isWarning: true, message: "2 images without alt text" }],
          },
          {
            url: "/contact",
            statusCode: 200,
            results: [
              { checkId: 1, isError: true, isWarning: false, message: "Link to /gone returns 404" },
              { checkId: 2, isError: true, isWarning: false, message: "No title" },
            ],
          },
          {
            url: "/blog",
            statusCode: 200,
            results: [{ checkId: 1, isError: true, isWarning: false, message: "Link to /old returns 404" }],
          },
        ],
      },
    ],
  ]);

  store.notFoundPages = new Map([["", NOT_FOUND_PAGE_ID]]);

  store.documentTypes = new Map([
    [HOME_TYPE_ID, "Home Page"],
    [CONTENT_TYPE_ID, "Content Page"],
  ]);
  store.documents = [
    page(HOME_ID, "Home", null, ["/"], { documentTypeId: HOME_TYPE_ID }),
    page(ABOUT_ID, "About us", HOME_ID, ["/about-us/"]),
    page(TEAM_ID, "Our team", ABOUT_ID, ["/about-us/our-team/"]),
    page(DRAFT_ID, "About us (new)", HOME_ID, [], { state: "Draft" }),
    page(TRASHED_ID, "About us (old)", HOME_ID, [], { isTrashed: true }),
  ];
  store.contentAccess = true;
  store.requests = [];
}

/** The requests made to one SeoToolkit endpoint, such as "seoToolkitRedirects/redirect". */
export function requestsTo(endpoint: string, method?: string): RecordedRequest[] {
  return store.requests.filter(
    (request) => request.path.endsWith(`/${endpoint}`) && (!method || request.method === method.toUpperCase()),
  );
}

resetStore();
