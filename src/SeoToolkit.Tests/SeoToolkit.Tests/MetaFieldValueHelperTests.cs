using System.Linq;
using System.Text.Json;
using Schema.NET;
using SeoToolkit.Umbraco.MetaFields.Core.Helpers;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class MetaFieldValueHelperTests
    {
        [Test]
        public void ToDisplayValue_Schemas_ReturnsJsonLdArray()
        {
            IThing[] schemas =
            [
                new Organization { Name = "Gio Coffee" },
                null,
                new BreadcrumbList { ItemListElement = new ListItem { Position = 1, Name = "Home" } },
            ];

            var value = MetaFieldValueHelper.ToDisplayValue(schemas);

            using var json = JsonDocument.Parse(value);
            var types = json.RootElement.EnumerateArray().Select(it => it.GetProperty("@type").GetString()).ToArray();
            Assert.That(types, Is.EqualTo(new[] { "Organization", "BreadcrumbList" }));
            Assert.That(json.RootElement[0].GetProperty("name").GetString(), Is.EqualTo("Gio Coffee"));
        }

        [Test]
        public void ToDisplayValue_NoSchemas_ReturnsNull()
        {
            Assert.That(MetaFieldValueHelper.ToDisplayValue(System.Array.Empty<IThing>()), Is.Null);
        }

        [Test]
        public void ToDisplayValue_StringArray_JoinsWithCommas()
        {
            Assert.That(MetaFieldValueHelper.ToDisplayValue(new[] { "coffee", "roasting" }), Is.EqualTo("coffee, roasting"));
        }

        [TestCase(null, null)]
        [TestCase("Home", "Home")]
        [TestCase(42, "42")]
        public void ToDisplayValue_OtherValues_UsesToString(object value, string expected)
        {
            Assert.That(MetaFieldValueHelper.ToDisplayValue(value), Is.EqualTo(expected));
        }
    }
}
