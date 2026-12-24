import { UmbContextBase } from "@umbraco-cms/backoffice/class-api";
import { UmbControllerHost } from "@umbraco-cms/backoffice/controller-api";
import { UMB_WORKSPACE_CONTEXT, UmbWorkspaceContext } from "@umbraco-cms/backoffice/workspace";
import { SEOTOOLKIT_DOMAIN_ROOT_ENTITY } from "../constants/seoToolkitConstants";

export const SEOTOOLKIT_DOMAINS_OVERVIEW_WORKSPACE_ALIAS = "seoToolkit.domains.overview";
export const SEOTOOLKIT_DOMAINS_COLLECTION_ALIAS = "seoToolkit.collections.domains";

/** Workspace for the "Domains" tree node: lists every domain collection. */
export default class SeoToolkitDomainsOverviewContext
  extends UmbContextBase
  implements UmbWorkspaceContext
{
  workspaceAlias = SEOTOOLKIT_DOMAINS_OVERVIEW_WORKSPACE_ALIAS;

  constructor(host: UmbControllerHost) {
    super(host, UMB_WORKSPACE_CONTEXT.toString());
  }

  getEntityType(): string {
    return SEOTOOLKIT_DOMAIN_ROOT_ENTITY;
  }
}
