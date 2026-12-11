import { UmbEntryPointOnInit } from "@umbraco-cms/backoffice/extension-api";
import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { DeployManifests } from "./manifests/deployManifests";
import { client } from "./api/generated";

export const onInit: UmbEntryPointOnInit = (host, extensionRegistry) => {
  host.consumeContext(UMB_AUTH_CONTEXT, (auth) => {
    if (!auth) {
      return;
    }

    auth.configureClient(client);
  });

  extensionRegistry.registerMany(DeployManifests);
};
