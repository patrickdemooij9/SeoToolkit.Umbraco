import { UmbEntryPointOnInit } from "@umbraco-cms/backoffice/extension-api";
import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { DocumentManifests } from "./manifests/DocumentManifests";
import { PropertyEditorManifests } from "./manifests/PropertyEditorManifests";
import { ModalManifests } from "./manifests/ModalManifests";
import { PreviewerManifests } from "./manifests/PreviewerManifests";
import { client } from "./api";

export const onInit: UmbEntryPointOnInit = (host, extensionRegistry) => {
  host.consumeContext(UMB_AUTH_CONTEXT, (auth) => {
    if (!auth) {
      return;
    }

    auth.configureClient(client);
  });

  extensionRegistry.registerMany(DocumentManifests);
  extensionRegistry.registerMany(PropertyEditorManifests);
  extensionRegistry.registerMany(ModalManifests);
  extensionRegistry.registerMany(PreviewerManifests);
};

