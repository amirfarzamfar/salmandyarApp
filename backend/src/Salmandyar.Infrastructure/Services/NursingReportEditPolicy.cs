namespace Salmandyar.Infrastructure.Services;

/// <summary>
/// سیاست مشترک پنجرهٔ ویرایش گزارش پرستاری:
/// هر پرستار تنها تا یک ساعت پس از پایان شیفتی که گزارش در آن ثبت شده اجازه ویرایش دارد.
/// </summary>
internal static class NursingReportEditPolicy
{
    private static readonly TimeZoneInfo IranTz = ResolveIranTimeZone();

    private static TimeZoneInfo ResolveIranTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Iran Standard Time");
        }
        catch
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Tehran");
        }
    }

    /// <summary>
    /// آیا گزارش با شیفت و زمان ثبت مشخص، هنوز در بازهٔ ویرایش (تا یک ساعت پس از پایان شیفت) قرار دارد؟
    /// </summary>
    public static bool IsWithinEditWindow(string? shift, DateTime createdAtUtc, DateTimeOffset nowUtc)
    {
        var shiftEnd = GetShiftEnd(shift, createdAtUtc);
        if (shiftEnd == null) return false;
        return nowUtc <= shiftEnd.Value.AddHours(1);
    }

    private static DateTimeOffset? GetShiftEnd(string? shift, DateTime createdAtUtc)
    {
        var createdUtc = new DateTimeOffset(DateTime.SpecifyKind(createdAtUtc, DateTimeKind.Utc));
        var createdIran = TimeZoneInfo.ConvertTime(createdUtc, IranTz);

        var dayStart = GetShiftBounds(shift, createdIran.Date, out var end);
        if (dayStart == null) return null;

        // شیفت شب ممکن است به بامداد روز بعد کشیده شود؛ در این حالت شیفت روز قبل مرجع است.
        if (createdIran < dayStart.Value)
        {
            var prevStart = GetShiftBounds(shift, createdIran.Date.AddDays(-1), out var prevEnd);
            if (prevStart != null && createdIran >= prevStart.Value)
            {
                return prevEnd;
            }
        }

        return end;
    }

    private static DateTimeOffset? GetShiftBounds(string? shift, DateTime date, out DateTimeOffset end)
    {
        var offset = IranTz.GetUtcOffset(date);
        var dayStart = new DateTimeOffset(date.Year, date.Month, date.Day, 0, 0, 0, offset);

        switch (shift)
        {
            case "Morning":
            {
                var start = dayStart.AddHours(7);
                end = start.AddHours(6);
                return start;
            }
            case "Evening":
            {
                var start = dayStart.AddHours(13);
                end = start.AddHours(6);
                return start;
            }
            case "Night":
            {
                var start = dayStart.AddHours(19);
                end = start.AddHours(12);
                return start;
            }
            default:
                end = dayStart;
                return null;
        }
    }
}
