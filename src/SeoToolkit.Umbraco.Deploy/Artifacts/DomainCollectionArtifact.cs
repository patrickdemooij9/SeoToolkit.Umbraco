using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Deploy;
using Umbraco.Deploy.Infrastructure.Artifacts;

namespace SeoToolkit.Umbraco.Deploy.Artifacts
{
    public class DomainCollectionArtifact(GuidUdi? udi, IEnumerable<ArtifactDependency>? dependencies = null)
        : DeployArtifactBase<GuidUdi>(udi, dependencies)
    {
        /// <summary>
        /// Base URL of the collection; an empty string means the source has none. Null means the
        /// artifact was written before this property existed, so the source value is unknown.
        /// </summary>
        public string? BaseUrl { get; set; }

        /// <summary>Umbraco domain names (portable across environments, unlike int domain ids).</summary>
        public List<string> DomainNames { get; set; } = [];

        public Dictionary<string, string> Settings { get; set; } = [];
    }
}
