using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using SeoToolkit.Umbraco.Common.Core.Helpers;
using SeoToolkit.Umbraco.Common.Core.Models.Config;
using SeoToolkit.Umbraco.Common.Core.Repositories.SeoSettingsRepository;
using SeoToolkit.Umbraco.Common.Core.Services.SeoSettingsService;
using SeoToolkit.Umbraco.Common.Core.Services.SettingsService;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Core.Sync;
using SeoToolkit.Umbraco.MetaFields.Core.Collections;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.SeoValueConverters;
using SeoToolkit.Umbraco.MetaFields.Core.Common.FieldProviders;
using SeoToolkit.Umbraco.MetaFields.Core.Constants;
using SeoToolkit.Umbraco.MetaFields.Core.Enums;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.SeoField;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.Services;
using SeoToolkit.Umbraco.MetaFields.Core.Models.Converters;
using SeoToolkit.Umbraco.MetaFields.Core.Models.DocumentTypeSettings.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoField;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoFieldSuggestions;
using SeoToolkit.Umbraco.MetaFields.Core.Providers;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Logging;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Services;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class DefaultMetaTagsProviderTests
    {
        private static readonly string LongDescription =
            "This course teaches the essentials of bookkeeping for small businesses across Australia. " +
            "You will learn how to reconcile accounts, prepare BAS statements and run payroll with confidence.";

        private readonly Guid _contentKey = Guid.NewGuid();
        private readonly Guid _contentTypeKey = Guid.NewGuid();
        private Mock<IMetaFieldsValueService> _valueService = null!;
        private Mock<IMetaFieldsSettingsService> _settingsService = null!;
        private SeoDescriptionField _descriptionField = null!;

        [SetUp]
        public void SetUp()
        {
            _valueService = new Mock<IMetaFieldsValueService>();
            _descriptionField = new SeoDescriptionField();
            _settingsService = new Mock<IMetaFieldsSettingsService>();
            SetDocTypeDescription(_contentTypeKey, LongDescription);
        }

        [Test]
        public void Get_LeavesFallbackDescriptionUncutByDefault()
        {
            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription), Is.EqualTo(LongDescription));
        }

        [Test]
        public void Get_TruncatesFallbackDescription_WhenEnabled()
        {
            EnableTruncateFallbackValue();

            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription),
                Is.EqualTo("This course teaches the essentials of bookkeeping for small businesses across Australia."));
        }

        [Test]
        public void Get_LeavesEditorDescriptionUncut_WhenEnabled()
        {
            EnableTruncateFallbackValue();
            _valueService.Setup(s => s.GetUserValues(_contentKey, It.IsAny<string>()))
                .Returns(new Dictionary<string, object> { { SeoFieldAliasConstants.MetaDescription, LongDescription } });

            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription), Is.EqualTo(LongDescription));
        }

        [Test]
        public void Get_ReturnsNull_WhenDocumentTypeNoLongerExists()
        {
            // The published cache can still return content whose document type was just deleted,
            // for example while the backoffice editor is open. SEO is then treated as disabled.
            var seoSettingsService = new SeoSettingsService(
                Mock.Of<IContentTypeService>(),
                Mock.Of<ISeoSettingsRepository>(),
                AppCaches.NoCache,
                new DistributedCache(Mock.Of<IServerMessenger>(), new CacheRefresherCollection(() => Array.Empty<ICacheRefresher>())),
                Mock.Of<ISettingsService<GlobalConfig>>(),
                Mock.Of<IEventAggregator>());
            var provider = CreateProvider(contentTypeService: Mock.Of<IContentTypeService>(), seoSettingsService: seoSettingsService);

            Assert.That(provider.Get(CreateContent(), true), Is.Null);
        }

        [Test]
        public void Get_FollowsMultipleLevelsOfInheritance()
        {
            var parentKey = Guid.NewGuid();
            var grandparentKey = Guid.NewGuid();
            SetDocTypeDescription(_contentTypeKey, "Child", inheritsFrom: parentKey);
            SetDocTypeDescription(parentKey, "Parent", inheritsFrom: grandparentKey);
            SetDocTypeDescription(grandparentKey, "Grandparent");

            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription), Is.EqualTo("Grandparent"));
        }

        [TestCase(true)]
        [TestCase(false)]
        public void Get_LeavesTheFieldEmpty_WhenTheInheritanceLoops(bool loopIncludesContentType)
        {
            var parentKey = Guid.NewGuid();
            var grandparentKey = Guid.NewGuid();
            SetDocTypeDescription(_contentTypeKey, "Child", inheritsFrom: parentKey);
            SetDocTypeDescription(parentKey, "Parent", inheritsFrom: grandparentKey);
            SetDocTypeDescription(grandparentKey, "Grandparent", inheritsFrom: loopIncludesContentType ? _contentTypeKey : parentKey);

            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription), Is.Null.Or.Empty);
        }

        [Test]
        public void Get_LeavesTheFieldEmpty_WhenTheInheritedFieldsEndInInheritedValue()
        {
            // https://github.com/patrickdemooij9/SeoToolkit.Umbraco/issues/599
            // The content has no name, so the converter moves on to "Inherited value", which has nothing above it.
            var parentKey = Guid.NewGuid();
            SetDocTypeDescription(_contentTypeKey, null, inheritsFrom: parentKey);
            SetDocTypeDescription(parentKey, new FieldsModel
            {
                Fields = new[]
                {
                    new FieldsItem { Value = "custom-pageName", Source = FieldSourceType.CustomFieldSource },
                    new FieldsItem { Value = "custom-inheritedValue", Source = FieldSourceType.CustomFieldSource }
                }
            });

            var metaTags = CreateProvider().Get(CreateContent(), true);

            Assert.That(metaTags.GetValue<string>(SeoFieldAliasConstants.MetaDescription), Is.Null.Or.Empty);
        }

        private void SetDocTypeDescription(Guid documentTypeKey, object? description, Guid? inheritsFrom = null)
        {
            var settings = new DocumentTypeSettingsDto
            {
                Inheritance = inheritsFrom is null ? null : Mock.Of<IContentType>(x => x.Key == inheritsFrom.Value)
            };
            settings.Fields[_descriptionField] = new DocumentTypeValueDto
            {
                UseInheritedValue = inheritsFrom is not null,
                Value = description
            };
            _settingsService.Setup(s => s.Get(documentTypeKey)).Returns(settings);
        }

        private void EnableTruncateFallbackValue()
        {
            _descriptionField.Suggestions.OfType<SeoFieldMaxLengthSuggestion>().First().TruncateFallbackValue = true;
        }

        private DefaultMetaTagsProvider CreateProvider(IContentTypeService? contentTypeService = null, ISeoSettingsService? seoSettingsService = null)
        {
            var contentType = new Mock<IContentType>();
            if (contentTypeService is null)
            {
                var contentTypeServiceMock = new Mock<IContentTypeService>();
                contentTypeServiceMock.Setup(s => s.Get(_contentTypeKey)).Returns(contentType.Object);
                contentTypeService = contentTypeServiceMock.Object;
            }

            if (seoSettingsService is null)
            {
                var seoSettingsServiceMock = new Mock<ISeoSettingsService>();
                seoSettingsServiceMock.Setup(s => s.IsEnabled(contentType.Object)).Returns(true);
                seoSettingsService = seoSettingsServiceMock.Object;
            }

            var fieldProviders = new FieldProviderCollection(() => new IFieldProvider[]
            {
                new PageNameFieldProvider(),
                new InheritedValueFieldProvider(_settingsService.Object)
            });
            FieldSeoValueConverter fieldConverter = null!;
            var converters = new SeoConverterCollection(() => new ISeoValueConverter[]
            {
                new TextSeoValueConverter(Mock.Of<ISeoDomainResolver>()),
                fieldConverter
            });
            fieldConverter = new FieldSeoValueConverter(converters, fieldProviders);

            return new DefaultMetaTagsProvider(
                _settingsService.Object,
                new SeoFieldCollection(() => new ISeoField[] { _descriptionField }),
                _valueService.Object,
                converters,
                NullLogger<DefaultMetaTagsProvider>.Instance,
                Mock.Of<IProfiler>(),
                seoSettingsService,
                contentTypeService,
                Mock.Of<IEventAggregator>());
        }

        private IPublishedContent CreateContent()
        {
            var contentType = new Mock<IPublishedContentType>();
            contentType.Setup(t => t.Key).Returns(_contentTypeKey);
            contentType.Setup(t => t.Id).Returns(1);

            var content = new Mock<IPublishedContent>();
            content.Setup(c => c.Key).Returns(_contentKey);
            content.Setup(c => c.ContentType).Returns(contentType.Object);
            return content.Object;
        }
    }
}
