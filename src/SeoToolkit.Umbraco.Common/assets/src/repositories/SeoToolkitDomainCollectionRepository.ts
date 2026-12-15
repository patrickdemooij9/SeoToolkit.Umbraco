import { UmbControllerHost } from "@umbraco-cms/backoffice/controller-api";
import { UmbPagedModel, UmbRepositoryBase, UmbRepositoryResponse } from "@umbraco-cms/backoffice/repository";
import { UmbCollectionFilterModel, UmbCollectionRepository } from "@umbraco-cms/backoffice/collection";
import { SeoToolkitDomainSource } from "../sources/SeoToolkitDomainSource";
import { SEOTOOLKIT_DOMAIN_ENTITY } from "../constants/seoToolkitConstants";

export interface SeoToolkitDomainCollectionItem {
  entityType: string;
  unique: string;
  name: string;
  baseUrl?: string | null;
  hostnames: Array<string>;
  modules: Array<string>;
}

export default class SeoToolkitDomainCollectionRepository
  extends UmbRepositoryBase
  implements UmbCollectionRepository
{
  #source: SeoToolkitDomainSource;

  constructor(host: UmbControllerHost) {
    super(host);
    this.#source = new SeoToolkitDomainSource(host);
  }

  async requestCollection(
    _filter?: UmbCollectionFilterModel
  ): Promise<UmbRepositoryResponse<UmbPagedModel<SeoToolkitDomainCollectionItem>>> {
    const [collections, config] = await Promise.all([this.#source.getAll(), this.#source.getConfig()]);
    if (collections.error) return { error: collections.error };

    const hostnameById = new Map((config.data?.domains ?? []).map((it) => [it.id, it.domainName]));
    const moduleNameByKey = new Map(
      (config.data?.moduleSettings ?? []).map((it) => [`Module.${it.id}`, it.name])
    );

    const items = (collections.data ?? [])
      .map<SeoToolkitDomainCollectionItem>((collection) => ({
        entityType: SEOTOOLKIT_DOMAIN_ENTITY,
        unique: collection.id!,
        name: collection.name,
        baseUrl: collection.baseUrl,
        hostnames: collection.domainIds.map((id) => hostnameById.get(id) ?? `#${id}`),
        modules: Object.entries(collection.settings)
          .filter(([key, value]) => value === "true" && moduleNameByKey.has(key))
          .map(([key]) => moduleNameByKey.get(key)!),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { data: { items, total: items.length } };
  }
}
