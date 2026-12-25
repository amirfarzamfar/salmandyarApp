using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.Users;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// عملیات حساب کاربر جاری (Self-Service).
/// این کنترلر فقط امکاناتی را ارائه می‌دهد که کاربر روی حساب خودش انجام می‌دهد و
/// هویت کاربر منحصراً از توکن استخراج می‌شود (نه از ورودی کلاینت).
/// هدف اصلی: تأمین مسیر «حذف حساب» موردنیاز Google Play.
/// </summary>
[ApiController]
[Route("api/account")]
[Authorize]
public class AccountController : ControllerBase
{
    private readonly IUserManagementService _userService;

    public AccountController(IUserManagementService userService)
    {
        _userService = userService;
    }

    /// <summary>
    /// حذف حساب کاربر جاری همراه با داده‌های مرتبط.
    /// برای جلوگیری از حذف ناخواسته، تأیید صریح («DELETE») در بدنه لازم است.
    /// </summary>
    [HttpPost("delete")]
    public async Task<IActionResult> DeleteMyAccount([FromBody] DeleteOwnAccountRequest request)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized();
        }

        if (request is null || !string.Equals(request.Confirm?.Trim(), "DELETE", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new { error = "برای حذف حساب، تأیید صریح لازم است." });
        }

        try
        {
            await _userService.DeleteOwnAccountAsync(userId);
            return Ok(new { message = "حساب کاربری شما و داده‌های مرتبط حذف شد." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            // در صورت وجود وابستگی‌های غیرقابل‌حذف، پیام قابل‌فهم برگردانده می‌شود.
            return Conflict(new { error = ex.Message });
        }
    }
}

/// <summary>درخواست حذف حساب کاربر جاری.</summary>
public sealed class DeleteOwnAccountRequest
{
    /// <summary>برای تأیید حذف باید مقدار «DELETE» ارسال شود.</summary>
    public string? Confirm { get; set; }
}
