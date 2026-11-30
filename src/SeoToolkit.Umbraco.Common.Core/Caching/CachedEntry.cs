namespace SeoToolkit.Umbraco.Common.Core.Caching
{
    /// <summary>
    /// Wraps a value for the runtime cache, which doesn't store null: caching a wrapped null remembers a miss,
    /// so a value that doesn't exist isn't looked up again on every request.
    /// </summary>
    public sealed record CachedEntry<T>(T? Value);
}
