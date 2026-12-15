import { UmbTableColumn, UmbTableConfig, UmbTableItem } from "@umbraco-cms/backoffice/components";
import { customElement, html, state } from "@umbraco-cms/backoffice/external/lit";
import { UmbLitElement } from "@umbraco-cms/backoffice/lit-element";
import { UMB_COLLECTION_CONTEXT } from "@umbraco-cms/backoffice/collection";
import { SeoToolkitDomainCollectionItem } from "../repositories/SeoToolkitDomainCollectionRepository";

import "./SeoToolkitDomainNameColumn.element";

@customElement("st-domain-collection-view")
export default class SeoToolkitDomainCollectionViewElement extends UmbLitElement {
  @state()
  private _tableConfig: UmbTableConfig = {
    allowSelection: false,
  };

  @state()
  private _tableColumns: Array<UmbTableColumn> = [
    {
      name: this.localize.term("general_name"),
      alias: "name",
      elementName: "st-domain-name-column-layout",
    },
    {
      name: "Hostnames",
      alias: "hostnames",
    },
    {
      name: "Domain modules",
      alias: "modules",
    },
    {
      name: "Base URL",
      alias: "baseUrl",
    },
  ];

  @state()
  private _tableItems: Array<UmbTableItem> = [];

  constructor() {
    super();

    this.consumeContext(UMB_COLLECTION_CONTEXT, (context) => {
      if (!context) return;

      this.observe(context.items, (items: Array<SeoToolkitDomainCollectionItem>) => {
        this._tableItems = items.map<UmbTableItem>((item) => ({
          id: item.unique,
          icon: "icon-globe",
          data: [
            { columnAlias: "name", value: { unique: item.unique, name: item.name } },
            { columnAlias: "hostnames", value: item.hostnames.join(", ") || "-" },
            { columnAlias: "modules", value: item.modules.join(", ") || "-" },
            { columnAlias: "baseUrl", value: item.baseUrl || "-" },
          ],
        }));
      });
    });
  }

  override render() {
    return html`<umb-table
      .config=${this._tableConfig}
      .columns=${this._tableColumns}
      .items=${this._tableItems}
    ></umb-table>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "st-domain-collection-view": SeoToolkitDomainCollectionViewElement;
  }
}
