using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Primitives;

namespace Salmandyar.API.Services;

/// <summary>
/// ارائه‌دهنده فایل استاتیک که مسیرهای مدارک محرمانه را پنهان می‌کند.
/// حتی اگر فایل مدرکی به‌صورت فیزیکی زیر <c>wwwroot</c> باقی مانده باشد،
/// این لایه اجازه سرو شدن آن را از طریق مسیر عمومی نمی‌دهد و درخواست به
/// Endpoint امن و احراز هویت‌شده هدایت می‌شود.
/// </summary>
public sealed class PublicUploadsFileProvider : IFileProvider
{
    private static readonly string[] BlockedPrefixes =
    [
        "uploads/patient-profiles",
        "uploads/caregiver-profiles"
    ];

    private readonly IFileProvider _inner;

    public PublicUploadsFileProvider(IFileProvider inner) => _inner = inner;

    public IFileInfo GetFileInfo(string subpath) =>
        IsBlocked(subpath) ? new NotFoundFileInfo(subpath) : _inner.GetFileInfo(subpath);

    public IDirectoryContents GetDirectoryContents(string subpath) =>
        IsBlocked(subpath) ? NotFoundDirectoryContents.Singleton : _inner.GetDirectoryContents(subpath);

    public IChangeToken Watch(string filter) => _inner.Watch(filter);

    private static bool IsBlocked(string? subpath)
    {
        var normalized = (subpath ?? string.Empty).TrimStart('/').Replace('\\', '/');
        foreach (var prefix in BlockedPrefixes)
        {
            if (normalized.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }
}
