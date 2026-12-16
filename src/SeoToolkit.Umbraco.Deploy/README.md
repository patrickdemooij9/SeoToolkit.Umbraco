# SeoToolkit.Umbraco.Deploy

Umbraco Deploy connectors for [SeoToolkit](https://github.com/patrickdemooij9/SeoToolkit.Umbraco). Lets Umbraco Deploy carry SeoToolkit settings and per-node SEO data between environments: settings via `.uda` disk artifacts, per-node SEO data via transfer and restore actions in the backoffice.

## Requirements

Umbraco Deploy must be installed on the site (`Umbraco.Deploy.OnPrem`, or Umbraco Cloud). This package doesn't install it for you. Without it, the package does nothing: no handlers or backoffice actions are registered, so the site still starts.

## What it does

- **Settings** are written to `.uda` disk artifacts whenever you save them in the backoffice, and are deployed together with the rest of your schema.
- **Per-node SEO data** (MetaFields values and sitemap content overrides) is transferred and restored with its own backoffice actions on a document. It does **not** travel along when you transfer, restore or export the document itself, and it is never written to `.uda`.

| Action | Where | What it does |
|---|---|---|
| **Transfer SEO Now** | Save and publish menu of a document (only when SEO is enabled for it) | Transfers the saved SEO data of this document right away |
| **Add SEO to Transfer Queue** | Document entity actions | Adds the SEO data of the document, and optionally its descendants, to the transfer queue |
| **Restore SEO** | Document entity actions | Restores the SEO data of this document from the environment you pick |

## Entity types

Eight `GuidUdi` entity types, all prefixed `seotoolkit-`:

| UDI entity type | Data |
|---|---|
| `seotoolkit-seo-setting` | Per-document-type SEO enable toggle |
| `seotoolkit-metafields-setting` | MetaFields document-type field settings |
| `seotoolkit-sitemap-page-type` | Sitemap per-document-type settings |
| `seotoolkit-script` | Script Manager scripts |
| `seotoolkit-domain-collection` | SeoToolkit domain collections (name, base URL, domains and settings) |
| `seotoolkit-key-values` | Global / per-domain key-value settings |
| `seotoolkit-metafields-value` | Per-node MetaFields values |
| `seotoolkit-sitemap-content` | Per-node sitemap overrides |

The first six are schema: they are registered as disk entity types and deployed through `.uda` files, not through the transfer queue or a restore. The last two are content: they can be transferred, queued and restored, but are not written to disk and don't support import/export.

## Configuration

Disable individual entity types from all deploy operations via the `SeoToolkit:Deploy` config section:

```json
{
  "SeoToolkit": {
    "Deploy": {
      "DisabledEntityTypes": [ "seotoolkit-script", "seotoolkit-key-values" ]
    }
  }
}
```

A disabled connector produces no artifacts and skips processing.

## Behaviour and caveats

- **Missing target entities are skipped, not failed.** If a document type, node, or script definition referenced by an artifact doesn't exist in the target environment, that artifact is skipped without an error or a log message. The same goes for a meta field setting whose field isn't installed in the target.
- **Domain names, not ids.** Domain collections store Umbraco domain **names** in the artifact (portable), and resolve them back to local domain ids on import. Names that don't exist in the target are silently dropped, since environment hostnames are expected to differ.
- **Base URLs are deployed as they are.** The base URL of a domain collection overwrites the one in the target, and clears it when the source has none. Artifacts written before the base URL was included leave the target's value alone; save the domain collection again to add it to its `.uda`.
- **The source always wins.** Key/values, per-node MetaFields values and MetaFields document-type settings converge to the source: whatever is in the target but not in the incoming artifact is deleted. There is no setting to turn this off.
- **Clearing all SEO data of a node doesn't travel.** Removing *some* MetaFields values does. But a node without any MetaFields values, or with its sitemap overrides reset to default, has no artifact at all, so there is nothing to transfer or restore and the other environment keeps its data.
- **SEO data is deployed separately from the document's content.** The SEO artifacts only depend on the existence of their document, so deploying them doesn't update the document itself.
- **Disabling a connector can affect dependent deploys.** Scripts and key/values emit dependencies on `seotoolkit-domain-collection`; if that entity type is listed in `DisabledEntityTypes`, those dependencies cannot be satisfied and a deploy that includes domain-scoped scripts or key/values may error. Disable the domain-collection connector only if you also disable the connectors that depend on it.
- **appsettings-based SeoToolkit config** (e.g. `SeoToolkit:Global`) is intentionally out of scope — deploy that through your normal configuration transformation pipeline.

## Known follow-ups

- The Redirects and RobotsTxt modules are out of scope for this initial release.
