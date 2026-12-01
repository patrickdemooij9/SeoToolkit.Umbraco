namespace SeoToolkit.Umbraco.Sitemap.Core.Interfaces
{
    /// <summary>
    /// Decides whether the sitemap items of the current request may be cached, and under which origin.
    /// </summary>
    public interface ISitemapCacheOriginResolver
    {
        /// <summary>
        /// Returns the origin (scheme, host and port) of the current request when it is a known host of the website, for example "https://example.com".
        /// Returns null when the request is on an unknown host, or there is no request. The items are then not cached.
        /// </summary>
        string? GetCacheOrigin();
    }
}
