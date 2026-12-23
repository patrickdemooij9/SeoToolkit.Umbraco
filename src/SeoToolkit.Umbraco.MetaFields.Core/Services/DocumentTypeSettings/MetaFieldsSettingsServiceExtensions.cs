using System;
using System.Collections.Generic;

namespace SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings
{
    public static class MetaFieldsSettingsServiceExtensions
    {
        /// <summary>
        /// Gets the value of the given field for a document type. When the document type inherits the field,
        /// this follows the "Inherit from" chain to the document type that supplies the value.
        /// Returns <c>null</c> when the chain loops, because then no document type supplies the value.
        /// </summary>
        public static object GetFieldValue(this IMetaFieldsSettingsService settingsService, Guid contentTypeKey, string fieldAlias)
        {
            var visited = new HashSet<Guid>();
            var currentKey = contentTypeKey;
            while (visited.Add(currentKey))
            {
                var settings = settingsService.Get(currentKey);
                var field = settings?.Get(fieldAlias);
                if (settings?.Inheritance is null || field?.UseInheritedValue is not true)
                    return field?.Value;

                currentKey = settings.Inheritance.Key;
            }

            return null;
        }
    }
}
