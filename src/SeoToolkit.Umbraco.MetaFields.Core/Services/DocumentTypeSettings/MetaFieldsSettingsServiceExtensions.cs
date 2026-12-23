using System;
using System.Collections.Generic;

namespace SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings
{
    public static class MetaFieldsSettingsServiceExtensions
    {
        /// <summary>
        /// Follows the "Inherit from" chain of a document type to find the document type that supplies
        /// the value of the given field. This is the document type itself when it doesn't inherit the field.
        /// Returns <c>null</c> when the chain loops, because then no document type supplies the value.
        /// </summary>
        public static Guid? GetFieldSourceKey(this IMetaFieldsSettingsService settingsService, Guid contentTypeKey, string fieldAlias)
        {
            var visited = new HashSet<Guid>();
            var currentKey = contentTypeKey;
            while (visited.Add(currentKey))
            {
                var settings = settingsService.Get(currentKey);
                if (settings?.Inheritance is null || settings.Get(fieldAlias)?.UseInheritedValue is not true)
                    return currentKey;

                currentKey = settings.Inheritance.Key;
            }

            return null;
        }
    }
}
