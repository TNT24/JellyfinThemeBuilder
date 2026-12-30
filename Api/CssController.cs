using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace JellyfinThemeBuilder.Api
{
    [ApiController]
    [Route("ThemeBuilder")]
    // Anonymous per action (every page loads the script, style.css and settings before/without login); not on the class,
    // where it would override the admin-only endpoints' [Authorize].
    public class CssController : ControllerBase
    {
        private readonly ThemeService _themes;

        public CssController(ThemeService themes)
        {
            _themes = themes;
        }

        // The theme runtime every page loads (menu entries, personal themes, artwork accent, night mode). It keeps the
        // name the whole script had before 1.3: TV builds that load server plugins remember this address.
        [AllowAnonymous]
        [HttpGet("editor.js")]
        [Produces("application/javascript")]
        public IActionResult GetRuntime() => Cached(WebAssets.Runtime, "application/javascript");

        // The Theme Editor itself, loaded by the runtime when an administrator opens it.
        [AllowAnonymous]
        [HttpGet("editor-ui.js")]
        [Produces("application/javascript")]
        public IActionResult GetEditor() => Cached(WebAssets.Editor, "application/javascript");

        [AllowAnonymous]
        [HttpGet("editor.css")]
        [Produces("text/css")]
        public IActionResult GetEditorCss() => Cached(WebAssets.EditorCss, "text/css");

        // The theme's stylesheet. theme: a personal theme ("preset:Nord", "theme:<id>"); one that isn't offered to users
        // gives the server theme.
        [AllowAnonymous]
        [HttpGet("style.css")]
        [Produces("text/css")]
        public IActionResult GetCustomCss([FromQuery] string? theme = null) => Cached(_themes.StyleCss(theme), "text/css");

        // What every user's browser needs: the settings of the theme showing now (appearance only, nothing sensitive) and
        // the personal themes on offer.
        [AllowAnonymous]
        [HttpGet("settings")]
        [Produces("application/json")]
        public IActionResult GetSettings()
        {
            return Cached(Json(new
            {
                version = Plugin.VersionText,
                cssVersion = Plugin.Instance.Configuration.CssVersion ?? "",
                saved = !string.IsNullOrWhiteSpace(Plugin.Instance.Configuration.SettingsJson),
                settings = JsonNode.Parse(_themes.ActiveSettings()),
                themes = _themes.UserThemes()
            }), "application/json");
        }

        // How adding the script to the web client went (registration with File Transformation and the periodic check),
        // for the plugin page and the editor's Diagnostics. Administrators only: it carries server error messages.
        [HttpGet("status")]
        [Authorize(Policy = Policies.RequiresElevation)]
        [Produces("application/json")]
        public IActionResult GetStatus()
        {
            Response.Headers.CacheControl = "no-cache";
            return Content(Json(new
            {
                version = Plugin.VersionText,
                injection = InjectionStatus.Snapshot(),
                cssVersion = Plugin.Instance.Configuration.CssVersion,
                brandingInSync = _themes.BrandingInSync()
            }), "application/json");
        }

        // Everything the editor works with: the everyday theme, saved themes, schedule and history.
        [HttpGet("library")]
        [Authorize(Policy = Policies.RequiresElevation)]
        [Produces("application/json")]
        public IActionResult GetLibrary()
        {
            Response.Headers.CacheControl = "no-store";
            return Content(LibraryJson(), "application/json");
        }

        // Body: { settings }
        [HttpPost("save")]
        [Authorize(Policy = Policies.RequiresElevation)]
        public IActionResult Save([FromBody] JsonElement body)
        {
            if (Settings(body) is not { } settings) return BadRequest("No settings to save.");
            _themes.Save(settings);
            return Content(LibraryJson(), "application/json");
        }

        // Body: { id?, name, shared, settings? }. Without an id it adds a theme; with one it replaces it.
        [HttpPost("themes")]
        [Authorize(Policy = Policies.RequiresElevation)]
        public IActionResult SaveTheme([FromBody] JsonElement body)
        {
            string name = (Text(body, "name") ?? "").Trim();
            if (name.Length is 0 or > 60) return BadRequest("Give the theme a name of up to 60 characters.");
            bool shared = body.TryGetProperty("shared", out var s) && s.ValueKind == JsonValueKind.True;
            return _themes.SaveTheme(Text(body, "id"), name, shared, Settings(body)) == null
                ? NotFound("That saved theme no longer exists.")
                : Content(LibraryJson(), "application/json");
        }

        [HttpDelete("themes/{id}")]
        [Authorize(Policy = Policies.RequiresElevation)]
        public IActionResult DeleteTheme([FromRoute] string id)
            => _themes.DeleteTheme(id) ? Content(LibraryJson(), "application/json") : NotFound("That saved theme no longer exists.");

        // Body: { schedule: [{ theme, start, end, enabled }] }
        [HttpPost("schedule")]
        [Authorize(Policy = Policies.RequiresElevation)]
        public IActionResult SaveSchedule([FromBody] JsonElement body)
        {
            if (body.ValueKind != JsonValueKind.Object || !body.TryGetProperty("schedule", out var list) || list.ValueKind != JsonValueKind.Array)
            {
                return BadRequest("No schedule to save.");
            }

            var schedule = list.EnumerateArray().Select(e => new ScheduleEntry
            {
                Theme = Text(e, "theme") ?? "",
                Start = Text(e, "start") ?? "",
                End = Text(e, "end") ?? "",
                Enabled = !e.TryGetProperty("enabled", out var on) || on.ValueKind != JsonValueKind.False
            }).ToList();
            string? problem = _themes.SaveSchedule(schedule);
            return problem != null ? BadRequest(problem) : Content(LibraryJson(), "application/json");
        }

        private string LibraryJson()
        {
            var config = Plugin.Instance.Configuration;
            var active = _themes.ActiveSchedule();
            return Json(new
            {
                version = Plugin.VersionText,
                settings = Parsed(config.SettingsJson),
                themes = config.Themes.Select(t => new { id = t.Id, name = t.Name, shared = t.Shared, settings = Parsed(t.SettingsJson) }),
                schedule = config.Schedule.Select(s => new { theme = s.Theme, start = s.Start, end = s.End, enabled = s.Enabled }),
                history = config.History.Select(h => new { savedAt = DateTime.SpecifyKind(h.SavedAt, DateTimeKind.Utc), settings = Parsed(h.SettingsJson) }),
                active = active == null ? null : new { name = _themes.Find(active.Theme)?.Name, start = active.Start, end = active.End }
            });
        }

        private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        private static string Json(object value) => JsonSerializer.Serialize(value, JsonOptions);

        private static string? Text(JsonElement body, string name)
            => body.ValueKind == JsonValueKind.Object && body.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;

        private static string? Settings(JsonElement body)
            => body.ValueKind == JsonValueKind.Object && body.TryGetProperty("settings", out var p) && p.ValueKind == JsonValueKind.Object ? p.GetRawText() : null;

        // Saved settings as an object; a damaged save counts as no settings rather than breaking the whole answer.
        private static JsonNode Parsed(string? json)
        {
            try
            {
                return (string.IsNullOrWhiteSpace(json) ? null : JsonNode.Parse(json) as JsonObject) ?? new JsonObject();
            }
            catch (JsonException)
            {
                return new JsonObject();
            }
        }

        // "no-cache" makes the browser check with us on every page load, so a saved theme shows straight away. The ETag
        // (a fingerprint of the content) lets that check answer "304 Not Modified" with no body when nothing changed.
        private IActionResult Cached(string content, string contentType)
        {
            string etag = ETagFor(content);
            Response.Headers.CacheControl = "no-cache";
            Response.Headers.ETag = etag;
            return Matches(Request.Headers.IfNoneMatch.ToString(), etag)
                ? StatusCode(StatusCodes.Status304NotModified)
                : Content(content, contentType);
        }

        internal static string ETagFor(string content)
            => "\"" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(content)), 0, 12).ToLowerInvariant() + "\"";

        // If-None-Match may list several tags, and proxies that compress may mark ours weak (W/"...").
        internal static bool Matches(string ifNoneMatch, string etag)
        {
            return !string.IsNullOrWhiteSpace(ifNoneMatch) && ifNoneMatch.Split(',')
                .Select(t => t.Trim())
                .Select(t => t.StartsWith("W/", StringComparison.Ordinal) ? t.Substring(2) : t)
                .Any(t => t == "*" || t == etag);
        }
    }
}
