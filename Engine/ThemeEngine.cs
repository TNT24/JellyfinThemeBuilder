using System;
using Jint;

namespace JellyfinThemeBuilder
{
    // Runs the theme builder (Web/shared/*.js) on the server. The editor's live preview runs the same files in the
    // browser, so the two can't drift apart. Settings go in and out as JSON text.
    public sealed class ThemeEngine
    {
        // Jint engines aren't thread-safe; building takes a few milliseconds and results are cached by ThemeService.
        private readonly object _gate = new();
        private Engine? _engine;

        // Settings made complete and safe to build from (see normaliseSettings).
        public string Normalise(string settingsJson) => Call("tbNormalise", settingsJson);

        // useVariables: accent colours as CSS variables, for browsers; false writes them out, for old TV apps.
        public string BuildCss(string settingsJson, bool useVariables) => Call("tbBuild", settingsJson, useVariables);

        // A preset or saved theme as a personal theme on top of the server theme.
        public string Personal(string settingsJson, string serverSettingsJson) => Call("tbPersonal", settingsJson, serverSettingsJson);

        // [{ name, group, settings }]
        public string Presets() => Call("tbPresets");

        private string Call(string function, params object[] args)
        {
            lock (_gate)
            {
                if (_engine == null)
                {
                    var engine = new Engine();
                    engine.Execute(WebAssets.ThemeScript);
                    _engine = engine;
                }

                return _engine.Invoke(function, args).AsString();
            }
        }
    }
}
