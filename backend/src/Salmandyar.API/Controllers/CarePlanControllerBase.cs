using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// پایه کنترلرهای ماژول برنامه مراقبتی: ساخت <see cref="CarePlanActor"/>،
/// بررسی مجوز و نگاشت خطاها/اعتبارسنجی.
/// </summary>
[Authorize]
[ApiController]
public abstract class CarePlanControllerBase : ControllerBase
{
    /// <summary>زمینه کاربر جاری (UserId + نقش‌ها) مطابق الگوی موجود پروژه.</summary>
    protected CarePlanActor Actor => new(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty,
        User.Identity?.Name ?? User.FindFirstValue(ClaimTypes.Name) ?? string.Empty,
        User.FindAll(ClaimTypes.Role).Select(x => x.Value).ToArray());

    /// <summary>بررسی مجوز؛ SuperAdmin/Admin و مالک/مدیر سازمان همیشه مجاز هستند.</summary>
    protected bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin) ||
        User.IsInRole(Roles.OrganizationOwner) ||
        User.IsInRole(Roles.OrganizationAdmin);

    /// <summary>اعتبارسنجی DTO با FluentValidation ثبت‌شده؛ در صورت نامعتبر بودن پاسخ ۴۰۰ برمی‌گرداند.</summary>
    protected async Task<IActionResult?> ValidateAsync<T>(T dto)
    {
        var validator = HttpContext.RequestServices.GetService<IValidator<T>>();
        if (validator is null) return null;

        var result = await validator.ValidateAsync(dto);
        if (result.IsValid) return null;

        return BadRequest(new { errors = result.Errors.Select(e => e.ErrorMessage) });
    }

    /// <summary>نگاشت استثناها به پاسخ HTTP؛ استثناهای ناشناخته به میان‌افزار سراسری واگذار می‌شوند.</summary>
    protected IActionResult HandleError(Exception ex) => ex switch
    {
        CarePlanException cpe => StatusCode(cpe.StatusCode, new { message = cpe.Message }),
        ValidationException ve => BadRequest(new { errors = ve.Errors.Select(e => e.ErrorMessage) }),
        _ => throw ex
    };
}
