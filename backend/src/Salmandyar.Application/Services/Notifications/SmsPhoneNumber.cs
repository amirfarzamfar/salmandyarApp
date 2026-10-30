using System.Text;

namespace Salmandyar.Application.Services.Notifications;

/// <summary>کمک‌کننده نرمال‌سازی و اعتبارسنجی شماره موبایل ایرانی.</summary>
public static class SmsPhoneNumber
{
    /// <summary>نرمال‌سازی شماره موبایل به قالب 09XXXXXXXXX. در صورت نامعتبر بودن خالی برمی‌گرداند.</summary>
    public static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

        var sb = new StringBuilder(value.Length);
        foreach (var ch in value.Trim())
        {
            var mapped = MapDigit(ch);
            if (mapped is >= '0' and <= '9')
            {
                sb.Append(mapped);
            }
        }

        var digits = sb.ToString();
        if (digits.Length == 0) return string.Empty;

        // حذف پیش‌شماره بین‌المللی
        if (digits.StartsWith("0098", StringComparison.Ordinal))
        {
            digits = "0" + digits[4..];
        }
        else if (digits.StartsWith("98", StringComparison.Ordinal) && digits.Length >= 12)
        {
            digits = "0" + digits[2..];
        }
        else if (digits.StartsWith('9') && digits.Length == 10)
        {
            digits = "0" + digits;
        }

        return IsValid(digits) ? digits : string.Empty;
    }

    public static bool IsValid(string? normalized) =>
        !string.IsNullOrWhiteSpace(normalized) &&
        normalized.Length == 11 &&
        normalized.StartsWith("09", StringComparison.Ordinal) &&
        normalized.All(char.IsDigit);

    private static char MapDigit(char ch) => ch switch
    {
        >= '\u06F0' and <= '\u06F9' => (char)('0' + (ch - '\u06F0')), // ارقام فارسی
        >= '\u0660' and <= '\u0669' => (char)('0' + (ch - '\u0660')), // ارقام عربی
        _ => ch
    };
}
