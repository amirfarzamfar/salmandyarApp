using Salmandyar.Application.Common.Interfaces;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// پیاده‌سازی زمینهٔ سیستمی با <see cref="AsyncLocal{T}"/>.
/// مقدار در جریان async به فراخوانی‌های فرزند منتقل می‌شود و با <see cref="Dispose"/> به مقدار قبلی بازمی‌گردد؛
/// بنابراین اجرای متوالی سازمان‌ها بدون نشت بین‌سازمانی انجام می‌شود.
/// </summary>
public sealed class AmbientCarePlanSystemScope : ICarePlanSystemScope
{
    private static readonly AsyncLocal<int?> AmbientOrganization = new();

    public bool IsActive => AmbientOrganization.Value is > 0;

    public int? OrganizationId => AmbientOrganization.Value is > 0 ? AmbientOrganization.Value : null;

    public IDisposable Enter(int organizationId)
    {
        if (organizationId <= 0)
            throw new ArgumentOutOfRangeException(nameof(organizationId), "شناسه سازمان برای زمینه سیستمی نامعتبر است.");

        var previous = AmbientOrganization.Value;
        AmbientOrganization.Value = organizationId;
        return new RestoreScope(previous);
    }

    /// <summary>شناسه سازمان فعال در زمینهٔ سیستمی (برای هلپر ایزوله‌سازی داده).</summary>
    internal static int? AmbientOrganizationId =>
        AmbientOrganization.Value is > 0 ? AmbientOrganization.Value : null;

    private sealed class RestoreScope : IDisposable
    {
        private readonly int? _previous;
        private bool _disposed;

        public RestoreScope(int? previous) => _previous = previous;

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            AmbientOrganization.Value = _previous;
        }
    }
}
