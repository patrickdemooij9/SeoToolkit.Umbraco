import { ManifestDashboard } from "@umbraco-cms/backoffice/dashboard";
import { ManifestCondition } from "@umbraco-cms/backoffice/extension-api";
import { SeoHasDashboardTilesCondition } from "../../conditions/SeoHasDashboardTilesCondition";
import { ManifestSeoDashboardTileView } from "../../manifests/seoDashboardTileManifest";

const contentDashboard: ManifestDashboard = {
  type: "dashboard",
  alias: "seoToolkitContentDashboard",
  name: "SEO",
  // Between Umbraco's own content dashboards: after the news dashboard (20), before redirect management (10).
  weight: 15,
  meta: {
    label: "SEO",
    pathname: "seo",
  },
  element: () => import("./contentDashboard.element"),
  conditions: [
    {
      alias: "Umb.Condition.SectionAlias",
      match: "Umb.Section.Content",
    },
    {
      alias: "SeoToolkit.HasDashboardTiles",
    },
  ],
};

const hasDashboardTilesCondition: ManifestCondition = {
  type: "condition",
  name: "Seo Has Dashboard Tiles Condition",
  alias: "SeoToolkit.HasDashboardTiles",
  api: SeoHasDashboardTilesCondition,
};

// The generic view for numbers. Tiles of any module can use it through `meta.view`.
const metricTileView: ManifestSeoDashboardTileView = {
  type: "seoToolkitDashboardTileView",
  alias: "SeoToolkit.DashboardTileView.Metric",
  name: "SeoToolkit Dashboard Metric Tile View",
  element: () => import("./views/metricTileView.element"),
};

export const ContentDashboardManifests = [hasDashboardTilesCondition, contentDashboard, metricTileView];
