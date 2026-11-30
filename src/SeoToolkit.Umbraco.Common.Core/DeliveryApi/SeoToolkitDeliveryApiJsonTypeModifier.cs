using System.Linq;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;
using Umbraco.Cms.Core.Models.DeliveryApi;

namespace SeoToolkit.Umbraco.Common.Core.DeliveryApi
{
    /// <summary>
    /// Endpoints that return a list of content (e.g. <c>/content?fetch=children:/</c>) serialize the items through
    /// <see cref="IApiContentResponse"/>, so <see cref="SeoToolkitContentResponse"/> has to be a known derived type:
    /// <list type="bullet">
    /// <item>Umbraco 17 registers <see cref="ApiContentResponse"/> with <c>FailSerialization</c> for unknown types,
    /// which throws "Runtime type 'SeoToolkitContentResponse' is not supported by polymorphic type".</item>
    /// <item>Umbraco 18 registers no derived types, which serializes the interface only and drops the SeoToolkit data.</item>
    /// </list>
    /// </summary>
    public static class SeoToolkitDeliveryApiJsonTypeModifier
    {
        public static void Modify(JsonTypeInfo typeInfo)
        {
            if (typeInfo.Type != typeof(IApiContentResponse))
            {
                return;
            }

            if (typeInfo.PolymorphismOptions is null)
            {
                typeInfo.PolymorphismOptions = new JsonPolymorphismOptions
                {
                    // Any other implementation keeps serializing the way it did without polymorphism.
                    UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FallBackToNearestAncestor
                };
                typeInfo.PolymorphismOptions.DerivedTypes.Add(new JsonDerivedType(typeof(ApiContentResponse)));
            }

            var derivedTypes = typeInfo.PolymorphismOptions.DerivedTypes;
            if (derivedTypes.Any(it => it.DerivedType == typeof(SeoToolkitContentResponse)))
            {
                return;
            }

            // Follow the existing convention, as discriminated and non-discriminated derived types should not be mixed.
            derivedTypes.Add(derivedTypes.Any(it => it.TypeDiscriminator is not null)
                ? new JsonDerivedType(typeof(SeoToolkitContentResponse), nameof(SeoToolkitContentResponse))
                : new JsonDerivedType(typeof(SeoToolkitContentResponse)));
        }
    }
}
