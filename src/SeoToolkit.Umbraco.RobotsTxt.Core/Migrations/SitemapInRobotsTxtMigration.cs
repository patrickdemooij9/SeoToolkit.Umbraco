using Microsoft.Extensions.Options;
using SeoToolkit.Umbraco.Common.Core.Models.Config;
using SeoToolkit.Umbraco.Common.Core.Repositories.SeoKeyValueRepository;
using SeoToolkit.Umbraco.RobotsTxt.Core.Common.SeoSettings;
using System.Threading.Tasks;
using Umbraco.Cms.Infrastructure.Migrations;

namespace SeoToolkit.Umbraco.RobotsTxt.Core.Migrations
{
    /// <summary>
    /// Sets the initial value of the "Automatically link sitemaps to robots.txt" setting from the app settings.
    /// </summary>
    public class SitemapInRobotsTxtMigration : AsyncMigrationBase
    {
        private readonly GlobalAppSettingsModel _settings;
        private readonly ISeoKeyValueRepository _seoKeyValueRepository;

        public SitemapInRobotsTxtMigration(IMigrationContext context,
            IOptions<GlobalAppSettingsModel> options,
            ISeoKeyValueRepository seoKeyValueRepository) : base(context)
        {
            _settings = options.Value;
            _seoKeyValueRepository = seoKeyValueRepository;
        }

        protected override Task MigrateAsync()
        {
            // Existing sites already have a value, as this migration used to be part of the SeoToolkit.Umbraco.Core package.
            if (_seoKeyValueRepository.Get(AutomaticSitemapInRobotsTxtSeoSetting.SettingKey, null) is not null)
            {
                return Task.CompletedTask;
            }

            _seoKeyValueRepository.Set(AutomaticSitemapInRobotsTxtSeoSetting.SettingKey, _settings.AutomaticSitemapsInRobotsTxt ? "true" : "false", null);
            return Task.CompletedTask;
        }
    }
}
