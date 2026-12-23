using Microsoft.AspNetCore.Http;
using System.Collections.Generic;

// This interface used to be part of the SeoToolkit.Umbraco.RobotsTxt.Core package. It is here so that the sitemap module can
// implement it, and it keeps its namespace so that existing implementations keep working.
namespace SeoToolkit.Umbraco.RobotsTxt.Core.Interfaces
{
    /// <summary>
    /// Provides the absolute urls of the sitemaps that are linked in the robots.txt.
    /// Only registered when there is a module that serves sitemaps.
    /// </summary>
    public interface IRobotsTxtSitemapProvider
    {
        IEnumerable<string> GetSitemapUrls(HttpRequest request);
    }
}
