namespace Salmandyar.Application.Services.Authentication.Dtos;

public class ResetPasswordRequest
{
    /// <summary>
    /// توکن یک‌بارمصرفی که پس از تأیید کد بازیابی صادر می‌شود.
    /// </summary>
    public string ResetToken { get; set; } = string.Empty;

    public string NewPassword { get; set; } = string.Empty;
}
