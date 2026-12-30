using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace JellyfinThemeBuilder
{
    // TV apps only get the theme through the server's Custom CSS (Dashboard > General), which holds a marked copy of it.
    public static class BrandingSync
    {
        // Web/runtime.js looks for the first words of these to switch the copy off while another theme shows.
        public const string Start = "/* ThemeBuilder:start (managed by the Theme Builder plugin; edits here are overwritten) */";
        public const string End = "/* ThemeBuilder:end */";

        // An @import statement, or a comment so that an @import inside a comment is left alone.
        private static readonly Regex ImportOrComment = new Regex(
            "/\\*[\\s\\S]*?\\*/|@import\\s+(?:url\\(\\s*(?:'[^']*'|\"[^\"]*\"|[^)]*)\\s*\\)|'[^']*'|\"[^\"]*\")[^;]*;\\s*");

        // The Custom CSS with the theme in its marked block and the rest kept, the admin's own @import lines first
        // (browsers ignore an @import after any other rule); null when it already matches or there's no theme yet.
        public static string? Merge(string? existing, string? css)
        {
            if (string.IsNullOrWhiteSpace(css)) return null;
            string rest = existing ?? "";
            int s = rest.IndexOf(Start, StringComparison.Ordinal);
            int e = s < 0 ? -1 : rest.IndexOf(End, s, StringComparison.Ordinal);
            if (s >= 0 && e > s) rest = rest.Substring(0, s) + rest.Substring(e + End.Length);
            // The manual @import from older versions is redundant.
            rest = Regex.Replace(rest, "@import url\\(['\"]?/ThemeBuilder/style\\.css['\"]?\\);?\\s*", "");
            var imports = new List<string>();
            rest = ImportOrComment.Replace(rest, m =>
            {
                if (m.Value.StartsWith("/*", StringComparison.Ordinal)) return m.Value;
                imports.Add(m.Value.Trim());
                return "";
            }).Trim();
            string merged = (imports.Count > 0 ? string.Join("\n", imports) + "\n\n" : "")
                + Start + "\n" + css + "\n" + End + (rest.Length > 0 ? "\n\n" + rest : "");
            // Compare ignoring line endings and outer whitespace, which the config file may not keep exactly.
            static string Norm(string x) => x.Replace("\r\n", "\n").Trim();
            return Norm(merged) == Norm(existing ?? "") ? null : merged;
        }
    }
}
