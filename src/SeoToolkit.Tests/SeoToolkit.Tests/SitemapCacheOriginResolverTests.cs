using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using Moq;
using SeoToolkit.Umbraco.Sitemap.Core.Caching;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Configuration.Models;
using Umbraco.Cms.Core.PublishedCache;
using Umbraco.Cms.Core.Routing;
using Umbraco.Cms.Core.Web;

namespace SeoToolkit.Tests
{
    /// <summary>
    /// The sitemap cache may only be filled for origins the website knows about. Otherwise a request with a forged Host header
    /// would either end up in the cache for everyone, or fill the cache with one entry per made-up host.
    /// </summary>
    [TestFixture]
    public class SitemapCacheOriginResolverTests
    {
        [TestCase("https", "example.com", "example.com", "https://example.com")]
        [TestCase("http", "example.com", "example.com", "http://example.com")]
        [TestCase("https", "EXAMPLE.com", "example.com/en", "https://example.com")]
        [TestCase("https", "example.com:443", "https://example.com/", "https://example.com")]
        [TestCase("https", "localhost:44321", "localhost:44321", "https://localhost:44321")]
        public void GetCacheOrigin_OnDomainHost_ReturnsOrigin(string scheme, string host, string domainName, string expected)
        {
            var resolver = CreateResolver(scheme, host, domainNames: new[] { domainName });

            Assert.That(resolver.GetCacheOrigin(), Is.EqualTo(expected));
        }

        [TestCase("attacker.example")]
        [TestCase("example.com.attacker.example")]
        [TestCase("example.com:8080")]
        [TestCase("example.com@attacker.example")]
        public void GetCacheOrigin_OnUnknownHost_ReturnsNull(string host)
        {
            var resolver = CreateResolver("https", host, domainNames: new[] { "example.com", "/en" });

            Assert.That(resolver.GetCacheOrigin(), Is.Null);
        }

        [Test]
        public void GetCacheOrigin_WithOnlyPathDomains_ReturnsNull()
        {
            // Domains like "/en" take the host of the request, so there is nothing to check the host against.
            var resolver = CreateResolver("https", "example.com", domainNames: new[] { "/en", "/nl" });

            Assert.That(resolver.GetCacheOrigin(), Is.Null);
        }

        [Test]
        public void GetCacheOrigin_OnApplicationUrlHost_ReturnsOrigin()
        {
            var resolver = CreateResolver("https", "cms.example.com", applicationUrl: "https://cms.example.com");

            Assert.That(resolver.GetCacheOrigin(), Is.EqualTo("https://cms.example.com"));
        }

        [Test]
        public void GetCacheOrigin_WithUnsupportedScheme_ReturnsNull()
        {
            var resolver = CreateResolver("ftp", "example.com", domainNames: new[] { "example.com" });

            Assert.That(resolver.GetCacheOrigin(), Is.Null);
        }

        [Test]
        public void GetCacheOrigin_WithoutRequest_ReturnsNull()
        {
            var resolver = new SitemapCacheOriginResolver(Mock.Of<IHttpContextAccessor>(),
                Mock.Of<IUmbracoContextFactory>(),
                Mock.Of<IOptionsMonitor<WebRoutingSettings>>(it => it.CurrentValue == new WebRoutingSettings()));

            Assert.That(resolver.GetCacheOrigin(), Is.Null);
        }

        private static SitemapCacheOriginResolver CreateResolver(string scheme, string host, string[]? domainNames = null, string? applicationUrl = null)
        {
            var httpContext = new DefaultHttpContext();
            httpContext.Request.Scheme = scheme;
            httpContext.Request.Host = new HostString(host);
            var httpContextAccessor = new Mock<IHttpContextAccessor>();
            httpContextAccessor.Setup(it => it.HttpContext).Returns(httpContext);

            var domains = (domainNames ?? Array.Empty<string>())
                .Select((name, i) => new Domain(i + 1, name, 1000, "en-US", false, i))
                .ToArray();
            var domainCache = new Mock<IDomainCache>();
            domainCache.Setup(it => it.GetAll(false)).Returns(domains);
            var umbracoContext = new Mock<IUmbracoContext>();
            umbracoContext.Setup(it => it.Domains).Returns(domainCache.Object);
            var umbracoContextFactory = new Mock<IUmbracoContextFactory>();
            umbracoContextFactory.Setup(it => it.EnsureUmbracoContext())
                .Returns(() => new UmbracoContextReference(umbracoContext.Object, false, Mock.Of<IUmbracoContextAccessor>()));

            var webRoutingSettings = new Mock<IOptionsMonitor<WebRoutingSettings>>();
            webRoutingSettings.Setup(it => it.CurrentValue).Returns(new WebRoutingSettings { UmbracoApplicationUrl = applicationUrl! });

            return new SitemapCacheOriginResolver(httpContextAccessor.Object, umbracoContextFactory.Object, webRoutingSettings.Object);
        }
    }
}
