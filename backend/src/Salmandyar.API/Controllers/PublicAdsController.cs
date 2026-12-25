using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;

namespace Salmandyar.API.Controllers;

/// <summary>نمایش عمومی آگهی‌های منتشرشده برای همه کاربران.</summary>
[AllowAnonymous]
[ApiController]
[Route("api/public/ads")]
public class PublicAdsController : ControllerBase
{
    private readonly IAdPublicService _publicService;
    private readonly IAdContactRequestService _contactRequestService;

    public PublicAdsController(
        IAdPublicService publicService,
        IAdContactRequestService contactRequestService)
    {
        _publicService = publicService;
        _contactRequestService = contactRequestService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<AdListingListItemDto>), 200)]
    public async Task<IActionResult> GetPublished([FromQuery] AdPublicQueryDto query)
    {
        var result = await _publicService.GetPublishedPagedAsync(query);
        return Ok(result);
    }

    [HttpGet("categories")]
    [ProducesResponseType(typeof(List<AdCategoryDto>), 200)]
    public async Task<IActionResult> GetCategories()
    {
        var result = await _publicService.GetPublicCategoriesAsync();
        return Ok(result);
    }

    [HttpGet("{slug}")]
    [ProducesResponseType(typeof(AdPublicListingDetailDto), 200)]
    [ProducesResponseType(404)]
    [ProducesResponseType(410)]
    public async Task<IActionResult> GetBySlug(string slug)
    {
        // اطلاعات تماس (بله/شماره) تنها وقتی برگردانده می‌شود که درخواست با توکن معتبر آمده باشد.
        var includeContact = User.Identity?.IsAuthenticated ?? false;
        var result = await _publicService.GetBySlugAsync(slug, includeContact);
        if (result != null) return Ok(result);

        // آگهی «منقضی‌شده» وجود داشته و باید به‌صورت دائمی از ایندکس حذف شود؛
        // اما آگهی «حذف‌شده/ناموجود» فقط 404 می‌گیرد.
        if (await _publicService.IsSlugExpiredAsync(slug))
        {
            return StatusCode(StatusCodes.Status410Gone);
        }

        return NotFound();
    }

    [HttpGet("id/{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var includeContact = User.Identity?.IsAuthenticated ?? false;
        var result = await _publicService.GetByIdAsync(id, includeContact);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("id/{id:guid}/view")]
    public async Task<IActionResult> RegisterView(Guid id)
    {
        await _publicService.RegisterViewAsync(id);
        return NoContent();
    }

    [HttpPost("contact-requests")]
    [ProducesResponseType(typeof(AdContactRequestCreatedDto), 200)]
    public async Task<IActionResult> SubmitContactRequest([FromBody] CreateAdContactRequestDto dto)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var userAgent = Request.Headers.UserAgent.ToString();

        try
        {
            var result = await _contactRequestService.SubmitAsync(dto, ip, userAgent);
            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("sitemap")]
    public async Task<IActionResult> GetSitemap([FromQuery] int maxItems = 5000)
    {
        var result = await _publicService.GetSitemapItemsAsync(maxItems);
        return Ok(result);
    }
}
