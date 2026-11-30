using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;
using SeoToolkit.Umbraco.Common.Core.DeliveryApi;
using Umbraco.Cms.Core.Models.DeliveryApi;
using Umbraco.Cms.Infrastructure.Serialization;

namespace SeoToolkit.Tests;

public class DeliveryApiSerializationTests
{
    // Same as Umbraco's DeliveryApiJsonTypeResolver (which lives in Umbraco.Cms.Api.Delivery) for the referenced Umbraco version.
    private class UmbracoDeliveryApiJsonTypeResolver : ContentJsonTypeResolverBase
    {
    }

    // Umbraco 17: only ApiContentResponse is a known derived type and unknown types fail serialization.
    private class StrictDeliveryApiJsonTypeResolver : DefaultJsonTypeInfoResolver
    {
        public override JsonTypeInfo GetTypeInfo(Type type, JsonSerializerOptions options)
        {
            var typeInfo = base.GetTypeInfo(type, options);
            if (type == typeof(IApiContentResponse))
            {
                typeInfo.PolymorphismOptions = new JsonPolymorphismOptions
                {
                    UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization
                };
                typeInfo.PolymorphismOptions.DerivedTypes.Add(new JsonDerivedType(typeof(ApiContentResponse)));
            }
            return typeInfo;
        }
    }

    // Umbraco 18: no derived types for IApiContentResponse, so only the interface members are serialized.
    private class NonPolymorphicDeliveryApiJsonTypeResolver : DefaultJsonTypeInfoResolver
    {
    }

    private static IEnumerable<IJsonTypeInfoResolver> Resolvers()
    {
        yield return new UmbracoDeliveryApiJsonTypeResolver();
        yield return new StrictDeliveryApiJsonTypeResolver();
        yield return new NonPolymorphicDeliveryApiJsonTypeResolver();
    }

    private static JsonSerializerOptions CreateOptions(IJsonTypeInfoResolver resolver)
    {
        return new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            TypeInfoResolver = resolver.WithAddedModifier(SeoToolkitDeliveryApiJsonTypeModifier.Modify)
        };
    }

    private static ApiContentRoute CreateRoute() => new("/", new ApiContentStartItem(Guid.NewGuid(), "home"));

    private static IApiContentResponse CreateSeoToolkitResponse()
    {
        return new SeoToolkitContentResponse(
            Guid.NewGuid(),
            "Home",
            "home",
            DateTime.UtcNow,
            DateTime.UtcNow,
            CreateRoute(),
            new Dictionary<string, object?>(),
            new Dictionary<string, IApiContentRoute>(),
            new Dictionary<string, object> { ["metaFields"] = new Dictionary<string, object> { ["title"] = "Hello" } });
    }

    [Test]
    public void SerializingList_WithStrictResolverAndNoModifier_Throws()
    {
        IEnumerable<IApiContentResponse> items = new[] { CreateSeoToolkitResponse() };
        var options = new JsonSerializerOptions { TypeInfoResolver = new StrictDeliveryApiJsonTypeResolver() };

        Assert.Throws<NotSupportedException>(() => JsonSerializer.Serialize(items, options));
    }

    [TestCaseSource(nameof(Resolvers))]
    public void SerializingList_WithModifier_IncludesSeoToolkitData(IJsonTypeInfoResolver resolver)
    {
        IEnumerable<IApiContentResponse> items = new[] { CreateSeoToolkitResponse() };

        var json = JsonSerializer.Serialize(items, CreateOptions(resolver));

        using var document = JsonDocument.Parse(json);
        var item = document.RootElement[0];
        Assert.That(item.GetProperty("name").GetString(), Is.EqualTo("Home"));
        Assert.That(item.GetProperty("seoToolkit").GetProperty("metaFields").GetProperty("title").GetString(), Is.EqualTo("Hello"));
    }

    [TestCaseSource(nameof(Resolvers))]
    public void SerializingList_WithModifier_StillSupportsDefaultApiContentResponse(IJsonTypeInfoResolver resolver)
    {
        IEnumerable<IApiContentResponse> items = new IApiContentResponse[]
        {
            new ApiContentResponse(Guid.NewGuid(), "Plain", "home", DateTime.UtcNow, DateTime.UtcNow, CreateRoute(),
                new Dictionary<string, object?>(), new Dictionary<string, IApiContentRoute>())
        };

        var json = JsonSerializer.Serialize(items, CreateOptions(resolver));

        using var document = JsonDocument.Parse(json);
        Assert.That(document.RootElement[0].GetProperty("name").GetString(), Is.EqualTo("Plain"));
        Assert.That(document.RootElement[0].TryGetProperty("seoToolkit", out _), Is.False);
    }
}
