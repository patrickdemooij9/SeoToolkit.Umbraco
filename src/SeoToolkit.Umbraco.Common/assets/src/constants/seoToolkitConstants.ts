export const SEOTOOLKIT_TREE_ROOT = "seoToolkit_tree_root";
export const SEOTOOLKIT_MODULE_ENTITY = "seoToolkit-module";
export const SEOTOOLKIT_ROBOTSTXT_ENTITY = "seoToolkit-robotstxt";
export const SEOTOOLKIT_SCRIPTMANAGER_ENTITY = 'seoToolkit-scriptManager';
export const SEOTOOLKIT_REDIRECT_ENTITY = 'seoToolkit-redirect';
export const SEOTOOLKIT_SITEAUDIT_ENTITY = 'seoToolkit-siteAudit';
export const SEOTOOLKIT_NOTFOUND_ENTITY = 'seoToolkit-notFound';
export const SEOTOOLKIT_SETTINGS_ENTITY = "seoToolkit-settings";
export const SEOTOOLKIT_DOMAIN_ROOT_ENTITY = "seoToolkit-domain-root";
export const SEOTOOLKIT_DOMAIN_ENTITY = 'seoToolkit-domain';
/** The tree item id the server gives the "Domains" node (SeoToolkitTreeController). */
export const SEOTOOLKIT_DOMAIN_ROOT_UNIQUE = 'ab248b43-9757-432a-9821-22f9eeb513e7';
// Relative to the backoffice base href, so they also work when the backoffice is not at /umbraco.
export const SEOTOOLKIT_DOMAINS_OVERVIEW_PATH = `section/SeoToolkit/workspace/${SEOTOOLKIT_DOMAIN_ROOT_ENTITY}/edit/${SEOTOOLKIT_DOMAIN_ROOT_UNIQUE}`;
export const SEOTOOLKIT_DOMAIN_CREATE_PATH = `section/SeoToolkit/workspace/${SEOTOOLKIT_DOMAIN_ENTITY}/create`;
export const getSeoToolkitDomainEditPath = (collectionId: string) =>
    `section/SeoToolkit/workspace/${SEOTOOLKIT_DOMAIN_ENTITY}/edit/${SEOTOOLKIT_DOMAIN_ROOT_UNIQUE}~${collectionId}`;
export const SEOTOOLKIT_TREE_STORE_CONTEXT = "seoToolkit_tree_store_context";

export type SeoToolkitTreeEntityType = typeof SEOTOOLKIT_MODULE_ENTITY | typeof SEOTOOLKIT_ROBOTSTXT_ENTITY | typeof SEOTOOLKIT_SCRIPTMANAGER_ENTITY | typeof SEOTOOLKIT_REDIRECT_ENTITY | typeof SEOTOOLKIT_NOTFOUND_ENTITY | typeof SEOTOOLKIT_DOMAIN_ENTITY;
export type SeoToolkitTreeRootType = typeof SEOTOOLKIT_TREE_ROOT;