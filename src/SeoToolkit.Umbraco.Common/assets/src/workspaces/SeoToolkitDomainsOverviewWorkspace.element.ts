import { customElement, html } from "@umbraco-cms/backoffice/external/lit";
import { UmbLitElement } from "@umbraco-cms/backoffice/lit-element";
import { SEOTOOLKIT_DOMAINS_COLLECTION_ALIAS } from "./SeoToolkitDomainsOverviewContext";

@customElement("st-domains-overview-workspace")
export default class SeoToolkitDomainsOverviewWorkspaceElement extends UmbLitElement {
  override render() {
    return html`
      <umb-body-layout main-no-padding headline="Domains">
        <umb-collection alias=${SEOTOOLKIT_DOMAINS_COLLECTION_ALIAS}></umb-collection>
      </umb-body-layout>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "st-domains-overview-workspace": SeoToolkitDomainsOverviewWorkspaceElement;
  }
}
