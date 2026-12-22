using Microsoft.AspNetCore.Mvc;
using Moq;
using SeoToolkit.Umbraco.MetaFields.Core.Collections;
using SeoToolkit.Umbraco.MetaFields.Core.Common.SchemaResolvers;
using SeoToolkit.Umbraco.MetaFields.Core.Controllers;
using SeoToolkit.Umbraco.MetaFields.Core.Models.DocumentTypeSettings.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEntry.Business;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SchemaEntry.ViewModels;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoField;
using SeoToolkit.Umbraco.MetaFields.Core.Services.DocumentTypeSettings;
using SeoToolkit.Umbraco.MetaFields.Core.Services.SchemaEntryService;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Web;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class SchemaControllerTests
    {
        [TestCase(true, "Parent")]
        [TestCase(false, "Child")]
        public void GetReusableEntries_FollowsTheInheritanceOfTheDocumentType(bool useInheritedValue, string expected)
        {
            var childKey = Guid.NewGuid();
            var parentKey = Guid.NewGuid();

            var childSettings = new DocumentTypeSettingsDto { Inheritance = Mock.Of<IContentType>(x => x.Key == parentKey) };
            childSettings.Fields[new SeoSchemaField()] = new DocumentTypeValueDto { UseInheritedValue = useInheritedValue };
            var settingsService = Mock.Of<IMetaFieldsSettingsService>(x => x.Get(childKey) == childSettings);

            var entryService = new Mock<ISchemaEntryService>();
            entryService.Setup(x => x.GetAll("documentType", childKey)).Returns(new[] { new SchemaEntryDto { SchemaAlias = "organization", DisplayName = "Child" } });
            entryService.Setup(x => x.GetAll("documentType", parentKey)).Returns(new[] { new SchemaEntryDto { SchemaAlias = "organization", DisplayName = "Parent" } });

            var controller = new SchemaController(
                new SchemaResolverCollection(() => Array.Empty<ISchemaResolver>()),
                entryService.Object,
                Mock.Of<IUmbracoContextFactory>(),
                Mock.Of<IContentTypeService>(),
                settingsService);

            var result = (OkObjectResult)controller.GetReusableEntries("documentType", childKey);

            Assert.That(((SchemaEntryViewModel[])result.Value!).Select(x => x.DisplayName), Is.EqualTo(new[] { expected }));
        }
    }
}
