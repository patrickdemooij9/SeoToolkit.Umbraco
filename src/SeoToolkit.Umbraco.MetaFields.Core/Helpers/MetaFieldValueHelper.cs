using System.Collections.Generic;
using System.Linq;
using Schema.NET;

namespace SeoToolkit.Umbraco.MetaFields.Core.Helpers
{
    public static class MetaFieldValueHelper
    {
        /// <summary>
        /// Turns a meta field's converted value into the text the backoffice API returns as its value.
        /// </summary>
        /// <remarks>
        /// Schema.NET objects serialize to JSON-LD through <c>ToString()</c>, but an array of them does not,
        /// so the schema field would otherwise come back as its type name, <c>Schema.NET.IThing[]</c>.
        /// </remarks>
        public static string ToDisplayValue(object value)
        {
            switch (value)
            {
                case null:
                    return null;
                case string text:
                    return text;
                case string[] texts:
                    return string.Join(", ", texts);
                case IEnumerable<IThing> schemas:
                    var jsonLd = schemas.Where(schema => schema is not null).Select(schema => schema.ToString()).ToArray();
                    return jsonLd.Length == 0 ? null : $"[{string.Join(",", jsonLd)}]";
                default:
                    return value.ToString();
            }
        }
    }
}
