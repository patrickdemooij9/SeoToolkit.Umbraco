using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Extensions;
using SeoToolkit.Umbraco.Common.Core.Helpers;
using SeoToolkit.Umbraco.RobotsTxt.Core.Interfaces;
using System;
using System.Collections.Generic;
using System.Linq;
using Umbraco.Cms.Core.Web;

namespace SeoToolkit.Umbraco.Sitemap.Core.Services
{
    public class SitemapUrlProvider : IRobotsTxtSitemapProvider
    {
        private readonly IUmbracoContextFactory _umbracoContextFactory;
        private readonly ISeoDomainResolver _seoDomainResolver;

        public SitemapUrlProvider(IUmbracoContextFactory umbracoContextFactory, ISeoDomainResolver seoDomainResolver)
        {
            _umbracoContextFactory = umbracoContextFactory;
            _seoDomainResolver = seoDomainResolver;
        }

        public IEnumerable<string> GetSitemapUrls(HttpRequest request)
        {
            using var ctx = _umbracoContextFactory.EnsureUmbracoContext();
            var domains = ctx.UmbracoContext.Domains.GetAll(includeWildcards: false).ToArray();

            var seoDomain = _seoDomainResolver.ResolveDomain();
            if (seoDomain != null)
            {
                domains = domains.Where(it => seoDomain.DomainIds.Contains(it.Id)).ToArray();
            }
            
            var baseUri = new Uri(request.GetEncodedUrl());
            if (domains.Length == 0)
            {
                var url = $"{baseUri.GetLeftPart(UriPartial.Authority).TrimEnd('/')}/sitemap.xml";
                yield return BaseUrlHelper.ApplyBaseUrl(url, seoDomain?.BaseUrl);
            }
            else
            {
                foreach (var domain in domains)
                {
                    var url = domain.Name.StartsWith('/') ? new Uri(baseUri, domain.Name).ToString() : domain.Name;
                    if (!url.StartsWith("http"))
                    {
                        url = $"https://{url}";
                    }
                    url = $"{url.TrimEnd('/')}/sitemap.xml";
                    yield return BaseUrlHelper.ApplyBaseUrl(url, seoDomain?.BaseUrl);
                }
            }
        }
    }
}
