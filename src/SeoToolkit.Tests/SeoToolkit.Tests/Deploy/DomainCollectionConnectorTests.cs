using System.Text.Json.Nodes;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SeoToolkit.Umbraco.Common.Core.Models.Business;
using SeoToolkit.Umbraco.Common.Core.Services.Domains;
using SeoToolkit.Umbraco.Deploy;
using SeoToolkit.Umbraco.Deploy.Artifacts;
using SeoToolkit.Umbraco.Deploy.Configuration;
using SeoToolkit.Umbraco.Deploy.Connectors.ServiceConnectors;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Deploy;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.Deploy.Infrastructure.Serialization;

namespace SeoToolkit.Tests.Deploy
{
    [TestFixture]
    public class DomainCollectionConnectorTests
    {
        private static IOptionsMonitor<SeoToolkitDeploySettings> DefaultSettings()
        {
            var monitor = new Mock<IOptionsMonitor<SeoToolkitDeploySettings>>();
            monitor.Setup(m => m.CurrentValue).Returns(new SeoToolkitDeploySettings());
            return monitor.Object;
        }

        private static IDomain MakeDomain(int id, string name)
        {
            var domain = new Mock<IDomain>();
            domain.SetupGet(d => d.Id).Returns(id);
            domain.SetupGet(d => d.DomainName).Returns(name);
            return domain.Object;
        }

        [Test]
        public async Task RoundTrip_MapsDomainIdsToNamesAndBack()
        {
            var collectionId = Guid.NewGuid();
            var domainsService = new Mock<ISeoDomainsService>();
            domainsService.Setup(s => s.Get(collectionId)).Returns(new SeoDomainCollection
            {
                Id = collectionId,
                Name = "Main site",
                DomainIds = [11, 22],
                Settings = new Dictionary<string, string> { ["someSetting"] = "true" },
            });

            var domainService = new Mock<IDomainService>();
            domainService.Setup(s => s.GetAllAsync(true)).ReturnsAsync(
            [
                MakeDomain(11, "example.com"),
                MakeDomain(22, "example.co.uk"),
                MakeDomain(33, "other.com"),
            ]);

            var connector = new SeoToolkitDomainCollectionServiceConnector(
                domainsService.Object, domainService.Object, DefaultSettings());

            var udi = new GuidUdi(SeoToolkitDeployConstants.UdiEntityType.DomainCollection, collectionId);
            var artifact = await connector.GetArtifactAsync(udi, PassThroughCache.Instance);

            Assert.That(artifact, Is.Not.Null);
            Assert.That(artifact!.DomainNames, Is.EquivalentTo(new[] { "example.com", "example.co.uk" }));

            SeoDomainCollection? saved = null;
            domainsService.Setup(s => s.Save(It.IsAny<SeoDomainCollection>()))
                .Callback<SeoDomainCollection>(c => saved = c).Returns(collectionId);

            var state = await connector.ProcessInitAsync(artifact, Mock.Of<IDeployContext>());
            await connector.ProcessAsync(state, Mock.Of<IDeployContext>(), 2);

            Assert.That(saved, Is.Not.Null);
            Assert.Multiple(() =>
            {
                Assert.That(saved!.Id, Is.EqualTo(collectionId));
                Assert.That(saved.Name, Is.EqualTo("Main site"));
                Assert.That(saved.DomainIds, Is.EquivalentTo(new[] { 11, 22 }));
                Assert.That(saved.Settings["someSetting"], Is.EqualTo("true"));
            });
        }

        // The artifact goes through Deploy's own serializer, because that leaves null properties out.
        [TestCase("https://www.source.com", "https://www.target.com", "https://www.source.com")]
        [TestCase("https://www.source.com", null, "https://www.source.com")]
        [TestCase(null, "https://www.target.com", null)]
        public async Task Process_TakesBaseUrlFromSource(string? sourceBaseUrl, string? targetBaseUrl, string? expected)
        {
            var json = await SerializeSourceArtifact(sourceBaseUrl);

            var saved = await ProcessOnTarget(json, targetBaseUrl);

            Assert.That(saved.BaseUrl, Is.EqualTo(expected));
        }

        [TestCase("https://www.target.com")]
        [TestCase(null)]
        public async Task Process_ArtifactWithoutBaseUrl_KeepsTargetBaseUrl(string? targetBaseUrl)
        {
            // A .uda written before BaseUrl was part of the artifact.
            var node = JsonNode.Parse(await SerializeSourceArtifact("https://www.source.com"))!.AsObject();
            Assert.That(node.Remove(nameof(DomainCollectionArtifact.BaseUrl)), Is.True);

            var saved = await ProcessOnTarget(node.ToJsonString(), targetBaseUrl);

            Assert.That(saved.BaseUrl, Is.EqualTo(targetBaseUrl));
        }

        private static readonly Guid CollectionId = Guid.NewGuid();

        private static async Task<string> SerializeSourceArtifact(string? baseUrl)
        {
            var connector = CreateConnector(baseUrl, out _);
            var udi = new GuidUdi(SeoToolkitDeployConstants.UdiEntityType.DomainCollection, CollectionId);
            var artifact = await connector.GetArtifactAsync(udi, PassThroughCache.Instance);
            return ArtifactJsonConvert.SerializeObject(artifact!);
        }

        private static async Task<SeoDomainCollection> ProcessOnTarget(string json, string? targetBaseUrl)
        {
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.DomainCollection, UdiType.GuidUdi);
            var artifact = (DomainCollectionArtifact)ArtifactJsonConvert.DeserializeObject(json)!;

            var connector = CreateConnector(targetBaseUrl, out var domainsService);
            SeoDomainCollection? saved = null;
            domainsService.Setup(s => s.Save(It.IsAny<SeoDomainCollection>()))
                .Callback<SeoDomainCollection>(c => saved = c).Returns(CollectionId);

            var state = await connector.ProcessInitAsync(artifact, Mock.Of<IDeployContext>());
            await connector.ProcessAsync(state, Mock.Of<IDeployContext>(), 2);

            Assert.That(saved, Is.Not.Null);
            return saved!;
        }

        private static SeoToolkitDomainCollectionServiceConnector CreateConnector(
            string? baseUrl, out Mock<ISeoDomainsService> domainsService)
        {
            domainsService = new Mock<ISeoDomainsService>();
            domainsService.Setup(s => s.Get(CollectionId)).Returns(new SeoDomainCollection
            {
                Id = CollectionId,
                Name = "Main site",
                BaseUrl = baseUrl,
            });

            var domainService = new Mock<IDomainService>();
            domainService.Setup(s => s.GetAllAsync(true)).ReturnsAsync([]);

            return new SeoToolkitDomainCollectionServiceConnector(
                domainsService.Object, domainService.Object, DefaultSettings());
        }
    }
}
