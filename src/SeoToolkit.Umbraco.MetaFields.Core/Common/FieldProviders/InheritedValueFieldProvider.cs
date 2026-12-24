using System;
using System.Collections.Generic;
using System.Linq;
using Umbraco.Cms.Core.Models.PublishedContent;
using SeoToolkit.Umbraco.MetaFields.Core.Models.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;

namespace SeoToolkit.Umbraco.MetaFields.Core.Common.FieldProviders
{
    public class InheritedValueFieldProvider : IFieldProvider
    {
        private const string InheritedValue = "custom-inheritedValue";

        private readonly IMetaFieldsSettingsService _documentTypeSettingsService;

        public InheritedValueFieldProvider(IMetaFieldsSettingsService documentTypeSettingsService)
        {
            _documentTypeSettingsService = documentTypeSettingsService;
        }

        public IEnumerable<FieldItemViewModel> GetFieldItems()
        {
            return new[] {new FieldItemViewModel("Inherited value", InheritedValue, true)};
        }

        public object HandleFieldItem(FieldsItem fieldsItem, IPublishedContent content, string fieldAlias)
        {
            var documentTypeKey = content.ContentType.Key;
            return GetInheritedValue(documentTypeKey, fieldAlias, new HashSet<Guid> { documentTypeKey });
        }

        private object GetInheritedValue(Guid documentTypeKey, string fieldAlias, HashSet<Guid> visited)
        {
            var inheritance = _documentTypeSettingsService.Get(documentTypeKey)?.Inheritance;

            //If we have already visited this document type, then the inheritance loops.
            if (inheritance is null || !visited.Add(inheritance.Key))
                return null;

            var documentTypeValue = _documentTypeSettingsService.Get(inheritance.Key)?.Get(fieldAlias);
            if (documentTypeValue?.UseInheritedValue is true)
                return GetInheritedValue(inheritance.Key, fieldAlias, visited);

            if (documentTypeValue?.Value is not FieldsModel model || !model.Fields.Any(it => it.Value == InheritedValue))
                return documentTypeValue?.Value;

            //The converter always resolves "Inherited value" from the document type of the content. If we returned it here,
            //it would end up at this same value again and never stop, so replace it with the fields it stands for.
            var inheritedFields = (GetInheritedValue(inheritance.Key, fieldAlias, visited) as FieldsModel)?.Fields ?? Array.Empty<FieldsItem>();
            return new FieldsModel
            {
                Fields = model.Fields.SelectMany(it => it.Value == InheritedValue ? inheritedFields : new[] { it }).ToArray()
            };
        }
    }
}
