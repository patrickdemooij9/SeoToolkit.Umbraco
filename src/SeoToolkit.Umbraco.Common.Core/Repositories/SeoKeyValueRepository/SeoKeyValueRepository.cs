using SeoToolkit.Umbraco.Common.Core.Caching;
using SeoToolkit.Umbraco.Common.Core.Models.Database;
using System;
using System.Collections.Generic;
using System.Linq;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Infrastructure.Scoping;
using Umbraco.Extensions;

namespace SeoToolkit.Umbraco.Common.Core.Repositories.SeoKeyValueRepository
{
    /// <summary>
    /// Caches each domain's key/values, which are read on every page render (e.g. by the title field), and clears
    /// them on every server through <see cref="SeoKeyValuesCacheRefresher"/> when a value is written.
    /// </summary>
    public class SeoKeyValueRepository : ISeoKeyValueRepository
    {
        private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(30);

        private readonly IScopeProvider _scopeProvider;
        private readonly AppCaches _appCaches;
        private readonly DistributedCache _distributedCache;

        public SeoKeyValueRepository(IScopeProvider scopeProvider, AppCaches appCaches, DistributedCache distributedCache)
        {
            _scopeProvider = scopeProvider;
            _appCaches = appCaches;
            _distributedCache = distributedCache;
        }

        public string? Get(string key, Guid? domainId)
        {
            return GetCached(domainId).TryGetValue(key, out var value) ? value : null;
        }

        public Dictionary<string, string> Get(Guid? domainId)
        {
            // A copy, so a caller can't change the cached values.
            return new Dictionary<string, string>(GetCached(domainId));
        }

        /// <summary>
        /// Reads a domain's key/values from the database, bypassing the cache.
        /// </summary>
        protected virtual Dictionary<string, string> GetFromDatabase(Guid? domainId)
        {
            using var scope = _scopeProvider.CreateScope(autoComplete: true);

            var sql = scope.SqlContext.Sql()
                .SelectAll()
                .From<SeoKeyValueEntity>();
            if (domainId == null)
            {
                sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == null);
            }
            else
            {
                sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == domainId);
            }

            return scope.Database.Fetch<SeoKeyValueEntity>(sql).ToDictionary(it => it.Key, it => it.Value);
        }

        public void Set(string key, string value, Guid? domainId)
        {
            using (var scope = _scopeProvider.CreateScope(autoComplete: true))
            {
                var sql = scope.SqlContext.Sql()
                    .SelectAll()
                    .From<SeoKeyValueEntity>()
                    .Where<SeoKeyValueEntity>(it => it.Key == key);
                if (!domainId.HasValue)
                {
                    sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == null);
                }
                else
                {
                    sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == domainId);
                }
                var existingEntity = scope.Database.FirstOrDefault<SeoKeyValueEntity>(sql);

                existingEntity ??= new SeoKeyValueEntity
                {
                    Id = Guid.NewGuid(),
                    Key = key,
                    DomainId = domainId
                };

                existingEntity.Value = value;

                scope.Database.Save(existingEntity);
            }

            // After the scope, so the write is committed before another request can reload the values.
            ClearCache(domainId);
        }

        public void Delete(string key, Guid? domainId)
        {
            using (var scope = _scopeProvider.CreateScope(autoComplete: true))
            {
                var sql = scope.SqlContext.Sql()
                    .SelectAll()
                    .From<SeoKeyValueEntity>()
                    .Where<SeoKeyValueEntity>(it => it.Key == key);
                if (!domainId.HasValue)
                {
                    sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == null);
                }
                else
                {
                    sql = sql.Where<SeoKeyValueEntity>(it => it.DomainId == domainId);
                }
                var existingEntity = scope.Database.FirstOrDefault<SeoKeyValueEntity>(sql);

                if (existingEntity is null) return;

                scope.Database.Delete(existingEntity);
            }

            ClearCache(domainId);
        }

        private IReadOnlyDictionary<string, string> GetCached(Guid? domainId)
        {
            return _appCaches.RuntimeCache.GetCacheItem<IReadOnlyDictionary<string, string>>(
                       SeoKeyValuesCacheRefresher.CacheKey(domainId),
                       () => GetFromDatabase(domainId),
                       CacheDuration)
                   ?? GetFromDatabase(domainId);
        }

        private void ClearCache(Guid? domainId)
        {
            // DistributedCache ignores an empty id, so the root values have no id of their own to refresh by.
            if (domainId.HasValue)
            {
                _distributedCache.Refresh(SeoKeyValuesCacheRefresher.CacheGuid, domainId.Value);
            }
            else
            {
                _distributedCache.RefreshAll(SeoKeyValuesCacheRefresher.CacheGuid);
            }
        }
    }
}
