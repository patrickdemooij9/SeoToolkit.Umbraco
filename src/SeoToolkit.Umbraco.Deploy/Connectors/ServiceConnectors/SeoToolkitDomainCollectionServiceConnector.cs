using Microsoft.Extensions.Options;
using SeoToolkit.Umbraco.Common.Core.Models.Business;
using SeoToolkit.Umbraco.Common.Core.Services.Domains;
using SeoToolkit.Umbraco.Deploy.Artifacts;
using SeoToolkit.Umbraco.Deploy.Configuration;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Deploy;
using Umbraco.Cms.Core.Services;
using Umbraco.Extensions;

namespace SeoToolkit.Umbraco.Deploy.Connectors.ServiceConnectors
{
    [UdiDefinition(SeoToolkitDeployConstants.UdiEntityType.DomainCollection, UdiType.GuidUdi)]
    public class SeoToolkitDomainCollectionServiceConnector(
        ISeoDomainsService seoDomainsService,
        IDomainService domainService,
        IOptionsMonitor<SeoToolkitDeploySettings> settings)
        : SeoToolkitEntityServiceConnectorBase<DomainCollectionArtifact, SeoDomainCollection>(settings)
    {
        public override string UdiEntityType => SeoToolkitDeployConstants.UdiEntityType.DomainCollection;

        protected override string OpenUdiName => "All SeoToolkit domain collections";

        protected override int[] ProcessPasses => [2];

        public override string GetEntityName(SeoDomainCollection entity) => entity.Name;

        protected override GuidUdi GetEntityUdi(SeoDomainCollection entity)
            => new(UdiEntityType, entity.Id ?? Guid.Empty);

        public override Task<SeoDomainCollection?> GetEntityAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(seoDomainsService.Get(id));

        public override async IAsyncEnumerable<SeoDomainCollection> GetEntitiesAsync(
            [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken = default)
        {
            await Task.CompletedTask;
            foreach (var entity in seoDomainsService.GetAll())
            {
                yield return entity;
            }
        }

        public override async Task<DomainCollectionArtifact?> GetArtifactAsync(
            GuidUdi? udi, SeoDomainCollection? entity, CancellationToken cancellationToken = default)
        {
            if (udi is null || entity is null)
            {
                return null;
            }

            var allDomains = (await domainService.GetAllAsync(true).ConfigureAwait(false)).ToArray();
            // Order names/settings (ordinal) for a stable serialization/checksum.
            var domainNames = entity.DomainIds
                .Select(id => allDomains.FirstOrDefault(d => d.Id == id)?.DomainName)
                .WhereNotNull()
                .OrderBy(name => name, StringComparer.Ordinal)
                .ToList();

            return new DomainCollectionArtifact(udi, new ArtifactDependencyCollection())
            {
                Name = entity.Name,
                // Deploy leaves null properties out of the .uda, so write "no base URL" as an empty
                // string: that keeps it distinguishable from artifacts that predate the property.
                BaseUrl = entity.BaseUrl ?? string.Empty,
                DomainNames = domainNames,
                Settings = entity.Settings
                    .OrderBy(kvp => kvp.Key, StringComparer.Ordinal)
                    .ToDictionary(kvp => kvp.Key, kvp => kvp.Value),
            };
        }

        public override async Task ProcessAsync(
            ArtifactDeployState<DomainCollectionArtifact, SeoDomainCollection> state,
            IDeployContext context,
            int pass,
            CancellationToken cancellationToken = default)
        {
            state.NextPass = GetNextPass(pass);

            if (pass != 2 || IsDisabled)
            {
                return;
            }

            var allDomains = (await domainService.GetAllAsync(true).ConfigureAwait(false)).ToArray();
            var domainIds = state.Artifact.DomainNames
                .Select(name => allDomains.FirstOrDefault(d => string.Equals(d.DomainName, name, StringComparison.OrdinalIgnoreCase))?.Id)
                .Where(id => id.HasValue)
                .Select(id => id!.Value)
                .ToList();

            // Artifacts written before BaseUrl was added don't have it: keep the target's value.
            var baseUrl = state.Artifact.BaseUrl ?? state.Entity?.BaseUrl;

            seoDomainsService.Save(new SeoDomainCollection
            {
                Id = state.Artifact.Udi.Guid,
                Name = state.Artifact.Name,
                BaseUrl = string.IsNullOrEmpty(baseUrl) ? null : baseUrl,
                DomainIds = domainIds,
                Settings = state.Artifact.Settings,
            });
        }
    }
}
