import {
  UmbConditionConfigBase,
  UmbConditionControllerArguments,
  UmbExtensionCondition,
  UmbExtensionsManifestInitializer,
} from "@umbraco-cms/backoffice/extension-api";
import { UmbConditionBase, umbExtensionsRegistry } from "@umbraco-cms/backoffice/extension-registry";
import { UmbControllerHost } from "@umbraco-cms/backoffice/controller-api";

export type SeoHasDashboardTilesConditionConfig = UmbConditionConfigBase;

// Permitted when at least one dashboard tile is available, so when an installed and enabled module provides one.
export class SeoHasDashboardTilesCondition
  extends UmbConditionBase<SeoHasDashboardTilesConditionConfig>
  implements UmbExtensionCondition
{
  constructor(
    host: UmbControllerHost,
    args: UmbConditionControllerArguments<SeoHasDashboardTilesConditionConfig>
  ) {
    super(host, args);

    new UmbExtensionsManifestInitializer(this, umbExtensionsRegistry, "seoToolkitDashboardTile", null, (tiles) => {
      this.permitted = tiles.length > 0;
    });
  }
}
