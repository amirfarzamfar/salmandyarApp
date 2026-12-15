using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>کمک‌کننده‌های مشترک ماژول هشدار (تبدیل CSV، نگاشت شاخص↔مقدار، کانال پیش‌فرض).</summary>
internal static class AlertingHelpers
{
    public static List<NotificationDeliveryChannel> ParseChannels(string? csv)
    {
        var result = new List<NotificationDeliveryChannel>();
        if (string.IsNullOrWhiteSpace(csv)) return result;

        foreach (var token in csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (Enum.TryParse<NotificationDeliveryChannel>(token, ignoreCase: true, out var channel))
            {
                result.Add(channel);
            }
            else if (int.TryParse(token, out var numeric) && Enum.IsDefined(typeof(NotificationDeliveryChannel), numeric))
            {
                result.Add((NotificationDeliveryChannel)numeric);
            }
        }

        return result.Distinct().ToList();
    }

    public static string ChannelsCsv(IEnumerable<NotificationDeliveryChannel> channels) =>
        string.Join(",", channels.Distinct().Select(c => ((int)c).ToString()));

    public static List<AlertSeverity> ParseSeverities(string? csv)
    {
        var result = new List<AlertSeverity>();
        if (string.IsNullOrWhiteSpace(csv)) return result;

        foreach (var token in csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (Enum.TryParse<AlertSeverity>(token, ignoreCase: true, out var severity))
            {
                result.Add(severity);
            }
            else if (int.TryParse(token, out var numeric) && Enum.IsDefined(typeof(AlertSeverity), numeric))
            {
                result.Add((AlertSeverity)numeric);
            }
        }

        return result.Distinct().ToList();
    }

    public static string SeveritiesCsv(IEnumerable<AlertSeverity> severities) =>
        string.Join(",", severities.Distinct().Select(s => ((int)s).ToString()));

    /// <summary>کانال پیش‌فرض برای آیتم الگو (که خود کانالی ندارد).</summary>
    public static List<NotificationDeliveryChannel> DefaultChannels(AlertSeverity severity, bool isCriticalSafety)
    {
        var channels = new List<NotificationDeliveryChannel> { NotificationDeliveryChannel.InApp };
        if (isCriticalSafety || severity >= AlertSeverity.High)
        {
            channels.Add(NotificationDeliveryChannel.Sms);
        }
        return channels;
    }

    /// <summary>مقدار یک شاخص از یک ردیف علائم حیاتی؛ در صورت عدم وجود مقدار، null.</summary>
    public static double? GetMetricValue(VitalSign v, AlertMetric metric) => metric switch
    {
        AlertMetric.SystolicBloodPressure => v.SystolicBloodPressure,
        AlertMetric.DiastolicBloodPressure => v.DiastolicBloodPressure,
        AlertMetric.MeanArterialPressure => v.MeanArterialPressure,
        AlertMetric.PulseRate => v.PulseRate,
        AlertMetric.RespiratoryRate => v.RespiratoryRate,
        AlertMetric.BodyTemperature => v.BodyTemperature,
        AlertMetric.OxygenSaturation => v.OxygenSaturation,
        AlertMetric.BloodSugar => v.BloodSugar,
        AlertMetric.GlasgowComaScale => v.GlasgowComaScale,
        _ => null
    };

    public static string MetricDisplayName(AlertMetric metric) => metric switch
    {
        AlertMetric.SystolicBloodPressure => "فشار خون سیستولیک",
        AlertMetric.DiastolicBloodPressure => "فشار خون دیاستولیک",
        AlertMetric.MeanArterialPressure => "فشار متوسط شریانی",
        AlertMetric.PulseRate => "ضربان قلب",
        AlertMetric.RespiratoryRate => "تعداد تنفس",
        AlertMetric.BodyTemperature => "دمای بدن",
        AlertMetric.OxygenSaturation => "اشباع اکسیژن خون",
        AlertMetric.BloodSugar => "قند خون",
        AlertMetric.Weight => "وزن",
        AlertMetric.GlasgowComaScale => "مقیاس کمای گلاسکو",
        _ => metric.ToString()
    };

    public static string DefaultUnit(AlertMetric metric) => metric switch
    {
        AlertMetric.SystolicBloodPressure or AlertMetric.DiastolicBloodPressure or AlertMetric.MeanArterialPressure => "mmHg",
        AlertMetric.PulseRate => "bpm",
        AlertMetric.RespiratoryRate => "breaths/min",
        AlertMetric.BodyTemperature => "°C",
        AlertMetric.OxygenSaturation => "%",
        AlertMetric.BloodSugar => "mg/dL",
        AlertMetric.Weight => "kg",
        AlertMetric.GlasgowComaScale => "score",
        _ => string.Empty
    };

    public static bool ConsentAllows(AlertConsentStatus status) =>
        status is AlertConsentStatus.Granted or AlertConsentStatus.Unknown;
}
