import { UmbEntryPointOnInit } from "@umbraco-cms/backoffice/extension-api";
import { client } from "./api";
import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { DashboardTileManifests } from "./manifests/DashboardTileManifests";
import { Manifests } from "./manifests/ModuleManifests";

export const onInit: UmbEntryPointOnInit = (host, extensionRegistry) => {
  host.consumeContext(UMB_AUTH_CONTEXT, (auth) => {
    if (!auth) {
      return;
    }

    auth.configureClient(client);
  });

  extensionRegistry.registerMany(Manifests);
  extensionRegistry.registerMany(DashboardTileManifests);
};
