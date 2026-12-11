using Microsoft.Extensions.DependencyInjection;
using SeoToolkit.Umbraco.Common.Core.Notifications;
using SeoToolkit.Umbraco.Deploy.Configuration;
using SeoToolkit.Umbraco.Deploy.NotificationHandlers;
using SeoToolkit.Umbraco.MetaFields.Core.Notifications;
using SeoToolkit.Umbraco.ScriptManager.Core.Notifications;
using SeoToolkit.Umbraco.Sitemap.Core.Notifications;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Deploy.Infrastructure;
using Umbraco.Deploy.Infrastructure.Transfer;

namespace SeoToolkit.Umbraco.Deploy.Composing
{
    public class SeoToolkitDeployComposer : IComposer
    {
        public void Compose(IUmbracoBuilder builder)
        {
            builder.Services.AddOptions<SeoToolkitDeploySettings>()
                .Bind(builder.Config.GetSection("SeoToolkit:Deploy"));

            // Without Umbraco Deploy the handlers below can't be constructed and the
            // site fails to start, so register nothing rather than crash.
            if (!UmbracoDeployDetector.IsInstalled(builder))
            {
                return;
            }

            // Deploy can read the .uda files before components initialize: an unattended upgrade only
            // initializes them once migrations finish. The types must be known by then, so register
            // them here rather than in the component.
            RegisterUdiTypes();

            builder.Services.Configure<DeployEntityTypesOptions>(RegisterEntityTypes);

            // Disk (.uda) refreshers: rewrite the settings artifact whenever it is saved/deleted.
            builder.AddNotificationAsyncHandler<SeoSettingSavedNotification, SeoSettingDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<MetaFieldSettingsSavedNotification, MetaFieldsSettingDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<SitemapPageSettingsSavedNotification, SitemapPageTypeDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<ScriptSavedNotification, ScriptDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<ScriptDeletedNotification, ScriptDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<SeoDomainCollectionSavedNotification, DomainCollectionDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<SeoDomainCollectionDeletedNotification, DomainCollectionDiskRefresherHandler>();
            builder.AddNotificationAsyncHandler<SeoKeyValueSavedNotification, KeyValuesDiskRefresherHandler>();

            // Per-node types: refresh the Deploy signature on change so an edit is detected as a
            // change to transfer (they write no disk .uda).
            builder.AddNotificationAsyncHandler<MetaFieldsValueChangedNotification, MetaFieldsValueSignatureRefresherHandler>();
            builder.AddNotificationAsyncHandler<SitemapContentChangedNotification, SitemapContentSignatureRefresherHandler>();
        }

        private static void RegisterEntityTypes(DeployEntityTypesOptions options)
        {
            // Settings-like entity types are schema: written to disk as .uda artifacts (refreshed
            // on save/delete by the disk-refresher handlers) and deployed with the schema.
            foreach (var entityType in new[]
            {
                SeoToolkitDeployConstants.UdiEntityType.SeoSetting,
                SeoToolkitDeployConstants.UdiEntityType.MetaFieldsSetting,
                SeoToolkitDeployConstants.UdiEntityType.SitemapPageType,
                SeoToolkitDeployConstants.UdiEntityType.Script,
                SeoToolkitDeployConstants.UdiEntityType.DomainCollection,
                SeoToolkitDeployConstants.UdiEntityType.KeyValues,
            })
            {
                options.AddDiskEntityType(entityType);
            }

            // Per-node types are content data, not schema: they are transferred and restored but
            // never written to disk as .uda (their signature is refreshed on change instead).
            foreach (var entityType in new[]
            {
                SeoToolkitDeployConstants.UdiEntityType.MetaFieldsValue,
                SeoToolkitDeployConstants.UdiEntityType.SitemapContent,
            })
            {
                options.AddTransferEntityType(entityType, new DeployTransferEntityTypeOptions
                {
                    SupportsQueueForTransfer = true,
                    SupportsRestore = true,
                    PermittedToRestore = true,
                    SupportsPartialRestore = true,
                    SupportsImportExport = false,
                });
            }
        }

        private static void RegisterUdiTypes()
        {
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.SeoSetting, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.MetaFieldsSetting, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.SitemapPageType, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.Script, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.DomainCollection, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.KeyValues, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.MetaFieldsValue, UdiType.GuidUdi);
            UdiParser.RegisterUdiType(SeoToolkitDeployConstants.UdiEntityType.SitemapContent, UdiType.GuidUdi);
        }
    }
}
