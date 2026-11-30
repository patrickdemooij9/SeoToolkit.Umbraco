using Moq;
using NUnit.Framework;
using SeoToolkit.Umbraco.Common.Core.Caching;
using SeoToolkit.Umbraco.Common.Core.Repositories.SeoKeyValueRepository;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Sync;
using Umbraco.Cms.Infrastructure.Scoping;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class SeoKeyValueRepositoryTests
    {
        private const string Key = "title";

        private SeoKeyValuesCacheRefresher _refresher = null!;
        private TestSeoKeyValueRepository _repository = null!;

        [SetUp]
        public void SetUp()
        {
            var appCaches = new AppCaches(new ObjectCacheAppCache(), NoAppCache.Instance, new IsolatedCaches(_ => NoAppCache.Instance));
            _refresher = new SeoKeyValuesCacheRefresher(appCaches, Mock.Of<IEventAggregator>(), Mock.Of<ICacheRefresherNotificationFactory>());

            _repository = new TestSeoKeyValueRepository(
                appCaches,
                new DistributedCache(Mock.Of<IServerMessenger>(), new CacheRefresherCollection(() => [_refresher])));
        }

        [Test]
        public void Reads_AreServedFromTheCache()
        {
            Assert.That(_repository.Get(Key, null), Is.EqualTo("value"));
            Assert.That(_repository.Get((Guid?)null)[Key], Is.EqualTo("value"));
            Assert.That(_repository.Get("missing", null), Is.Null);

            Assert.That(_repository.Loads(null), Is.EqualTo(1));
        }

        [Test]
        public void Domains_AreCachedSeparately()
        {
            var domainId = Guid.NewGuid();

            _repository.Get(Key, null);
            _repository.Get(Key, domainId);
            _repository.Get(Key, domainId);

            Assert.That(_repository.Loads(null), Is.EqualTo(1));
            Assert.That(_repository.Loads(domainId), Is.EqualTo(1));
        }

        [Test]
        public void Get_ReturnsACopy()
        {
            _repository.Get((Guid?)null)[Key] = "changed";

            Assert.That(_repository.Get(Key, null), Is.EqualTo("value"));
        }

        [Test]
        public void Refresh_ClearsOnlyThatDomain()
        {
            var domainId = Guid.NewGuid();
            _repository.Get(Key, null);
            _repository.Get(Key, domainId);

            _refresher.Refresh(domainId);

            _repository.Get(Key, null);
            _repository.Get(Key, domainId);
            Assert.That(_repository.Loads(null), Is.EqualTo(1));
            Assert.That(_repository.Loads(domainId), Is.EqualTo(2));
        }

        [Test]
        public void RefreshAll_ClearsEveryDomain()
        {
            var domainId = Guid.NewGuid();
            _repository.Get(Key, null);
            _repository.Get(Key, domainId);

            _refresher.RefreshAll();

            _repository.Get(Key, null);
            _repository.Get(Key, domainId);
            Assert.That(_repository.Loads(null), Is.EqualTo(2));
            Assert.That(_repository.Loads(domainId), Is.EqualTo(2));
        }

        /// <summary>
        /// Serves the database reads from memory and counts them, so the caching can be tested without a database.
        /// </summary>
        private sealed class TestSeoKeyValueRepository : SeoKeyValueRepository
        {
            private readonly Dictionary<Guid, int> _loads = new();

            public TestSeoKeyValueRepository(AppCaches appCaches, DistributedCache distributedCache)
                : base(Mock.Of<IScopeProvider>(), appCaches, distributedCache)
            {
            }

            public int Loads(Guid? domainId) => _loads.GetValueOrDefault(domainId ?? Guid.Empty);

            protected override Dictionary<string, string> GetFromDatabase(Guid? domainId)
            {
                var id = domainId ?? Guid.Empty;
                _loads[id] = Loads(domainId) + 1;
                return new Dictionary<string, string> { [Key] = "value" };
            }
        }
    }
}
