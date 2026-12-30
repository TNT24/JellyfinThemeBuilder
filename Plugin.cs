using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Controller.Plugins;
using Microsoft.Extensions.Logging;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Branding;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace JellyfinThemeBuilder
{
    public class PluginConfiguration : BasePluginConfiguration
    {
        // The everyday theme: all editor settings as JSON. Web/shared/options.js is the schema, so adding an option needs
        // no C# change.
        public string SettingsJson { get; set; } = "";

        // The stylesheet of the theme showing now, as copied into Custom CSS. Also what style.css falls back to.
        public string GeneratedCss { get; set; } = "";

        // Plugin version that generated GeneratedCss.
        public string CssVersion { get; set; } = "";

        // The settings before the last save. History replaces it; still written so going back to 1.2 keeps working.
        public string PreviousSettingsJson { get; set; } = "";

        // Themes saved by name.
        public SavedTheme[] Themes { get; set; } = Array.Empty<SavedTheme>();

        // Themes that take over from the everyday one on certain days of the year.
        public ScheduleEntry[] Schedule { get; set; } = Array.Empty<ScheduleEntry>();

        // Earlier versions of the everyday theme, newest first.
        public HistoryEntry[] History { get; set; } = Array.Empty<HistoryEntry>();
    }

    public class SavedTheme
    {
        public string Id { get; set; } = "";

        public string Name { get; set; } = "";

        // Offered to every user in "My Theme" (when personal themes are on).
        public bool Shared { get; set; }

        public string SettingsJson { get; set; } = "";
    }

    public class ScheduleEntry
    {
        // "preset:<name>" or "theme:<id>".
        public string Theme { get; set; } = "";

        // First and last day, "MM-dd", every year.
        public string Start { get; set; } = "";

        public string End { get; set; } = "";

        public bool Enabled { get; set; } = true;
    }

    public class HistoryEntry
    {
        public DateTime SavedAt { get; set; }

        public string SettingsJson { get; set; } = "";
    }

    public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
    {
        // build-release.ps1 reads this too.
        public const string PluginGuid = "fa3e0346-a82a-4dc0-a3dc-c20146da6cee";

        // Assembly version (from the csproj) as "major.minor.patch".
        public static readonly string VersionText = typeof(Plugin).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";

        public override string Name => "Theme Builder";
        public override Guid Id => Guid.Parse(PluginGuid);

        public static Plugin Instance { get; private set; } = null!;

        private static ILogger? _logger;

        public Plugin(IApplicationPaths appPaths, IXmlSerializer xmlSerializer, ILogger<Plugin> logger) 
            : base(appPaths, xmlSerializer) 
        {
            Instance = this;
            _logger = logger;
        }

        // The editor's phone and TV previews show the real web client in a frame (index.html?tbframe=tv). The web client
        // reads its layout from this browser's storage before any other script of ours runs, so inside such a frame, and
        // only there, this answers with the previewed layout and keeps the browser's own setting untouched.
        private const string FrameScript = "<script>(function(){var m=/[?&]tbframe=(tv|phone)\\b/.exec(location.search);"
            + "if(!m||window.top===window)return;document.documentElement.setAttribute('data-tb-frame',m[1]);"
            + "var l=m[1]==='tv'?'tv':'mobile',p=Storage.prototype,g=p.getItem,s=p.setItem;"
            + "p.getItem=function(k){return k==='layout'?l:g.call(this,k)};"
            + "p.setItem=function(k,v){if(k!=='layout')s.call(this,k,v)}})()</script>";

        public static string InjectThemeEditorScript(PatchRequestPayload payload)
        {
            string originalHtml = payload?.Contents ?? "";
            try
            {
                if (string.IsNullOrWhiteSpace(originalHtml))
                {
                    _logger?.LogWarning("[ThemeBuilder] InjectThemeEditorScript received empty contents; nothing was injected.");
                    return originalHtml;
                }

                if (originalHtml.Contains("ThemeBuilder/editor.js")) return originalHtml;

                // Only ever touch a real HTML document, never a script or other asset.
                if (originalHtml.IndexOf("</head>", StringComparison.OrdinalIgnoreCase) < 0
                    || originalHtml.IndexOf("</body>", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    return originalHtml;
                }

                // index.html is served from {baseUrl}/web/, so go up one level to reach the API routes.
                // Relative (not "/ThemeBuilder/...") so it also works when Jellyfin has a base URL.
                // The saved theme is linked here too, so it applies without any Custom CSS setup.
                string html = originalHtml;
                string styleTag = "<link rel=\"stylesheet\" href=\"../ThemeBuilder/style.css\">" + FrameScript;
                int headEnd = html.LastIndexOf("</head>", StringComparison.OrdinalIgnoreCase);
                html = html.Insert(headEnd, styleTag);

                string scriptTag = "<script defer src=\"../ThemeBuilder/editor.js\"></script>";
                int bodyEnd = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
                return html.Insert(bodyEnd, scriptTag);
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "[ThemeBuilder] InjectThemeEditorScript threw while transforming index.html.");
                // Never blank out index.html on failure.
                return originalHtml;
            }
        }

        public IEnumerable<PluginPageInfo> GetPages()
        {
            return new[]
            {
                new PluginPageInfo
                {
                    Name = this.Name,
                    EmbeddedResourcePath = "JellyfinThemeBuilder.Configuration.configPage.html",
                    EnableInMainMenu = true,
                    MenuIcon = "brush" 
                }
            };
        }
    }

    public class PatchRequestPayload
    {
        [System.Text.Json.Serialization.JsonPropertyName("contents")]
        public string? Contents { get; set; }
    }

    // Without this, Jellyfin never instantiates ThemeBuilderStartup.
    public class PluginServiceRegistrator : IPluginServiceRegistrator
    {
        public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
        {
            serviceCollection.AddSingleton<ThemeService>();
            serviceCollection.AddHostedService<ThemeBuilderStartup>();
        }
    }
}
