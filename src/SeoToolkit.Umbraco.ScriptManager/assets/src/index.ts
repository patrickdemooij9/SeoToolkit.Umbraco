import { UmbEntryPointOnInit } from '@umbraco-cms/backoffice/extension-api';
import { UMB_AUTH_CONTEXT } from '@umbraco-cms/backoffice/auth';
import { DashboardTileManifests } from './manifests/DashboardTileManifests';
import { Manifests } from './manifests/ModuleManifests';
import { CollectionManifests } from './manifests/CollectionManifests';
import { client } from './api';

export const onInit: UmbEntryPointOnInit = (host, extensionRegistry) => {

host.consumeContext(UMB_AUTH_CONTEXT,(auth)=> {
        if (!auth) {
            return;
        }

        auth.configureClient(client);

    });

    extensionRegistry.registerMany(Manifests);
    extensionRegistry.registerMany(CollectionManifests);
    extensionRegistry.registerMany(DashboardTileManifests);
};