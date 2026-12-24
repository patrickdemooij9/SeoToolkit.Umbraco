using Moq;
using SeoToolkit.Umbraco.Common.Core.Helpers;
using SeoToolkit.Umbraco.MetaFields.Core.Collections;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.SeoValueConverters;
using SeoToolkit.Umbraco.MetaFields.Core.Common.FieldProviders;
using SeoToolkit.Umbraco.MetaFields.Core.Enums;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Models.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Models.DocumentTypeSettings.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoField;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SeoToolkit.Tests
{
    /// <summary>
    /// Covers the "Inherited value" item that can be picked in a document type's list of fields,
    /// converted the same way as when a page renders.
    /// </summary>
    [TestFixture]
    public class InheritedValueFieldProviderTests
    {
        private const string InheritedValue = "custom-inheritedValue";
        private const string PageName = "custom-pageName";

        private readonly Guid _childKey = Guid.NewGuid();
        private readonly Guid _parentKey = Guid.NewGuid();
        private readonly Guid _grandparentKey = Guid.NewGuid();
        private readonly SeoDescriptionField _field = new();
        private Mock<IMetaFieldsSettingsService> _settingsService = null!;

        [SetUp]
        public void SetUp()
        {
            _settingsService = new Mock<IMetaFieldsSettingsService>();
        }

        [Test]
        public void Convert_UsesTheParentValue()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: null, PageName);

            Assert.That(ConvertForChild(InheritedValue), Is.EqualTo("My page"));
        }

        [Test]
        public void Convert_UsesTheGrandparentValue_WhenTheParentAlsoPicksInheritedValue()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: _grandparentKey, InheritedValue);
            SetDocType(_grandparentKey, inheritsFrom: null, PageName);

            Assert.That(ConvertForChild(InheritedValue), Is.EqualTo("My page"));
        }

        [Test]
        public void HandleFieldItem_PutsTheInheritedFieldsInPlaceOfInheritedValue()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: _grandparentKey, "first", InheritedValue, "last");
            SetDocType(_grandparentKey, inheritsFrom: null, "inherited1", "inherited2");
            var content = Mock.Of<IPublishedContent>(x => x.ContentType == Mock.Of<IPublishedContentType>(y => y.Key == _childKey));

            var result = new InheritedValueFieldProvider(_settingsService.Object)
                .HandleFieldItem(new FieldsItem { Value = InheritedValue }, content, _field.Alias) as FieldsModel;

            Assert.That(result!.Fields.Select(it => it.Value), Is.EqualTo(new[] { "first", "inherited1", "inherited2", "last" }));
        }

        [Test]
        public void Convert_ReturnsNull_WhenTheParentPicksInheritedValueWithoutInheriting()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: null, InheritedValue);

            Assert.That(ConvertForChild(InheritedValue), Is.Null);
        }

        [Test]
        public void Convert_ReturnsNull_WhenTheInheritanceLoops_AndEveryTypePicksInheritedValue()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: _childKey, InheritedValue);

            Assert.That(ConvertForChild(InheritedValue), Is.Null);
        }

        [Test]
        public void Convert_ReturnsNull_WhenTheParentsInheritFromEachOther()
        {
            // No fields: these types inherit the whole field instead of picking "Inherited value".
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);
            SetDocType(_parentKey, inheritsFrom: _grandparentKey);
            SetDocType(_grandparentKey, inheritsFrom: _parentKey);

            Assert.That(ConvertForChild(InheritedValue), Is.Null);
        }

        [Test]
        public void Convert_ReturnsNull_WhenTheParentHasNoSettings()
        {
            SetDocType(_childKey, inheritsFrom: _parentKey, InheritedValue);

            Assert.That(ConvertForChild(InheritedValue), Is.Null);
        }

        private void SetDocType(Guid key, Guid? inheritsFrom, params string[] fields)
        {
            var settings = new DocumentTypeSettingsDto
            {
                Inheritance = inheritsFrom is null ? null : Mock.Of<IContentType>(x => x.Key == inheritsFrom.Value)
            };
            settings.Fields[_field] = new DocumentTypeValueDto
            {
                UseInheritedValue = fields.Length == 0,
                Value = CreateModel(fields)
            };
            _settingsService.Setup(s => s.Get(key)).Returns(settings);
        }

        private object ConvertForChild(params string[] fields)
        {
            var contentType = Mock.Of<IPublishedContentType>(x => x.Key == _childKey && x.Id == 1);
            var content = Mock.Of<IPublishedContent>(x => x.ContentType == contentType && x.Name == "My page");
            var fieldProviders = new FieldProviderCollection(() => new IFieldProvider[]
            {
                new PageNameFieldProvider(),
                new InheritedValueFieldProvider(_settingsService.Object)
            });
            FieldSeoValueConverter converter = null!;
            var converters = new SeoConverterCollection(() => new ISeoValueConverter[]
            {
                new TextSeoValueConverter(Mock.Of<ISeoDomainResolver>()),
                converter
            });
            converter = new FieldSeoValueConverter(converters, fieldProviders);

            return converter.Convert(CreateModel(fields), content, _field.Alias);
        }

        private static FieldsModel CreateModel(params string[] fields)
        {
            return new FieldsModel
            {
                Fields = fields.Select(it => new FieldsItem { Name = it, Value = it, Source = FieldSourceType.CustomFieldSource }).ToArray()
            };
        }
    }
}
