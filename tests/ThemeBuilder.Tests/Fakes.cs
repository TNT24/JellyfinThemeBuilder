using System.Reflection;
using JellyfinThemeBuilder;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Branding;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.Logging.Abstractions;

namespace ThemeBuilder.Tests;

// Stands in for a server interface: only the calls the handler knows do anything.
public class Fake<T> : DispatchProxy where T : class
{
    private Func<MethodInfo, object?[], object?> _handler = (_, _) => null;

    public static T Create(Func<MethodInfo, object?[], object?> handler)
    {
        T proxy = DispatchProxy.Create<T, Fake<T>>();
        ((Fake<T>)(object)proxy)._handler = handler;
        return proxy;
    }

    protected override object? Invoke(MethodInfo? method, object?[]? args)
    {
        object? result = _handler(method!, args ?? Array.Empty<object?>());
        Type type = method!.ReturnType;
        return result ?? (type.IsValueType && type != typeof(void) ? Activator.CreateInstance(type) : null);
    }
}

// A plugin and theme service on a server that only remembers its Custom CSS. Nothing is written to disk.
public sealed class TestServer
{
    public TestServer()
    {
        string dir = Path.Combine(Path.GetTempPath(), "tb-unit-tests");
        var paths = Fake<IApplicationPaths>.Create((m, _) => m.ReturnType == typeof(string) ? dir : null);
        var xml = Fake<IXmlSerializer>.Create((m, _) => m.Name.StartsWith("Deserialize", StringComparison.Ordinal) ? new PluginConfiguration() : null);
        Plugin = new Plugin(paths, xml, NullLogger<Plugin>.Instance);
        var config = Fake<IServerConfigurationManager>.Create((m, _) => m.Name == "GetConfiguration" ? Branding : null);
        Themes = new ThemeService(config, NullLogger<ThemeService>.Instance);
    }

    public BrandingOptions Branding { get; } = new();

    public Plugin Plugin { get; }

    public ThemeService Themes { get; }
}
