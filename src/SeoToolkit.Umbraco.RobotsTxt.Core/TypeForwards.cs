using System.Runtime.CompilerServices;
using SeoToolkit.Umbraco.RobotsTxt.Core.Interfaces;

// Moved to SeoToolkit.Umbraco.Common.Core. This keeps assemblies working that were compiled against the interface in this package.
// Can be removed in 9.0.0, as it is a breaking change for assemblies that have not been recompiled.
[assembly: TypeForwardedTo(typeof(IRobotsTxtSitemapProvider))]
