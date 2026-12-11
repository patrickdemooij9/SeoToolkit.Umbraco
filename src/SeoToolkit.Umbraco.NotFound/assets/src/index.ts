import { UmbEntryPointOnInit } from '@umbraco-cms/backoffice/extension-api';
import { UMB_AUTH_CONTEXT } from '@umbraco-cms/backoffice/auth';
import { WorkspaceManifests } from './manifests/WorkspaceManifests';
import { client } from './api';

export const onInit: UmbEntryPointOnInit = (host, extensionRegistry) => {

    host.consumeContext(UMB_AUTH_CONTEXT, (auth) => {
    if (!auth) {
      return;
    }

    auth.configureClient(client);
  });

    extensionRegistry.registerMany(WorkspaceManifests);
};