using Microsoft.Extensions.Options;
using Moq;
using SeoToolkit.Umbraco.Common.Core.Models.Config;
using SeoToolkit.Umbraco.Common.Core.Repositories.SeoKeyValueRepository;
using SeoToolkit.Umbraco.RobotsTxt.Core.Common.SeoSettings;
using SeoToolkit.Umbraco.RobotsTxt.Core.Migrations;
using Umbraco.Cms.Infrastructure.Migrations;

namespace SeoToolkit.Tests
{
    [TestFixture]
    public class SitemapInRobotsTxtMigrationTests
    {
        private const string SettingKey = AutomaticSitemapInRobotsTxtSeoSetting.SettingKey;

        private Mock<ISeoKeyValueRepository> _repository = null!;

        [SetUp]
        public void SetUp()
        {
            _repository = new Mock<ISeoKeyValueRepository>();
        }

        [TestCase(true, "true")]
        [TestCase(false, "false")]
        public async Task Migrate_NewSite_UsesTheAppSetting(bool appSetting, string expected)
        {
            await Migrate(appSetting);

            _repository.Verify(it => it.Set(SettingKey, expected, null), Times.Once);
        }

        [Test]
        public async Task Migrate_ExistingValue_IsNotOverwritten()
        {
            _repository.Setup(it => it.Get(SettingKey, null)).Returns("false");

            await Migrate(true);

            VerifyNothingSet();
        }

        private void VerifyNothingSet()
        {
            _repository.Verify(it => it.Set(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Guid?>()), Times.Never);
        }

        private Task Migrate(bool appSetting)
        {
            var options = Options.Create(new GlobalAppSettingsModel { AutomaticSitemapsInRobotsTxt = appSetting });
            return new TestableMigration(Mock.Of<IMigrationContext>(), options, _repository.Object).Migrate();
        }

        private class TestableMigration : SitemapInRobotsTxtMigration
        {
            public TestableMigration(IMigrationContext context, IOptions<GlobalAppSettingsModel> options,
                ISeoKeyValueRepository seoKeyValueRepository)
                : base(context, options, seoKeyValueRepository)
            {
            }

            public Task Migrate() => MigrateAsync();
        }
    }
}
