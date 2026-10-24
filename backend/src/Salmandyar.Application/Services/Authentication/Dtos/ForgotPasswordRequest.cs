namespace Salmandyar.Application.Services.Authentication.Dtos;

public class ForgotPasswordRequest
{
    public string Identifier { get; set; } = string.Empty;

    /// <summary>
    /// کانال دریافت کد (sms یا email). در صورت خالی بودن، از نوع شناسه استنتاج می‌شود.
    /// </summary>
    public string? Channel { get; set; }
}
