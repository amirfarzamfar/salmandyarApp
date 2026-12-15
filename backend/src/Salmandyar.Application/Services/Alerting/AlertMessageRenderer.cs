using System.Text;
using System.Text.RegularExpressions;

namespace Salmandyar.Application.Services.Alerting;

/// <summary>
/// رندر خالص متن پیام با جایگزینی متغیرهای <c>{{Var}}</c>.
/// در صورت نبود متغیر، مقدار خالی جایگزین می‌شود تا هیچ متن نشت‌نکرده‌ای باقی نماند.
/// متغیرهای پشتیبانی‌شده: PatientName، MetricName، MeasuredValue، Unit، Severity،
/// EventTime، CaregiverName، ActionLink (به‌صورت نام‌گذاری نام‌حساس به بزرگی/کوچکی).
/// </summary>
public class AlertMessageRenderer : IAlertMessageRenderer
{
    private static readonly Regex PlaceholderPattern =
        new(@"\{\{\s*(?<name>[A-Za-z0-9_]+)\s*\}\}", RegexOptions.Compiled);

    public string Render(string template, IReadOnlyDictionary<string, string> variables)
    {
        if (string.IsNullOrWhiteSpace(template))
        {
            return string.Empty;
        }

        var builder = new StringBuilder(template.Length);
        var index = 0;

        foreach (Match match in PlaceholderPattern.Matches(template))
        {
            if (match.Index > index)
            {
                builder.Append(template, index, match.Index - index);
            }

            var name = match.Groups["name"].Value;
            builder.Append(TryGet(variables, name, out var value) ? value : string.Empty);
            index = match.Index + match.Length;
        }

        if (index < template.Length)
        {
            builder.Append(template, index, template.Length - index);
        }

        return builder.ToString();
    }

    private static bool TryGet(IReadOnlyDictionary<string, string> variables, string key, out string value)
    {
        if (variables.TryGetValue(key, out value!))
        {
            return true;
        }

        foreach (var kv in variables)
        {
            if (string.Equals(kv.Key, key, StringComparison.OrdinalIgnoreCase))
            {
                value = kv.Value ?? string.Empty;
                return true;
            }
        }

        value = string.Empty;
        return false;
    }
}
