using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// ثبت و مشاهدهٔ آگهی‌های کاربران عادی (درمانگران و متقاضیان خدمات).
/// مالک آگهی صرفاً از هویت احرازشدهٔ سمت سرور استخراج می‌شود و کاربر هرگز
/// نمی‌تواند آگهی به نام دیگری ثبت کند یا آگهی‌های دیگران را ببیند.
/// این آگهی‌ها با همان منطق موجود وارد وضعیت «در انتظار تأیید» شده و انتشار آن‌ها
/// فقط از مسیر پنل ادمین انجام می‌شود.
/// </summary>
[Authorize]
[ApiController]
[Route("api/ads/my-listings")]
public class MyAdListingsController : ControllerBase
{
    private readonly IAdListingService _service;

    public MyAdListingsController(IAdListingService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    /// <summary>انواع آگهی مجاز بر اساس نقش کاربری.</summary>
    private static readonly IReadOnlyCollection<AdType> CaregiverAllowedTypes = new[]
    {
        AdType.Care,
        AdType.MedicalService,
        AdType.Employment,
        AdType.Cooperation
    };

    private static readonly IReadOnlyCollection<AdType> RequesterAllowedTypes = new[]
    {
        AdType.Care,
        AdType.MedicalService
    };

    /// <summary>تعیین انواع آگهی مجاز کاربر بر اساس نقش؛ در صورت نبود نقش مجاز، null برگردانده می‌شود.</summary>
    private IReadOnlyCollection<AdType>? ResolveAllowedTypes()
    {
        // نقش‌های مدیریتی از این مسیر استفاده نمی‌کنند و باید از پنل ادمین آگهی ثبت کنند.
        if (User.IsInRole(Roles.SuperAdmin) || User.IsInRole(Roles.Admin) ||
            User.IsInRole(Roles.Manager) || User.IsInRole(Roles.Supervisor))
        {
            return null;
        }

        if (Roles.CaregiverPanelRoleSet.Any(User.IsInRole))
        {
            return CaregiverAllowedTypes;
        }

        if (Roles.PortalRoleSet.Any(User.IsInRole))
        {
            return RequesterAllowedTypes;
        }

        return null;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<AdMyListingItemDto>), 200)]
    public async Task<IActionResult> GetMyListings([FromQuery] AdMyListingQueryDto query)
    {
        var userId = ActorUserId;
        if (string.IsNullOrWhiteSpace(userId)) return Forbid();

        var result = await _service.GetMyListingsAsync(userId, query);
        return Ok(result);
    }

    [HttpPost]
    [ProducesResponseType(typeof(AdMyListingItemDto), 200)]
    public async Task<IActionResult> Create([FromBody] CreateMyAdListingDto dto)
    {
        var userId = ActorUserId;
        if (string.IsNullOrWhiteSpace(userId)) return Forbid();

        var allowedTypes = ResolveAllowedTypes();
        if (allowedTypes == null) return Forbid();

        try
        {
            var result = await _service.CreateMyListingAsync(dto, userId, allowedTypes);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }
}
