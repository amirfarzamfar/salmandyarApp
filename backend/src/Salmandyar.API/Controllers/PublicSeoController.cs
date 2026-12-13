using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Seo;
using Salmandyar.Application.Services.Seo;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فهرست عمومی ریدایرکت‌های فعال برای اعمال در لایهٔ وب (middleware فرانت‌اند).
/// هیچ اطلاعات داخلی/حساسی برگردانده نمی‌شود.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api/public/seo")]
public class PublicSeoController : ControllerBase
{
    private readonly ISeoRedirectService _service;

    public PublicSeoController(ISeoRedirectService service)
    {
        _service = service;
    }

    [HttpGet("redirects")]
    [ProducesResponseType(typeof(List<PublicSeoRedirectDto>), 200)]
    public async Task<IActionResult> GetRedirects()
    {
        // برای جلوگیری از کش ماندگار مقادیر قدیمی، اجازهٔ کش کوتاه‌مدت داده می‌شود.
        Response.Headers.CacheControl = "public, max-age=60";
        return Ok(await _service.GetActiveMapAsync());
    }
}
