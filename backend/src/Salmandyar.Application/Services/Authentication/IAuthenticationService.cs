using Salmandyar.Application.Services.Authentication.Dtos;

namespace Salmandyar.Application.Services.Authentication;

public interface IAuthenticationService
{
    Task<AuthenticationResponse> RegisterAsync(RegisterRequest request);
    Task<AuthenticationResponse> LoginAsync(LoginRequest request);
    Task LogoutAsync(string userId);
    Task RequestOtpLoginAsync(RequestOtpLoginRequest request);
    Task<AuthenticationResponse> VerifyOtpLoginAsync(VerifyOtpLoginRequest request);
    Task ChangePasswordAsync(ChangePasswordRequest request);
    Task ForgotPasswordAsync(ForgotPasswordRequest request);
    Task<PasswordResetVerifyResponse> VerifyPasswordResetCodeAsync(VerifyPasswordResetCodeRequest request);
    Task ResetPasswordAsync(ResetPasswordRequest request);
}
