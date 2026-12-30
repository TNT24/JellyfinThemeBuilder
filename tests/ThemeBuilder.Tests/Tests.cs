using System.Text.Json.Nodes;
using JellyfinThemeBuilder;
using JellyfinThemeBuilder.Api;
using Xunit;

// Plugin.Instance is shared, so nothing here runs side by side.
[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace ThemeBuilder.Tests;

public class BrandingSyncTests
{
    private const string Own = "/* my theme */\n@import url('https://cdn.example.com/elegantfin.css');\n.x { color: red; }\n@import \"https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap\" screen;";

    private static int Count(string text, string part) => text.Split(part).Length - 1;

    [Fact]
    public void KeepsTheAdminsCssAndPutsItsImportsFirst()
    {
        string css = BrandingSync.Merge(Own, ".theme { color: blue; }")!;
        Assert.StartsWith("@import url('https://cdn.example.com/elegantfin.css');\n@import \"https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap\" screen;\n\n" + BrandingSync.Start, css);
        Assert.True(css.IndexOf(".x { color: red; }", StringComparison.Ordinal) > css.IndexOf(BrandingSync.End, StringComparison.Ordinal));
        Assert.Contains("/* my theme */", css);
    }

    [Fact]
    public void ChangesNothingWhenAlreadyInPlace()
    {
        string css = BrandingSync.Merge(Own, ".t {}")!;
        Assert.Null(BrandingSync.Merge(css, ".t {}"));
        Assert.Null(BrandingSync.Merge(css.Replace("\n", "\r\n") + "\r\n", ".t {}"));
        Assert.Null(BrandingSync.Merge(Own, ""));
    }

    [Fact]
    public void ReplacesTheBlockInsteadOfAddingOne()
    {
        string css = BrandingSync.Merge(BrandingSync.Merge(Own, ".old {}"), ".new {}")!;
        Assert.Equal(1, Count(css, BrandingSync.Start));
        Assert.DoesNotContain(".old {}", css);
    }

    [Fact]
    public void LeavesAnImportInsideACommentAlone()
    {
        string css = BrandingSync.Merge("/* @import url(old.css); */\n.y {}", ".t {}")!;
        Assert.True(css.IndexOf("/* @import url(old.css); */", StringComparison.Ordinal) > css.IndexOf(BrandingSync.End, StringComparison.Ordinal));
    }

    [Fact]
    public void DropsTheOldManualImport() => Assert.DoesNotContain("style.css", BrandingSync.Merge("@import url('/ThemeBuilder/style.css');\n.z {}", ".t {}"));

    [Fact]
    public void SurvivesAStrayEndMarker()
    {
        string css = BrandingSync.Merge(BrandingSync.End + "\n.a {}\n" + BrandingSync.Start + "\n.old {}\n" + BrandingSync.End, ".t {}")!;
        Assert.Equal(1, Count(css, BrandingSync.Start));
        Assert.DoesNotContain(".old {}", css);
    }
}

public class ThemeEngineTests
{
    private readonly ThemeEngine _engine = new();

    [Fact]
    public void BuildsEveryPreset()
    {
        var presets = JsonNode.Parse(_engine.Presets())!.AsArray();
        Assert.True(presets.Count >= 8);
        foreach (var preset in presets)
        {
            string settings = _engine.Normalise(preset!["settings"]!.ToJsonString());
            string tv = _engine.BuildCss(settings, false), browser = _engine.BuildCss(settings, true);
            Assert.True(tv.Length > 1000);
            // Old TVs don't know the variables; browsers need them for the accent from artwork.
            Assert.DoesNotContain("var(--tbt-", tv);
            Assert.Contains("var(--tbt-", browser);
        }
    }

    [Fact]
    public void ScriptsCannotReachDotNet() => Assert.ThrowsAny<Exception>(() => new Jint.Engine().Evaluate("System.IO.File.ReadAllText('x')"));

    [Fact]
    public void UnsafeValuesNeverReachTheCss()
    {
        string settings = _engine.Normalise("""{"AccentColor":"red;} body{display:none","BorderRadius":"1em} html{color:lime","CustomFontFamily":"X'); } body { top: 9px","LoginWelcomeText":"\"; } body { top: 8px"}""");
        string css = _engine.BuildCss(settings, false);
        Assert.DoesNotContain("body{display:none", css);
        Assert.DoesNotContain("html{color:lime", css);
        Assert.DoesNotContain("X');", css);
        // The quote in the welcome text stays inside its string.
        Assert.DoesNotMatch("(?<!\\\\)\"; \\} body \\{ top: 8px", css);
    }

    [Fact]
    public void ScriptsAreComplete()
    {
        foreach (string script in new[] { WebAssets.Runtime, WebAssets.Editor, WebAssets.ThemeScript })
        {
            Assert.True(script.Length > 5000);
            Assert.DoesNotContain("__TB_VERSION__", script);
        }

        Assert.DoesNotContain("function buildCss", WebAssets.Runtime);
        Assert.True(WebAssets.EditorCss.Length > 1000);
    }
}

public class ThemeServiceTests
{
    private readonly TestServer _server = new();

    private static ScheduleEntry Entry(string start, string end, string theme = "preset:Nord", bool enabled = true)
        => new() { Theme = theme, Start = start, End = end, Enabled = enabled };

    [Theory]
    [InlineData("12-01", "12-26", "2026-12-01", true)]
    [InlineData("12-01", "12-26", "2026-12-26", true)]
    [InlineData("12-01", "12-26", "2026-12-27", false)]
    [InlineData("12-20", "01-06", "2026-12-31", true)]
    [InlineData("12-20", "01-06", "2027-01-06", true)]
    [InlineData("12-20", "01-06", "2027-01-07", false)]
    [InlineData("02-29", "02-29", "2028-02-29", true)]
    [InlineData("13-01", "12-31", "2026-12-31", false)]
    public void ScheduleDays(string start, string end, string day, bool shows)
        => Assert.Equal(shows, ThemeService.Scheduled(new[] { Entry(start, end) }, DateTime.Parse(day, System.Globalization.CultureInfo.InvariantCulture)) != null);

    [Fact]
    public void FirstEnabledScheduleWins()
    {
        var list = new[] { Entry("01-01", "12-31", "preset:Nord", false), Entry("01-01", "12-31", "preset:Minimal"), Entry("01-01", "12-31", "preset:Nord") };
        Assert.Equal("preset:Minimal", ThemeService.Scheduled(list, DateTime.Now)!.Theme);
    }

    [Fact]
    public void NothingSavedLeavesJellyfinAlone()
    {
        _server.Themes.Apply();
        Assert.Equal("", _server.Themes.StyleCss());
        Assert.True(string.IsNullOrEmpty(_server.Branding.CustomCss));
    }

    [Fact]
    public void SavingBuildsTheThemeForBrowsersAndTvs()
    {
        _server.Branding.CustomCss = ".mine {}";
        _server.Themes.Save("""{"AccentColor":"#e50914"}""");
        Assert.Contains("#e50914", _server.Themes.StyleCss());
        Assert.Contains("#e50914", _server.Branding.CustomCss);
        Assert.EndsWith(".mine {}", _server.Branding.CustomCss);
        Assert.True(_server.Themes.BrandingInSync());
        Assert.Equal(Plugin.VersionText, _server.Plugin.Configuration.CssVersion);
    }

    [Fact]
    public void HistoryKeepsTheLastFifteenDifferentThemes()
    {
        for (int i = 10; i < 30; i++) _server.Themes.Save($$"""{"AccentColor":"#0000{{i}}"}""");
        _server.Themes.Save("""{"AccentColor":"#000029"}""");
        var history = _server.Plugin.Configuration.History;
        Assert.Equal(15, history.Length);
        Assert.Contains("#000028", history[0].SettingsJson);
    }

    [Fact]
    public void ScheduledThemeReplacesTheEverydayOneAndBack()
    {
        _server.Themes.Save("""{"AccentColor":"#e50914"}""");
        Assert.Null(_server.Themes.SaveSchedule(new[] { Entry("01-01", "12-31") }));
        Assert.Contains("#88c0d0", _server.Themes.StyleCss());
        Assert.Contains("#88c0d0", _server.Branding.CustomCss);
        Assert.Null(_server.Themes.SaveSchedule(Array.Empty<ScheduleEntry>()));
        Assert.DoesNotContain("#88c0d0", _server.Themes.StyleCss());
    }

    [Fact]
    public void RefusesABadSchedule()
    {
        Assert.NotNull(_server.Themes.SaveSchedule(new[] { Entry("02-30", "03-01") }));
        Assert.NotNull(_server.Themes.SaveSchedule(new[] { Entry("01-01", "03-01", "theme:gone") }));
        Assert.Empty(_server.Plugin.Configuration.Schedule);
    }

    [Fact]
    public void DeletingAThemeDropsItsSchedule()
    {
        var theme = _server.Themes.SaveTheme(null, "Xmas", false, """{"AccentColor":"#c0392b"}""")!;
        _server.Themes.SaveSchedule(new[] { Entry("01-01", "12-31", "theme:" + theme.Id) });
        Assert.True(_server.Themes.DeleteTheme(theme.Id));
        Assert.Empty(_server.Plugin.Configuration.Schedule);
        Assert.False(_server.Themes.DeleteTheme(theme.Id));
    }

    [Fact]
    public void UsersOnlyGetSharedThemesAndOnlyWhenAllowed()
    {
        var secret = _server.Themes.SaveTheme(null, "Draft", false, """{"AccentColor":"#111abc"}""")!;
        var shared = _server.Themes.SaveTheme(null, "Shared", true, """{"AccentColor":"#222abc"}""")!;
        _server.Themes.Save("""{"AccentColor":"#e50914"}""");
        Assert.Empty(_server.Themes.UserThemes());
        Assert.DoesNotContain("#222abc", _server.Themes.StyleCss("theme:" + shared.Id));
        _server.Themes.Save("""{"AccentColor":"#e50914","AllowUserThemes":true}""");
        Assert.Contains("#222abc", _server.Themes.StyleCss("theme:" + shared.Id));
        Assert.DoesNotContain("#111abc", _server.Themes.StyleCss("theme:" + secret.Id));
    }

    [Fact]
    public void AStoredThemeThatCannotBeReadFallsBackToDefaults()
    {
        _server.Plugin.Configuration.SettingsJson = "{ broken";
        Assert.Contains("#00a4dc", _server.Themes.StyleCss());
    }
}

public class WebClientTests
{
    private static string Inject(string html) => Plugin.InjectThemeEditorScript(new PatchRequestPayload { Contents = html });

    [Fact]
    public void AddsTheThemeAndScriptOnce()
    {
        string html = Inject("<html><head><title>x</title></head><body><p>y</p></body></html>");
        Assert.Contains("../ThemeBuilder/style.css\">", html);
        Assert.Contains("../ThemeBuilder/editor.js\"></script></body>", html);
        Assert.Equal(html, Inject(html));
    }

    [Theory]
    [InlineData("")]
    [InlineData("(self.webpackChunk=self.webpackChunk||[]).push([[1],{}]);")]
    public void LeavesAnythingElseAlone(string contents) => Assert.Equal(contents, Inject(contents));

    [Fact]
    public void ETagsMatchTheWayBrowsersSendThem()
    {
        string tag = CssController.ETagFor("a");
        Assert.NotEqual(tag, CssController.ETagFor("b"));
        Assert.True(CssController.Matches(tag, tag));
        Assert.True(CssController.Matches("\"other\", W/" + tag, tag));
        Assert.False(CssController.Matches("\"other\"", tag));
        Assert.False(CssController.Matches("", tag));
    }

    [Fact]
    public void AFailedStatusClearsWhenTheScriptIsSeenAgain()
    {
        InjectionStatus.Set("failed", "boom");
        InjectionStatus.Checked(false, null);
        Assert.Equal("failed", InjectionStatus.State);
        InjectionStatus.Checked(true, null);
        Assert.Equal("registered", InjectionStatus.State);
        Assert.Null(InjectionStatus.Error);
    }

    [Fact]
    public void TheChangelogStartsWithThisVersion()
    {
        using var reader = new StreamReader(typeof(Plugin).Assembly.GetManifestResourceStream("JellyfinThemeBuilder.Configuration.configPage.html")!);
        string page = reader.ReadToEnd();
        int first = page.IndexOf("<summary>", page.IndexOf("tbc-changelog\">", StringComparison.Ordinal), StringComparison.Ordinal);
        Assert.StartsWith("<summary>" + Plugin.VersionText + " ", page.Substring(first));
    }
}
