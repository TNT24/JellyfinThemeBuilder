using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace JellyfinThemeBuilder.Api
{
    [ApiController]
    [Route("ThemeBuilder")]
    // Anonymous per action (the page loads editor.js, style.css and settings before/without login); not on the class,
    // where it would override the admin-only status endpoint's [Authorize].
    public class CssController : ControllerBase
    {
        private const string EditorResource = "JellyfinThemeBuilder.Web.editor.js";

        // The script only changes with the DLL, so read and fill it in once.
        private static string? _editorScript;

        private readonly ILogger<CssController> _logger;

        public CssController(ILogger<CssController> logger)
        {
            _logger = logger;
        }

        // The live editor, theme runtime and menu entries (Web/editor.js, embedded in the DLL).
        [AllowAnonymous]
        [HttpGet("editor.js")]
        [Produces("application/javascript")]
        public IActionResult GetEditorScript()
        {
            if (_editorScript == null)
            {
                using Stream? stream = typeof(Plugin).Assembly.GetManifestResourceStream(EditorResource);
                if (stream == null)
                {
                    _logger.LogError("[ThemeBuilder] Embedded resource {Resource} is missing from the DLL.", EditorResource);
                    return Content("console.error('[ThemeBuilder] editor.js is missing from the plugin DLL.');", "application/javascript");
                }

                using var reader = new StreamReader(stream);
                _editorScript = reader.ReadToEnd()
                    .Replace("__TB_PLUGIN_ID__", Plugin.PluginGuid)
                    .Replace("__TB_VERSION__", Plugin.VersionText);
            }

            return Cached(_editorScript, "application/javascript");
        }

        // The stylesheet the editor generated on its last save.
        [AllowAnonymous]
        [HttpGet("style.css")]
        [Produces("text/css")]
        public IActionResult GetCustomCss()
        {
            try
            {
                // Saved changes should show on the next page load, not whenever the browser cache expires.
                return Cached(Plugin.Instance.Configuration.GeneratedCss ?? string.Empty, "text/css");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ThemeBuilder] Failed to serve the saved theme CSS.");
                return Content("/* The theme could not be loaded. See the server log. */", "text/css");
            }
        }

        // "no-cache" makes the browser check with us on every page load, so a saved theme shows straight away. The ETag
        // (a fingerprint of the content) lets that check answer "304 Not Modified" with no body when nothing changed,
        // instead of sending the whole 230 KB script and the stylesheet again on every load, on every device.
        private IActionResult Cached(string content, string contentType)
        {
            string etag = ETagFor(content);
            Response.Headers.CacheControl = "no-cache";
            Response.Headers.ETag = etag;
            if (Matches(Request.Headers.IfNoneMatch.ToString(), etag))
            {
                return StatusCode(StatusCodes.Status304NotModified);
            }

            return Content(content, contentType);
        }

        // The editor script is the same for the life of the DLL, so its fingerprint is worked out once.
        private static string? _editorScriptETag;

        internal static string ETagFor(string content)
        {
            if (ReferenceEquals(content, _editorScript) && _editorScriptETag != null)
            {
                return _editorScriptETag;
            }

            string etag = "\"" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(content)), 0, 12).ToLowerInvariant() + "\"";
            if (ReferenceEquals(content, _editorScript))
            {
                _editorScriptETag = etag;
            }

            return etag;
        }

        // If-None-Match may list several tags, and proxies that compress may mark ours weak (W/"...").
        internal static bool Matches(string ifNoneMatch, string etag)
        {
            if (string.IsNullOrWhiteSpace(ifNoneMatch))
            {
                return false;
            }

            return ifNoneMatch.Split(',')
                .Select(t => t.Trim())
                .Select(t => t.StartsWith("W/", StringComparison.Ordinal) ? t.Substring(2) : t)
                .Any(t => t == "*" || t == etag);
        }

        private static JsonElement EmptyObject()
        {
            using var doc = JsonDocument.Parse("{}");
            return doc.RootElement.Clone();
        }

        // The saved theme settings (appearance only, nothing sensitive). Plugin configuration itself needs an
        // administrator, but every user's browser needs these for personal themes and the automatic accent.
        [AllowAnonymous]
        [HttpGet("settings")]
        [Produces("application/json")]
        public IActionResult GetSettings()
        {
            var config = Plugin.Instance.Configuration;
            // Serialize properly so a damaged SettingsJson can't make the whole response invalid (every user's
            // browser reads this); fall back to no settings, i.e. the defaults.
            JsonElement settings;
            try
            {
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(config.SettingsJson) ? "{}" : config.SettingsJson);
                settings = doc.RootElement.ValueKind == JsonValueKind.Object ? doc.RootElement.Clone() : EmptyObject();
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "[ThemeBuilder] The saved theme settings are not valid JSON; serving the defaults.");
                settings = EmptyObject();
            }

            string json = JsonSerializer.Serialize(new { version = Plugin.VersionText, cssVersion = config.CssVersion ?? "", settings });
            return Cached(json, "application/json");
        }

        // How adding the script to the web client went (registration with File Transformation and the periodic check),
        // for the plugin page and the editor's Diagnostics. Administrators only: it carries server error messages.
        [HttpGet("status")]
        [Authorize(Policy = Policies.RequiresElevation)]
        [Produces("application/json")]
        public IActionResult GetStatus()
        {
            Response.Headers.CacheControl = "no-cache";
            return Content(JsonSerializer.Serialize(new { version = Plugin.VersionText, injection = InjectionStatus.Snapshot() }), "application/json");
        }
    }
}
