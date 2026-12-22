using Microsoft.Extensions.Logging;
using Moq;
using Schema.NET;
using SeoToolkit.Umbraco.MetaFields.Core.Collections;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.EditorConverters;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Converters.SeoValueConverters;
using SeoToolkit.Umbraco.MetaFields.Core.Common.SchemaResolvers;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces;
using SeoToolkit.Umbraco.MetaFields.Core.Models.DocumentTypeSettings.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEditor;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEntry.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoField;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;
using SeoToolkit.Umbraco.MetaFields.Core.Services.SchemaEntryService;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Web;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class SchemaSeoValueConverterTests
    {
        private readonly Guid _child = Guid.NewGuid();
        private readonly Guid _parent = Guid.NewGuid();
        private readonly Guid _grandparent = Guid.NewGuid();
        private SchemaResolverCollection _resolvers = null!;
        private Mock<IMetaFieldsSettingsService> _settingsService = null!;

        [SetUp]
        public void SetUp()
        {
            _settingsService = new Mock<IMetaFieldsSettingsService>();
            var mediaConverter = new UmbracoMediaConverter(Mock.Of<IUmbracoContextFactory>());
            _resolvers = new SchemaResolverCollection(() => new ISchemaResolver[]
            {
                new OrganizationSchemaResolver(mediaConverter),
                new PostalAddressSchemaResolver()
            });
        }

        [Test]
        public void Convert_DoesNotLeakAutoRenderDocTypeSchemasIntoNestedProperties()
        {
            var docTypeKey = Guid.NewGuid();
            var organizationId = Guid.NewGuid();
            var referencedAddressId = Guid.NewGuid();
            var autoRenderAddressId = Guid.NewGuid();

            // A postal address the Company's Organization explicitly references on its nested "address" property.
            var referencedAddress = new SchemaEntryDto
            {
                Id = referencedAddressId,
                SchemaAlias = "postalAddress",
                OwnerType = "schemaEntry",
                Properties = new()
                {
                    ["streetAddress"] = new SchemaPropertyValue { Value = "123 Referenced Street" }
                }
            };

            // A document-type postal address set to auto-render. It must render at the top level,
            // but must NOT leak into the Organization's nested address array.
            var autoRenderAddress = new SchemaEntryDto
            {
                Id = autoRenderAddressId,
                SchemaAlias = "postalAddress",
                OwnerType = "documentType",
                OwnerKey = docTypeKey,
                RenderAutomatically = true,
                Properties = new()
                {
                    ["streetAddress"] = new SchemaPropertyValue { Value = "999 Auto-Render Avenue" }
                }
            };

            // The content-level Organization on the Company, whose nested address references referencedAddress.
            var organization = new SchemaEntryDto
            {
                Id = organizationId,
                SchemaAlias = "organization",
                OwnerType = "schemaEntry",
                Properties = new()
                {
                    ["name"] = new SchemaPropertyValue { Value = "Test Company" },
                    ["address"] = new SchemaPropertyValue { Value = new[] { referencedAddressId } }
                }
            };

            var entriesById = new Dictionary<Guid, SchemaEntryDto>
            {
                [organizationId] = organization,
                [referencedAddressId] = referencedAddress,
                [autoRenderAddressId] = autoRenderAddress
            };

            var schemaEntryService = new Mock<ISchemaEntryService>();
            schemaEntryService.Setup(x => x.GetByIds(It.IsAny<IEnumerable<Guid>>()))
                .Returns((IEnumerable<Guid> ids) => ids
                    .Where(entriesById.ContainsKey)
                    .Select(id => entriesById[id])
                    .ToList());
            schemaEntryService.Setup(x => x.GetAll("documentType", docTypeKey))
                .Returns(new[] { autoRenderAddress });

            var contentType = new Mock<IPublishedContentType>();
            contentType.Setup(x => x.Key).Returns(docTypeKey);
            var content = new Mock<IPublishedContent>();
            content.Setup(x => x.ContentType).Returns(contentType.Object);

            var converter = new SchemaSeoValueConverter(_resolvers, schemaEntryService.Object, Mock.Of<IBreadcrumbSchemaProvider>(), Mock.Of<IMetaFieldsSettingsService>(), Mock.Of<ILogger<SchemaSeoValueConverter>>());

            var result = (IThing[])converter.Convert(new[] { organizationId }, content.Object, "schema");

            // The Organization's nested address array must contain ONLY the referenced address,
            // not the auto-rendering document-type address.
            var organizationSchema = result.OfType<Organization>().Single();
            var organizationJson = organizationSchema.ToString();
            Assert.That(organizationJson, Does.Contain("123 Referenced Street"));
            Assert.That(organizationJson, Does.Not.Contain("999 Auto-Render Avenue"));

            // Auto-render still works: the document-type address renders as its own top-level schema.
            var topLevelAddresses = result.OfType<PostalAddress>().ToList();
            Assert.That(topLevelAddresses, Has.Count.EqualTo(1));
            Assert.That(topLevelAddresses[0].ToString(), Does.Contain("999 Auto-Render Avenue"));
        }

        [Test]
        public void Convert_ResolvesReferencesAndInlineTokensOnSchemaProperties()
        {
            var organizationId = Guid.NewGuid();
            var organization = new SchemaEntryDto
            {
                Id = organizationId,
                SchemaAlias = "organization",
                OwnerType = "schemaEntry",
                Properties = new()
                {
                    // A plain reference to the page it renders on.
                    ["name"] = new SchemaPropertyValue { IsReference = true, ReferenceKey = "[PageName]" },
                    // A reference to a text property on that page.
                    ["email"] = new SchemaPropertyValue { IsReference = true, ReferenceKey = "[Property:contactEmail]" },
                    // Authored text that mixes in both kinds of token.
                    ["description"] = new SchemaPropertyValue { Value = "Welcome to {pageName}, {contactEmail}" }
                }
            };

            var schemaEntryService = new Mock<ISchemaEntryService>();
            schemaEntryService.Setup(x => x.GetByIds(It.IsAny<IEnumerable<Guid>>()))
                .Returns(new[] { organization });

            var content = new Mock<IPublishedContent>();
            content.Setup(x => x.Name).Returns("Contact");
            var emailProperty = new Mock<IPublishedProperty>();
            emailProperty.Setup(x => x.GetValue(null, null)).Returns("info@example.com");
            content.Setup(x => x.GetProperty("contactEmail")).Returns(emailProperty.Object);

            var converter = new SchemaSeoValueConverter(_resolvers, schemaEntryService.Object, Mock.Of<IBreadcrumbSchemaProvider>(), Mock.Of<IMetaFieldsSettingsService>(), Mock.Of<ILogger<SchemaSeoValueConverter>>());

            var result = (IThing[])converter.Convert(new[] { organizationId }, content.Object, "schema");

            var organizationJson = result.OfType<Organization>().Single().ToString();
            Assert.Multiple(() =>
            {
                Assert.That(organizationJson, Does.Contain("\"name\":\"Contact\""));
                Assert.That(organizationJson, Does.Contain("\"email\":\"info@example.com\""));
                Assert.That(organizationJson, Does.Contain("\"description\":\"Welcome to Contact, info@example.com\""));
            });
        }

        [Test]
        public void Convert_AppendsTheBreadcrumbSchemaAfterTheConfiguredSchemas()
        {
            var organizationId = Guid.NewGuid();
            var schemaEntryService = new Mock<ISchemaEntryService>();
            schemaEntryService.Setup(x => x.GetByIds(It.IsAny<IEnumerable<Guid>>()))
                .Returns(new[] { new SchemaEntryDto { Id = organizationId, SchemaAlias = "organization", Properties = new() } });

            var content = Mock.Of<IPublishedContent>();
            var breadcrumb = new BreadcrumbList();
            var breadcrumbProvider = new Mock<IBreadcrumbSchemaProvider>();
            breadcrumbProvider.Setup(x => x.Get(content)).Returns(breadcrumb);

            var converter = new SchemaSeoValueConverter(_resolvers, schemaEntryService.Object, breadcrumbProvider.Object, Mock.Of<IMetaFieldsSettingsService>(), Mock.Of<ILogger<SchemaSeoValueConverter>>());

            var result = (IThing[])converter.Convert(new[] { organizationId }, content, "schema");

            Assert.That(result, Has.Length.EqualTo(2));
            Assert.That(result[0], Is.InstanceOf<Organization>());
            Assert.That(result[1], Is.SameAs(breadcrumb));
        }

        [Test]
        public void Convert_UsesOwnDocTypeSchemas_WhenTheSchemaFieldIsNotInherited()
        {
            AddDocType(_child, inheritsFrom: _parent, useInheritedValue: false);
            AddDocType(_parent);

            Assert.That(RenderedNames(_child), Is.EqualTo(new[] { "Child" }));
        }

        [Test]
        public void Convert_UsesOnlyTheParentDocTypeSchemas_WhenTheSchemaFieldIsInherited()
        {
            AddDocType(_child, inheritsFrom: _parent);
            AddDocType(_parent);

            // The child's own schemas stay in the database, but must not render while it inherits.
            Assert.That(RenderedNames(_child), Is.EqualTo(new[] { "Parent" }));
        }

        [Test]
        public void Convert_FollowsMultipleLevelsOfInheritance()
        {
            AddDocType(_child, inheritsFrom: _parent);
            AddDocType(_parent, inheritsFrom: _grandparent);
            AddDocType(_grandparent);

            Assert.That(RenderedNames(_child), Is.EqualTo(new[] { "Grandparent" }));
        }

        [Test]
        public void Convert_UsesOwnDocTypeSchemas_WhenTheInheritedDocTypeNoLongerExists()
        {
            AddDocType(_child, inheritsFrom: null, useInheritedValue: true);

            Assert.That(RenderedNames(_child), Is.EqualTo(new[] { "Child" }));
        }

        [Test]
        public void Convert_RendersNoDocTypeSchemas_WhenTheInheritanceLoops()
        {
            AddDocType(_child, inheritsFrom: _parent);
            AddDocType(_parent, inheritsFrom: _child);

            Assert.That(RenderedNames(_child), Is.Empty);
        }

        private void AddDocType(Guid key, Guid? inheritsFrom = null, bool? useInheritedValue = null)
        {
            var settings = new DocumentTypeSettingsDto
            {
                Inheritance = inheritsFrom is null ? null : Mock.Of<IContentType>(x => x.Key == inheritsFrom.Value)
            };
            settings.Fields[new SeoSchemaField()] = new DocumentTypeValueDto { UseInheritedValue = useInheritedValue ?? inheritsFrom.HasValue };
            _settingsService.Setup(x => x.Get(key)).Returns(settings);
        }

        private string[] RenderedNames(Guid docTypeKey)
        {
            var schemaEntryService = new Mock<ISchemaEntryService>();
            foreach (var (key, name) in new[] { (_child, "Child"), (_parent, "Parent"), (_grandparent, "Grandparent") })
            {
                schemaEntryService.Setup(x => x.GetAll("documentType", key)).Returns(new[]
                {
                    new SchemaEntryDto
                    {
                        Id = Guid.NewGuid(),
                        SchemaAlias = "organization",
                        Properties = new() { ["name"] = new SchemaPropertyValue { Value = name } }
                    }
                });
            }

            var contentType = Mock.Of<IPublishedContentType>(x => x.Key == docTypeKey);
            var content = Mock.Of<IPublishedContent>(x => x.ContentType == contentType);
            var converter = new SchemaSeoValueConverter(_resolvers, schemaEntryService.Object, Mock.Of<IBreadcrumbSchemaProvider>(), _settingsService.Object, Mock.Of<ILogger<SchemaSeoValueConverter>>());

            var result = (IThing[])converter.Convert(Array.Empty<Guid>(), content, "schema");
            return result.Cast<Organization>().Select(x => x.Name.Single()).ToArray();
        }
    }
}
