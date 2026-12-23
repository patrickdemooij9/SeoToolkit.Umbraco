using Umbraco.Cms.Core.Packaging;

namespace SeoToolkit.Umbraco.Core.Startup.Migrations
{
    internal class SeoToolkitMigrationPlan : PackageMigrationPlan
    {
        public SeoToolkitMigrationPlan() : base("SEO Toolkit", "SeoToolkit_Migration")
        {
        }

        public override bool IgnoreCurrentState => false;

        protected override void DefinePlan()
        {
            // The migration of this step moved to the SeoToolkit.Umbraco.RobotsTxt.Core package. Existing sites are already at this state,
            // so keep it and add new migrations after it.
            To("state-1");
        }
    }
}
