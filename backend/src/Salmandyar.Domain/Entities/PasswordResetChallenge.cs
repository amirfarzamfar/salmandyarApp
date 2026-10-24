namespace Salmandyar.Domain.Entities;

/// <summary>
/// چالش بازیابی رمز عبور. کد تأیید به‌صورت هش ذخیره می‌شود، یک‌بارمصرف است
/// و پس از تأیید موفق، یک توکن بازیابی موقت (هش‌شده) برای مرحله تعیین رمز جدید صادر می‌شود.
/// </summary>
public class PasswordResetChallenge
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string Identifier { get; set; } = string.Empty;
    public string DeliveryChannel { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime SentAtUtc { get; set; }
    public DateTime? ConsumedAtUtc { get; set; }

    // توکن یک‌بارمصرف مرحله تعیین رمز جدید (پس از تأیید موفق کد)
    public string? ResetTokenHash { get; set; }
    public DateTime? ResetTokenExpiresAtUtc { get; set; }
    public DateTime? ResetTokenConsumedAtUtc { get; set; }
}
