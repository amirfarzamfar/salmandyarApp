using System.Globalization;
using System.Text;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>ابزارهای کمکی ماژول نیازمندی‌ها (اسلاگ، برچسب‌های فارسی و قالب‌بندی مبلغ).</summary>
public static class AdHelpers
{
    /// <summary>ساخت اسلاگ با حفظ حروف فارسی و افزودن کد آگهی برای یکتایی.</summary>
    public static string BuildSlug(string title, string code)
    {
        var normalized = NormalizePersian(title);
        var sb = new StringBuilder();
        var lastDash = false;

        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(char.ToLowerInvariant(ch));
                lastDash = false;
            }
            else if (ch is ' ' or '-' or '_' or '.' or ',' or '،' or '؛')
            {
                if (!lastDash && sb.Length > 0)
                {
                    sb.Append('-');
                    lastDash = true;
                }
            }
        }

        var slug = sb.ToString().Trim('-');
        if (string.IsNullOrWhiteSpace(slug))
        {
            slug = "ad";
        }

        if (slug.Length > 200)
        {
            slug = slug[..200].Trim('-');
        }

        return $"{slug}-{code}".ToLowerInvariant();
    }

    public static string NormalizePersian(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

        var sb = new StringBuilder(value.Length);
        foreach (var ch in value)
        {
            sb.Append(ch switch
            {
                'ي' => 'ی',
                'ك' => 'ک',
                '\u200c' => ' ',
                '\u200f' => ' ',
                '\u200e' => ' ',
                _ => ch
            });
        }

        return sb.ToString().Trim();
    }

    public static string FormatMoney(decimal value) =>
        value.ToString("N0", CultureInfo.InvariantCulture).Replace(",", "،");

    public static string AdTypeLabel(AdType type) => type switch
    {
        AdType.Employment => "استخدام و فرصت شغلی",
        AdType.Care => "مراقبت و درخواست نیرو",
        AdType.MedicalService => "خدمات پزشکی و پرستاری",
        AdType.Equipment => "تجهیزات و ملزومات پزشکی",
        AdType.Cooperation => "همکاری و مشارکت",
        _ => "نیازمندی"
    };

    public static string? CooperationTypeLabel(AdCooperationType? type) => type switch
    {
        AdCooperationType.FullTime => "تمام‌وقت",
        AdCooperationType.PartTime => "پاره‌وقت",
        AdCooperationType.ShiftWork => "شیفتی",
        AdCooperationType.NightShift => "شبانه",
        AdCooperationType.FullDayNight => "شبانه‌روزی",
        AdCooperationType.Hourly => "ساعتی",
        AdCooperationType.DailyWage => "روزمزد",
        AdCooperationType.Shift12Hours => "شیفت ۱۲ ساعته",
        AdCooperationType.Shift24Hours => "شیفت ۲۴ ساعته",
        AdCooperationType.Contract => "قراردادی",
        AdCooperationType.Project => "پروژه‌ای",
        _ => null
    };

    public static string? SalaryUnitLabel(AdSalaryUnit? unit) => unit switch
    {
        AdSalaryUnit.Monthly => "ماهانه",
        AdSalaryUnit.Daily => "روزانه",
        AdSalaryUnit.Hourly => "ساعتی",
        AdSalaryUnit.PerSession => "هر جلسه",
        AdSalaryUnit.PerShift => "هر شیفت",
        AdSalaryUnit.Yearly => "سالانه",
        _ => null
    };

    public static string GenderLabel(AdGenderRequirement gender) => gender switch
    {
        AdGenderRequirement.Male => "آقا",
        AdGenderRequirement.Female => "خانم",
        _ => "بدون محدودیت"
    };

    public static string DutyLabel(AdDuty duty) => duty.DutyType switch
    {
        AdDutyType.GeneralCare => "مراقبت عمومی",
        AdDutyType.VitalSignsMonitoring => "کنترل علائم حیاتی",
        AdDutyType.BloodSugarMonitoring => "کنترل قند خون",
        AdDutyType.Injections => "تزریقات",
        AdDutyType.WoundDressing => "پانسمان",
        AdDutyType.Catheterization => "سونداژ",
        AdDutyType.BathingAssistance => "کمک در استحمام",
        AdDutyType.FeedingAssistance => "کمک در غذا خوردن",
        AdDutyType.MobilityAssistance => "کمک در تحرک",
        AdDutyType.PatientTransfer => "جابه‌جایی بیمار",
        AdDutyType.MedicationManagement => "رسیدگی به داروها طبق نسخه",
        AdDutyType.Housekeeping => "امور منزل",
        AdDutyType.Cooking => "آشپزی",
        AdDutyType.ElderlyCompanionship => "همراهی سالمند",
        AdDutyType.Companionship => "همدمی",
        AdDutyType.NightCare => "مراقبت شبانه",
        AdDutyType.DailyStatusReport => "گزارش وضعیت روزانه",
        _ => string.IsNullOrWhiteSpace(duty.CustomText) ? "سایر موارد" : duty.CustomText!
    };

    public static string StatusLabel(AdStatus status) => status switch
    {
        AdStatus.Draft => "پیش‌نویس",
        AdStatus.PendingApproval => "در انتظار تأیید",
        AdStatus.Approved => "تأییدشده",
        AdStatus.Published => "منتشرشده",
        AdStatus.Rejected => "ردشده",
        AdStatus.Expired => "منقضی‌شده",
        AdStatus.Archived => "بایگانی‌شده",
        AdStatus.Cancelled => "لغوشده",
        _ => status.ToString()
    };
}
