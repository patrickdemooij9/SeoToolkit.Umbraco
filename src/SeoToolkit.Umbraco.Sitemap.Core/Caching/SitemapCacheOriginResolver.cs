using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using SeoToolkit.Umbraco.Sitemap.Core.Interfaces;
using Umbraco.Cms.Core.Configuration.Models;
using Umbraco.Cms.Core.Web;

namespace SeoToolkit.Umbraco.Sitemap.Core.Caching
{
    /// <summary>
    /// Absolute URLs in the sitemap come from Umbraco, which takes the scheme and host of the current request for every page
    /// that isn't below a domain with a hostname. Cached items are therefore only valid for the origin they were generated on,
    /// so the origin is part of the cache key. To keep anyone from filling the cache by sending made-up Host headers,
    /// only origins that are known to the website are cached: the hostnames of the Umbraco domains and the configured UmbracoApplicationUrl.
    /// </summary>
    public class SitemapCacheOriginResolver : ISitemapCacheOriginResolver
    {
        private readonly IHttpContextAccessor _httpContextAccessor;
        private readonly IUmbracoContextFactory _umbracoContextFactory;
        private readonly IOptionsMonitor<WebRoutingSettings> _webRoutingSettings;

        public SitemapCacheOriginResolver(IHttpContextAccessor httpContextAccessor,
            IUmbracoContextFactory umbracoContextFactory,
            IOptionsMonitor<WebRoutingSettings> webRoutingSettings)
        {
            _httpContextAccessor = httpContextAccessor;
            _umbracoContextFactory = umbracoContextFactory;
            _webRoutingSettings = webRoutingSettings;
        }

        public string? GetCacheOrigin()
        {
            var request = _httpContextAccessor.HttpContext?.Request;
            if (request is null || !request.Host.HasValue)
                return null;

            if (!Uri.TryCreate($"{request.Scheme}://{request.Host.Value}", UriKind.Absolute, out var current)
                || (current.Scheme != Uri.UriSchemeHttp && current.Scheme != Uri.UriSchemeHttps))
                return null;

            if (!GetKnownHostNames().Any(it => Matches(it, current)))
                return null;

            // The default port is left out, so "https://example.com:443" and "https://example.com" share their cache.
            return current.GetLeftPart(UriPartial.Authority).ToLowerInvariant();
        }

        private IEnumerable<string> GetKnownHostNames()
        {
            var applicationUrl = _webRoutingSettings.CurrentValue.UmbracoApplicationUrl;
            if (!string.IsNullOrWhiteSpace(applicationUrl))
                yield return applicationUrl;

            using var ctx = _umbracoContextFactory.EnsureUmbracoContext();
            var domains = ctx.UmbracoContext?.Domains?.GetAll(false);
            if (domains is null)
                yield break;

            foreach (var domain in domains)
            {
                yield return domain.Name;
            }
        }

        //A request matches a known host when the host is the same and it uses the default port or the port that is configured.
        private static bool Matches(string hostName, Uri current)
        {
            if (string.IsNullOrWhiteSpace(hostName))
                return false;

            var value = hostName.Trim();
            if (value.StartsWith('/'))
                return false; // Domains like "/en" have no host of their own.

            if (!value.Contains("://"))
                value = $"{Uri.UriSchemeHttp}://{value}";

            if (!Uri.TryCreate(value, UriKind.Absolute, out var known) || string.IsNullOrEmpty(known.Host))
                return false;

            if (!string.Equals(known.IdnHost, current.IdnHost, StringComparison.OrdinalIgnoreCase))
                return false;

            return current.IsDefaultPort || (!known.IsDefaultPort && known.Port == current.Port);
        }
    }
}
