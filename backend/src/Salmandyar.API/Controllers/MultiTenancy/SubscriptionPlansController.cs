using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت پلن‌های اشتراک پلتفرم (فقط Super Admin).</summary>
[Route("api/admin/subscription-plans")]
[ApiController]
[Authorize]
public class SubscriptionPlansController : ControllerBase
{
    private readonly ISubscriptionPlanService _plans;

    public SubscriptionPlansController(ISubscriptionPlanService plans)
    {
        _plans = plans;
    }

    [HttpGet]
    public async Task<ActionResult> GetAll([FromQuery] bool includeInactive = false)
        => Ok(await _plans.GetAllAsync(includeInactive));

    /// <summary>کاتالوگ ماژول‌های ممکن برای انتخاب در پلن اشتراک.</summary>
    [HttpGet("modules/catalog")]
    public ActionResult GetModuleCatalog() => Ok(_plans.GetModuleCatalog());

    [HttpGet("{id:int}")]
    public async Task<ActionResult<SubscriptionPlanDto>> GetById(int id)
    {
        var plan = await _plans.GetByIdAsync(id);
        return plan == null ? NotFound(new { error = "پلن یافت نشد." }) : Ok(plan);
    }

    [HttpPost]
    public async Task<ActionResult<SubscriptionPlanDto>> Create([FromBody] UpsertSubscriptionPlanDto dto)
        => StatusCode(StatusCodes.Status201Created, await _plans.CreateAsync(dto, CurrentUserId));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<SubscriptionPlanDto>> Update(int id, [FromBody] UpsertSubscriptionPlanDto dto)
        => Ok(await _plans.UpdateAsync(id, dto, CurrentUserId));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _plans.DeleteAsync(id, CurrentUserId);
        return NoContent();
    }

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}
