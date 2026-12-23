using Microsoft.Extensions.Logging;
using Schema.NET;
using SeoToolkit.Umbraco.MetaFields.Core.Collections;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.EditorConverters;
using SeoToolkit.Umbraco.MetaFields.Core.Common.SchemaResolvers;
using SeoToolkit.Umbraco.MetaFields.Core.Constants;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEditor;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEntry.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;
using SeoToolkit.Umbraco.MetaFields.Core.Services.SchemaEntryService;
using System;
using System.Collections.Generic;
using System.Linq;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Extensions;

namespace SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.SeoValueConverters
{
    public class SchemaSeoValueConverter : ISeoValueConverter
    {
        private readonly SchemaResolverCollection _schemaResolvers;
        private readonly ISchemaEntryService _schemaEntryService;
        private readonly IBreadcrumbSchemaProvider _breadcrumbSchemaProvider;
        private readonly IMetaFieldsSettingsService _metaFieldsSettingsService;
        private readonly ILogger<SchemaSeoValueConverter> _logger;

        public SchemaSeoValueConverter(SchemaResolverCollection schemaResolvers, ISchemaEntryService schemaEntryService, IBreadcrumbSchemaProvider breadcrumbSchemaProvider, IMetaFieldsSettingsService metaFieldsSettingsService, ILogger<SchemaSeoValueConverter> logger)
        {
            _schemaResolvers = schemaResolvers;
            _schemaEntryService = schemaEntryService;
            _breadcrumbSchemaProvider = breadcrumbSchemaProvider;
            _metaFieldsSettingsService = metaFieldsSettingsService;
            _logger = logger;
        }

        public Type FromValue => typeof(Guid[]);
        public Type ToValue => typeof(IThing[]);

        public object Convert(object value, IPublishedContent currentContent, string fieldAlias)
        {
            // Resolve the entries referenced by the field value.
            IEnumerable<SchemaEntryDto> allEntries = ResolveEntries(value);

            if (currentContent?.ContentType?.Key is Guid docTypeKey)
            {
                // Use the schemas listed on the document type (or the one it inherits from), not all the schemas it
                // owns: a schema that is removed from the list still exists, because content can reference it.
                // Listed schemas that are disabled for rendering are only there to be referenced on content level.
                // That setting means "on every page" for a website schema, so it doesn't hide one that is listed here.
                var docTypeEntries = ResolveEntries(_metaFieldsSettingsService.GetFieldValue(docTypeKey, fieldAlias))
                    .Where(entry => entry.RenderAutomatically || entry.OwnerType == SchemaOwnerTypeConstants.Website);
                allEntries = docTypeEntries.Concat(allEntries);
            }

            // Website-wide schemas marked for rendering are added to every page.
            var websiteEntries = _schemaEntryService
                .GetAll(SchemaOwnerTypeConstants.Website, SchemaOwnerTypeConstants.WebsiteOwnerKey)
                .Where(entry => entry.RenderAutomatically);
            allEntries = websiteEntries.Concat(allEntries);

            // An entry can be reached through more than one path (e.g. a website schema that is
            // also explicitly referenced on the page); only render each distinct entry once.
            allEntries = allEntries.DistinctBy(entry => entry.Id);

            var schemas = ConvertEntries(allEntries, currentContent, 0);

            var breadcrumb = GetBreadcrumb(currentContent);
            return breadcrumb is null ? schemas : [.. schemas, breadcrumb];
        }

        private IThing GetBreadcrumb(IPublishedContent currentContent)
        {
            try
            {
                return _breadcrumbSchemaProvider.Get(currentContent);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Something went wrong while generating the breadcrumb schema");
                return null;
            }
        }

        /// <summary>
        /// Resolves a nested schema-editor property value. Unlike <see cref="Convert"/>, this
        /// only resolves the explicitly referenced entries and never concatenates the
        /// auto-rendering document type schemas.
        /// </summary>
        private IThing[] ConvertNested(object value, IPublishedContent currentContent, int level)
            => ConvertEntries(ResolveEntries(value), currentContent, level);

        private IEnumerable<SchemaEntryDto> ResolveEntries(object value)
        {
            var guids = value is Guid[] arr ? arr : Array.Empty<Guid>();

            return guids.Length > 0
                ? _schemaEntryService.GetByIds(guids)
                : Enumerable.Empty<SchemaEntryDto>();
        }

        private IThing[] ConvertEntries(IEnumerable<SchemaEntryDto> entries, IPublishedContent currentContent, int level)
        {
            var schemas = new List<IThing>();

            foreach (var entry in entries)
            {
                if (entry?.SchemaAlias is null)
                    continue;

                var resolver = _schemaResolvers.FirstOrDefault(it => it.Alias.Equals(entry.SchemaAlias, StringComparison.OrdinalIgnoreCase));
                if (resolver is null)
                    continue;

                var values = resolver.Properties.ToDictionary(
                    keySelector: property => property.Alias,
                    elementSelector: property => ResolveValue(entry.Properties, property, currentContent, level + 1));

                try
                {
                    var resolvedSchema = resolver.ToSchema(values);
                    if (resolvedSchema != null)
                        schemas.Add(resolvedSchema);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Something went wrong while converting schema {alias}", entry.SchemaAlias);
                }
            }

            return schemas.ToArray();
        }

        private object ResolveValue(Dictionary<string, SchemaPropertyValue> properties, SchemaProperty propertyDef, IPublishedContent currentContent, int level)
        {
            if (level > 10) return null; //Most likely an infinite loop somewhere

            if (properties is null || properties.TryGetValue(propertyDef.Alias, out var property) == false || property is null)
                return null;

            if (property.IsReference)
                return SchemaReferenceResolver.ResolveReference(property.ReferenceKey, currentContent);

            if (propertyDef.ValueConverter != null)
            {
                var obj = propertyDef.ValueConverter.ConvertDatabaseToObject(property.Value);
                if (obj is IPublishedContent content)
                    return content.Url(mode: UrlMode.Absolute);
                if (propertyDef.ValueConverter is SchemaEditorValueConverter)
                {
                    return ConvertNested(obj, currentContent, level);
                }
                return ResolveTokens(obj, propertyDef, currentContent);
            }

            return ResolveTokens(property.Value, propertyDef, currentContent);
        }

        private static object ResolveTokens(object value, SchemaProperty propertyDef, IPublishedContent currentContent)
            => propertyDef.AllowReference && value is string text
                ? SchemaReferenceResolver.ResolveTokens(text, currentContent)
                : value;
    }
}
