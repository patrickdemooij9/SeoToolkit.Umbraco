using Moq;
using SeoToolkit.Umbraco.MetaFields.Core.Common.Api;
using SeoToolkit.Umbraco.MetaFields.Core.Interfaces.Services;
using SeoToolkit.Umbraco.MetaFields.Core.Models.SeoService;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SeoToolkit.Tests;

public class MetaFieldsApiHandlerTests
{
    [Test]
    public void GetData_WhenMetaFieldsDisabledForDocumentType_ReturnsNull()
    {
        var metaFieldsService = new Mock<IMetaFieldsService>();
        metaFieldsService.Setup(it => it.Get(It.IsAny<IPublishedContent>(), true)).Returns((MetaTagsModel)null!);

        var handler = new MetaFieldsApiHandler(metaFieldsService.Object);

        Assert.That(handler.GetData(Mock.Of<IPublishedContent>()), Is.Null);
    }
}
