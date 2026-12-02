using Moq;
using SeoToolkit.Umbraco.Common.Core.Models.Config;
using SeoToolkit.Umbraco.Common.Core.Repositories.SeoSettingsRepository;
using SeoToolkit.Umbraco.Common.Core.Services.SeoSettingsService;
using SeoToolkit.Umbraco.Common.Core.Services.SettingsService;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Sync;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class SeoSettingsServiceTests
    {
        private Mock<ISeoSettingsRepository> _repository = null!;

        [SetUp]
        public void SetUp()
        {
            _repository = new Mock<ISeoSettingsRepository>();
        }

        [Test]
        public void IsEnabled_ReturnsRepositoryValue()
        {
            var contentType = Mock.Of<IContentType>(it => it.Key == Guid.NewGuid());
            _repository.Setup(it => it.IsEnabled(contentType)).Returns(true);

            Assert.That(CreateService().IsEnabled(contentType), Is.True);
        }

        [Test]
        public void IsEnabled_WithMissingDocumentType_ReturnsFalse()
        {
            // A document type that was just deleted can still be referenced by content in the published cache,
            // so IContentTypeService.Get returns null for it. That must not throw.
            Assert.That(CreateService().IsEnabled(null!), Is.False);
            _repository.Verify(it => it.IsEnabled(It.IsAny<IContentType>()), Times.Never);
        }

        private SeoSettingsService CreateService()
        {
            return new SeoSettingsService(
                Mock.Of<IContentTypeService>(),
                _repository.Object,
                AppCaches.NoCache,
                new DistributedCache(Mock.Of<IServerMessenger>(), new CacheRefresherCollection(() => Array.Empty<ICacheRefresher>())),
                Mock.Of<ISettingsService<GlobalConfig>>(),
                Mock.Of<IEventAggregator>());
        }
    }
}
