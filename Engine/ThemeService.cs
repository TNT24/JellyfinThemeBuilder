using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Branding;
using Microsoft.Extensions.Logging;

namespace JellyfinThemeBuilder
{
    // Which theme shows, its CSS, and every change to the saved themes.
    // A theme is referred to as "preset:<name>" or "theme:<id>"; no reference means the everyday theme (SettingsJson).
    public class ThemeService
    {
        private const int HistoryLength = 15;

        private readonly IServerConfigurationManager _config;
        private readonly ILogger<ThemeService> _logger;
        private readonly ThemeEngine _engine = new();
        private readonly object _gate = new();
        private readonly ConcurrentDictionary<string, string> _css = new();
        private List<Preset>? _presets;
        private string? _appliedRef;
        private bool _applied;

        public ThemeService(IServerConfigurationManager config, ILogger<ThemeService> logger)
        {
            _config = config;
            _logger = logger;
        }

        public sealed record Preset(string Name, string Group, string SettingsJson);

        private static PluginConfiguration Config => Plugin.Instance.Configuration;

        public IReadOnlyList<Preset> Presets
        {
            get
            {
                lock (_gate)
                {
                    return _presets ??= JsonNode.Parse(_engine.Presets())!.AsArray()
                        .Select(p => new Preset((string)p!["name"]!, (string)p["group"]!, p["settings"]!.ToJsonString())).ToList();
                }
            }
        }

        // The scheduled theme for a day, or null for the everyday theme. The first match in the list wins.
        public static ScheduleEntry? Scheduled(IEnumerable<ScheduleEntry> schedule, DateTime day)
        {
            string today = day.ToString("MM-dd", CultureInfo.InvariantCulture);
            return schedule.FirstOrDefault(s => s.Enabled && IsDay(s.Start) && IsDay(s.End)
                // Both days included. An end before the start runs over New Year.
                && (string.CompareOrdinal(s.Start, s.End) <= 0
                    ? string.CompareOrdinal(s.Start, today) <= 0 && string.CompareOrdinal(today, s.End) <= 0
                    : string.CompareOrdinal(s.Start, today) <= 0 || string.CompareOrdinal(today, s.End) <= 0));
        }

        // "MM-dd", 29 February included.
        public static bool IsDay(string? s)
            => DateTime.TryParseExact("2024-" + s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

        // The scheduled entry showing now, if its theme still exists.
        public ScheduleEntry? ActiveSchedule()
        {
            var entry = Scheduled(Config.Schedule, DateTime.Now);
            return entry != null && Find(entry.Theme) != null ? entry : null;
        }

        // A theme's name and settings; null when there's no such theme.
        public (string Name, string SettingsJson)? Find(string? reference)
        {
            if (string.IsNullOrEmpty(reference)) return null;
            if (reference.StartsWith("preset:", StringComparison.Ordinal))
            {
                var preset = Presets.FirstOrDefault(p => p.Name == reference.Substring(7));
                return preset == null ? null : (preset.Name, preset.SettingsJson);
            }

            var theme = Config.Themes.FirstOrDefault(t => "theme:" + t.Id == reference);
            return theme == null ? null : (theme.Name, theme.SettingsJson);
        }

        // Settings of the theme everyone gets right now, made complete.
        public string ActiveSettings()
        {
            string json = Find(ActiveSchedule()?.Theme)?.SettingsJson ?? Config.SettingsJson;
            try
            {
                return _engine.Normalise(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[ThemeBuilder] The saved theme settings can't be read; using the defaults.");
                return _engine.Normalise("{}");
            }
        }

        // Nothing saved and nothing scheduled: Jellyfin's own look stays completely untouched.
        private bool HasTheme => !string.IsNullOrWhiteSpace(Config.SettingsJson) || ActiveSchedule() != null;

        // style.css. personal: a theme a user picked for themselves; anything they may not pick gives the server theme.
        public string StyleCss(string? personal = null)
        {
            var own = personal != null && UserThemes().Any(t => t.Ref == personal) ? Find(personal) : null;
            string key = own == null ? "|" + ActiveSchedule()?.Theme : personal + "|" + ActiveSchedule()?.Theme;
            if (_css.TryGetValue(key, out string? cached)) return cached;
            string css;
            try
            {
                css = own != null ? _engine.BuildCss(_engine.Personal(own.Value.SettingsJson, ActiveSettings()), true)
                    : HasTheme ? _engine.BuildCss(ActiveSettings(), true)
                    : Config.GeneratedCss ?? "";
            }
            catch (Exception ex)
            {
                // The last stylesheet that did build is better than an unstyled page.
                _logger.LogError(ex, "[ThemeBuilder] Could not build the theme; serving the last one that worked.");
                return Config.GeneratedCss ?? "";
            }

            return _css[key] = css;
        }

        public sealed record UserTheme(string Ref, string Name, string Group, string Accent, string Background);

        // What "My Theme" offers: the presets and the saved themes the admin shares. Empty when personal themes are off.
        public IReadOnlyList<UserTheme> UserThemes()
        {
            if (JsonNode.Parse(ActiveSettings())?["AllowUserThemes"]?.GetValue<bool>() != true) return Array.Empty<UserTheme>();
            return Config.Themes.Where(t => t.Shared).Select(t => Describe("theme:" + t.Id, t.Name, "Saved Themes", t.SettingsJson))
                .Concat(Presets.Select(p => Describe("preset:" + p.Name, p.Name, p.Group, p.SettingsJson))).ToList();
        }

        public UserTheme Describe(string reference, string name, string group, string settingsJson)
        {
            var s = JsonNode.Parse(_engine.Normalise(settingsJson))!;
            return new UserTheme(reference, name, group, (string)s["AccentColor"]!, (bool)s["EnableOledBlack"]! ? "#000000" : (string)s["BackgroundColor"]!);
        }

        // Rebuilds the stored CSS and the TV apps' Custom CSS copy when they don't match the theme that should show now:
        // after a save, a plugin update, a scheduled change, or someone clearing Custom CSS.
        public void Apply()
        {
            lock (_gate)
            {
                if (!HasTheme) return;
                try
                {
                    string css = _engine.BuildCss(ActiveSettings(), false);
                    if (Config.GeneratedCss != css || Config.CssVersion != Plugin.VersionText)
                    {
                        Config.GeneratedCss = css;
                        Config.CssVersion = Plugin.VersionText;
                        Plugin.Instance.SaveConfiguration();
                        _logger.LogInformation("[ThemeBuilder] Rebuilt the theme ({Name}).", ActiveSchedule() is { } s ? Find(s.Theme)?.Name : "everyday theme");
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "[ThemeBuilder] Could not build the theme; keeping the last one that worked.");
                }

                _css.Clear();
                _appliedRef = ActiveSchedule()?.Theme;
                _applied = true;
                SyncBranding();
            }
        }

        // Applies the theme again when the schedule has moved on to another one.
        public void ApplyIfScheduleChanged()
        {
            if (!_applied || ActiveSchedule()?.Theme != _appliedRef) Apply();
        }

        private void SyncBranding()
        {
            try
            {
                var branding = _config.GetConfiguration<BrandingOptions>("branding");
                string? merged = BrandingSync.Merge(branding.CustomCss, Config.GeneratedCss);
                if (merged == null) return;
                branding.CustomCss = merged;
                _config.SaveConfiguration("branding", branding);
                _logger.LogInformation("[ThemeBuilder] Updated the theme's copy in Custom CSS (used by TV apps).");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[ThemeBuilder] Could not update the theme's copy in Custom CSS.");
            }
        }

        // Is the copy in Custom CSS the current theme?
        public bool BrandingInSync()
            => BrandingSync.Merge(_config.GetConfiguration<BrandingOptions>("branding").CustomCss, Config.GeneratedCss) == null;

        // Saves the everyday theme; the one it replaces goes into the history.
        public void Save(string settingsJson)
        {
            lock (_gate)
            {
                string next = _engine.Normalise(settingsJson);
                string before = Config.SettingsJson;
                if (!string.IsNullOrWhiteSpace(before) && before != next)
                {
                    Config.History = new[] { new HistoryEntry { SavedAt = DateTime.UtcNow, SettingsJson = before } }
                        .Concat(Config.History).Take(HistoryLength).ToArray();
                    // For going back to a version before 1.3.
                    Config.PreviousSettingsJson = before;
                }

                Config.SettingsJson = next;
                Plugin.Instance.SaveConfiguration();
                Apply();
            }
        }

        // Adds a saved theme, or replaces one (id given). Null settings change only its name and sharing.
        // Returns null when that id doesn't exist.
        public SavedTheme? SaveTheme(string? id, string name, bool shared, string? settingsJson)
        {
            lock (_gate)
            {
                var existing = string.IsNullOrEmpty(id) ? null : Config.Themes.FirstOrDefault(t => t.Id == id);
                if (existing == null && (!string.IsNullOrEmpty(id) || settingsJson == null)) return null;
                var theme = new SavedTheme
                {
                    Id = existing?.Id ?? Guid.NewGuid().ToString("N"),
                    Name = name,
                    Shared = shared,
                    SettingsJson = settingsJson == null ? existing!.SettingsJson : _engine.Normalise(settingsJson)
                };
                Config.Themes = existing == null ? Config.Themes.Append(theme).ToArray()
                    : Config.Themes.Select(t => t.Id == theme.Id ? theme : t).ToArray();
                Plugin.Instance.SaveConfiguration();
                Apply();
                return theme;
            }
        }

        // Deletes a saved theme and any schedule for it.
        public bool DeleteTheme(string id)
        {
            lock (_gate)
            {
                if (Config.Themes.All(t => t.Id != id)) return false;
                Config.Themes = Config.Themes.Where(t => t.Id != id).ToArray();
                Config.Schedule = Config.Schedule.Where(s => s.Theme != "theme:" + id).ToArray();
                Plugin.Instance.SaveConfiguration();
                Apply();
                return true;
            }
        }

        // Replaces the schedule. Returns what's wrong with it, or null when it was saved.
        public string? SaveSchedule(IReadOnlyList<ScheduleEntry> schedule)
        {
            lock (_gate)
            {
                foreach (var s in schedule)
                {
                    if (!IsDay(s.Start) || !IsDay(s.End)) return "A schedule needs a start and an end day (MM-dd).";
                    if (Find(s.Theme) == null) return "A scheduled theme no longer exists.";
                }

                Config.Schedule = schedule.ToArray();
                Plugin.Instance.SaveConfiguration();
                Apply();
                return null;
            }
        }
    }
}
