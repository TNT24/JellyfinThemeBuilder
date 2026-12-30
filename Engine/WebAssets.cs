using System;
using System.Collections.Concurrent;
using System.IO;
using System.Linq;

namespace JellyfinThemeBuilder
{
    // The scripts and stylesheet embedded in the DLL. Each script is several files under Web/, joined here in order into
    // one function scope, so there is no build step and each file can be read and tested on its own.
    public static class WebAssets
    {
        // What the server itself runs to build CSS.
        private static readonly string[] ThemeParts = { "shared.colour.js", "shared.options.js", "shared.theme.js" };

        // What every page loads: small, no editor and no CSS builder.
        private static readonly string[] RuntimeParts = { "shared.colour.js", "runtime.js" };

        // The Theme Editor, loaded when an administrator opens it.
        private static readonly string[] EditorParts = ThemeParts.Concat(new[]
        {
            "editor.tvfocus.js", "editor.picker.js", "editor.state.js", "editor.preview.js", "editor.diagnostics.js",
            "editor.library.js", "editor.panel.js"
        }).ToArray();

        private static readonly ConcurrentDictionary<string, string> Cache = new();

        public static string ThemeScript => Cache.GetOrAdd("theme", _ => string.Join("\n", ThemeParts.Select(Read)));

        public static string Runtime => Cache.GetOrAdd("runtime", _ => Bundle(RuntimeParts));

        public static string Editor => Cache.GetOrAdd("editor", _ => Bundle(EditorParts));

        public static string EditorCss => Cache.GetOrAdd("css", _ => Read("editor.editor.css"));

        private static string Bundle(string[] parts) => "(function () {\n" + string.Join("\n", parts.Select(Read)) + "\n})();\n";

        private static string Read(string name)
        {
            string resource = "JellyfinThemeBuilder.Web." + name;
            using Stream stream = typeof(WebAssets).Assembly.GetManifestResourceStream(resource)
                ?? throw new InvalidOperationException("Embedded resource " + resource + " is missing from the DLL.");
            using var reader = new StreamReader(stream);
            return reader.ReadToEnd().Replace("\r\n", "\n").Replace("__TB_VERSION__", Plugin.VersionText);
        }
    }
}
