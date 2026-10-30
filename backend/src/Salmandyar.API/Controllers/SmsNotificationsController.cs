using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.DTOs.Users;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers
{
    /// <summary>
    /// ماژول «مدیریت اعلان‌های پیامکی»: تنظیمات هر رویداد، انتخاب گیرندگان،
    /// جست‌وجوی کاربران و گزارش تاریخچه ارسال. دسترسی محدود به نقش‌های مدیریتی مجاز.
    /// </summary>
    [ApiController]
    [Route("api/admin/sms-notifications")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public class SmsNotificationsController : ControllerBase
    {
        private readonly ISmsNotificationService _service;

        public SmsNotificationsController(ISmsNotificationService service)
        {
            _service = service;
        }

        [HttpGet("metadata")]
        public async Task<ActionResult<SmsNotificationMetadataDto>> GetMetadata()
        {
            return Ok(await _service.GetMetadataAsync());
        }

        [HttpGet("rules")]
        public async Task<ActionResult<List<SmsNotificationRuleDto>>> GetRules()
        {
            return Ok(await _service.GetRulesAsync());
        }

        [HttpGet("rules/{eventKey}")]
        public async Task<ActionResult<SmsNotificationRuleDto>> GetRule(string eventKey)
        {
            try
            {
                return Ok(await _service.GetRuleAsync(eventKey));
            }
            catch (InvalidOperationException ex)
            {
                return NotFound(new { error = ex.Message });
            }
        }

        [HttpPut("rules/{eventKey}")]
        public async Task<ActionResult<SmsNotificationRuleDto>> UpdateRule(string eventKey, [FromBody] UpdateSmsNotificationRuleDto dto)
        {
            try
            {
                var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
                var rule = await _service.UpdateRuleAsync(eventKey, dto, userId);
                return Ok(rule);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (DbUpdateException)
            {
                return BadRequest(new { error = "ذخیره تنظیمات اعلان پیامکی انجام نشد." });
            }
        }

        [HttpGet("rules/{eventKey}/recipients")]
        public async Task<ActionResult<List<SmsResolvedRecipientDto>>> GetResolvedRecipients(string eventKey)
        {
            try
            {
                return Ok(await _service.GetResolvedRecipientsAsync(eventKey));
            }
            catch (InvalidOperationException ex)
            {
                return NotFound(new { error = ex.Message });
            }
        }

        [HttpGet("users")]
        public async Task<ActionResult<List<SmsRecipientCandidateDto>>> SearchUsers([FromQuery] string? query, [FromQuery] int take = 20)
        {
            return Ok(await _service.SearchUsersAsync(query, take));
        }

        [HttpGet("users/by-ids")]
        public async Task<ActionResult<List<SmsRecipientCandidateDto>>> GetUsersByIds([FromQuery] string? ids)
        {
            var idList = (ids ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            return Ok(await _service.GetUsersByIdsAsync(idList));
        }

        [HttpGet("users/by-roles")]
        public async Task<ActionResult<List<SmsRecipientCandidateDto>>> GetUsersByRoles([FromQuery] string? roles)
        {
            var roleList = (roles ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            return Ok(await _service.GetUsersByRolesAsync(roleList));
        }

        [HttpGet("logs")]
        public async Task<ActionResult<PaginatedResult<SmsDeliveryLogDto>>> GetLogs([FromQuery] SmsDeliveryLogFilterDto filter)
        {
            return Ok(await _service.GetLogsAsync(filter));
        }
    }
}
