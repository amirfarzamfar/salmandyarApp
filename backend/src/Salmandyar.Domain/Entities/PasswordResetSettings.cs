namespace Salmandyar.Domain.Entities;

/// <summary>
/// تنظیمات مکانیزم بازیابی رمز عبور (فراموشی رمز) با کد تأیید یک‌بارمصرف.
/// این تنظیمات از پنل ادمین قابل مدیریت است و ساختار ورود فعلی کاربران را تغییر نمی‌دهد.
/// </summary>
public class PasswordResetSettings
{
    public int Id { get; set; }

    public bool IsEnabled { get; set; } = true;
    public bool AllowSms { get; set; } = true;
    public bool AllowEmail { get; set; } = true;

    public int CodeLength { get; set; } = 6;
    public int CodeExpiryMinutes { get; set; } = 5;
    public int ResendCooldownSeconds { get; set; } = 60;
    public int MaxVerifyAttempts { get; set; } = 5;
}
