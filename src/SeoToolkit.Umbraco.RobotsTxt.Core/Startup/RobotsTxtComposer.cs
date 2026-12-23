using System;
using System.Linq;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Web.Common.ApplicationBuilder;
using Umbraco.Extensions;
using SeoToolkit.Umbraco.Common.Core.Constants;
using SeoToolkit.Umbraco.Common.Core.Extensions;
using SeoToolkit.Umbraco.Common.Core.Services.SettingsService;
using SeoToolkit.Umbraco.RobotsTxt.Core.Common.SeoSettings;
using SeoToolkit.Umbraco.RobotsTxt.Core.Common.Validators;
using SeoToolkit.Umbraco.RobotsTxt.Core.Components;
using SeoToolkit.Umbraco.RobotsTxt.Core.Config;
using SeoToolkit.Umbraco.RobotsTxt.Core.Config.Models;
using SeoToolkit.Umbraco.RobotsTxt.Core.Controllers;
using SeoToolkit.Umbraco.RobotsTxt.Core.Dashboard;
using SeoToolkit.Umbraco.RobotsTxt.Core.Interfaces;
using SeoToolkit.Umbraco.RobotsTxt.Core.Middleware;
using SeoToolkit.Umbraco.RobotsTxt.Core.Repositories;
using SeoToolkit.Umbraco.RobotsTxt.Core.Services;
using SeoToolkit.Umbraco.Common.Core.Collections;
using SeoToolkit.Umbraco.RobotsTxt.Core.Startup;

namespace SeoToolkit.Umbraco.RobotsTxt.Core.Composers
{
    public class RobotsTxtComposer : IComposer
    {
        public void Compose(IUmbracoBuilder builder)
        {
            var section = builder.Config.GetSection("SeoToolkit:RobotsTxt");
            builder.Services.Configure<RobotsTxtAppSettingsModel>(section);
            builder.Services.AddSingleton(typeof(ISettingsService<RobotsTxtConfigModel>), typeof(RobotsTxtConfigurationService));

            var disabledModules = section?.Get<RobotsTxtAppSettingsModel>()?.DisabledModules ?? Array.Empty<string>();

            if (disabledModules.Contains(DisabledModuleConstant.All))
            {
                builder.Components().Append<DisableModuleComponent>();
                return;
            }

            if (!disabledModules.Contains(DisabledModuleConstant.SectionTree)) 
            {
                builder.WithCollectionBuilder<SeoTreeSectionCollectionBuilder>()
                    .Add<RobotsTxtTreeSection>();
            }

            builder.Services.AddSingleton<IRobotsTxtRepository, RobotsTxtRepository>();
            builder.Services.AddSingleton<IRobotsTxtService, RobotsTxtService>();
            builder.Services.AddSingleton<IRobotsTxtValidator, DefaultRobotsTxtValidator>();

            builder.WithCollectionBuilder<SeoKeyValueSettingCollectionBuilder>()
                .Add<AutomaticSitemapInRobotsTxtSeoSetting>();

            builder.DashboardDataSources()
                .Add<RobotsTxtIndexableDataSource>();

            builder.Components().Append<EnableModuleComponent>();

            if (!disabledModules.Contains(DisabledModuleConstant.Middleware))
            {
                builder.Services.Configure<UmbracoPipelineOptions>(options =>
                {
                    options.AddFilter(new UmbracoPipelineFilter(
                        "SeoToolkit Robots.txt",
                        applicationBuilder => { applicationBuilder.UseMiddleware<RobotsTxtMiddleware>(); },
                        applicationBuilder => { },
                        applicationBuilder => { }
                    ));
                });
            }
        }
    }
}
