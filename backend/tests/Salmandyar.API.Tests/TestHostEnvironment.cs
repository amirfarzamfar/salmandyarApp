using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace Salmandyar.API.Tests;

/// <summary>
/// پیاده‌سازی سبک از IHostEnvironment برای تست کنترلرها بدون راه‌اندازی وب‌سرور.
/// </summary>
internal sealed class TestHostEnvironment : IHostEnvironment
{
    public string EnvironmentName { get; set; } = Environments.Development;
    public string ApplicationName { get; set; } = "Salmandyar.API.Tests";
    public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
    public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
}
