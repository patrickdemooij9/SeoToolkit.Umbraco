using Microsoft.AspNetCore.Http;
using Moq;
using SeoToolkit.Umbraco.Common.Core.Helpers;
using SeoToolkit.Umbraco.Common.Core.Services.SeoKeyValueService;
using SeoToolkit.Umbraco.RobotsTxt.Core.Common.SeoSettings;
using SeoToolkit.Umbraco.RobotsTxt.Core.Interfaces;
using SeoToolkit.Umbraco.RobotsTxt.Core.Models.Business;
using SeoToolkit.Umbraco.RobotsTxt.Core.Services;
using Umbraco.Cms.Core.Events;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class RobotsTxtServiceTests
    {
        private const string Content = "User-agent: *";

        [Test]
        public void GetContentWithSitemaps_SettingEnabled_AddsTheSitemaps()
        {
            var content = GetContentWithSitemaps("true", CreateSitemapProvider());

            Assert.That(content, Is.EqualTo("User-agent: *\nSitemap: https://example.com/sitemap.xml\nSitemap: https://example.com/en/sitemap.xml\n"));
        }

        [TestCase("false")]
        [TestCase(null)]
        public void GetContentWithSitemaps_SettingNotEnabled_OnlyReturnsTheContent(string? settingValue)
        {
            Assert.That(GetContentWithSitemaps(settingValue, CreateSitemapProvider()), Is.EqualTo(Content));
        }

        [Test]
        public void GetContentWithSitemaps_WithoutSitemapModule_OnlyReturnsTheContent()
        {
            Assert.That(GetContentWithSitemaps("true", null), Is.EqualTo(Content));
        }

        private static string GetContentWithSitemaps(string? settingValue, IRobotsTxtSitemapProvider? sitemapProvider)
        {
            var repository = new Mock<IRobotsTxtRepository>();
            repository.Setup(it => it.GetAll()).Returns(new[] { new RobotsTxtModel { Content = Content } });
            var keyValueService = new Mock<ISeoKeyValueService>();
            keyValueService.Setup(it => it.GetValue(AutomaticSitemapInRobotsTxtSeoSetting.SettingKey)).Returns(settingValue);

            var service = new RobotsTxtService(repository.Object, Mock.Of<IRobotsTxtValidator>(), Mock.Of<ISeoDomainResolver>(),
                Mock.Of<IEventAggregator>(), keyValueService.Object, sitemapProvider);

            var request = new DefaultHttpContext().Request;
            request.Scheme = "https";
            request.Host = new HostString("example.com");
            request.Path = "/robots.txt";
            return service.GetContentWithSitemaps(request);
        }

        private static IRobotsTxtSitemapProvider CreateSitemapProvider()
        {
            var sitemapUrls = new[] { "https://example.com/sitemap.xml", "https://example.com/en/sitemap.xml" };
            return Mock.Of<IRobotsTxtSitemapProvider>(it => it.GetSitemapUrls(It.IsAny<HttpRequest>()) == sitemapUrls);
        }
    }
}
