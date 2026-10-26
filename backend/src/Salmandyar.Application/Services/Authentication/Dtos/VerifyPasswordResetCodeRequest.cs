namespace Salmandyar.Application.Services.Authentication.Dtos;

public class VerifyPasswordResetCodeRequest
{
    public string Identifier { get; set; } = string.Empty;
    public string? Channel { get; set; }
    public string Code { get; set; } = string.Empty;
}

public class PasswordResetVerifyResponse
{
    public string ResetToken { get; set; } = string.Empty;
    public int ExpiresInSeconds { get; set; }
    public string Message { get; set; } = string.Empty;
}
