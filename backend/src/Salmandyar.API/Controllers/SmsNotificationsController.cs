using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.DTOs.Users;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers
{
    /// <summary>
    /// ماژول «مدیریت اعلان‌های پیامکی»: تنظیمات هر رویداد، انتخاب گیرندگان،
    /// جست‌وجوی کاربران و گزارش تاریخچه ارسال. دسترسی محدود به نقش‌های مدیریتی مجاز.
    /// </summary>
    [ApiController]
    [Route("api/admin/sms-notifications")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public class SmsNotificationsController : ControllerBase
    {
        private readonly ISmsNotificationService _service;
        private readonly IBaleNotificationService _baleService;

        public SmsNotificationsController(ISmsNotificationService service, IBaleNotificationService baleService)
        {
            _service = service;
            _baleService = baleService;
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
            filter.Channel = NotificationDeliveryChannel.Sms;
            return Ok(await _service.GetLogsAsync(filter));
        }

        #region Bale

        [HttpGet("bale-settings")]
        public async Task<ActionResult<BaleNotificationSettingsDto>> GetBaleSettings()
        {
            return Ok(await _baleService.GetSettingsAsync());
        }

        [HttpPut("bale-settings")]
        public async Task<ActionResult<BaleNotificationSettingsDto>> UpdateBaleSettings([FromBody] UpdateBaleNotificationSettingsDto dto)
        {
            try
            {
                return Ok(await _baleService.UpdateSettingsAsync(dto));
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (DbUpdateException)
            {
                return BadRequest(new { error = "ذخیره تنظیمات ربات بله انجام نشد." });
            }
        }

        [HttpPost("bale-settings/test")]
        public async Task<ActionResult<BaleNotificationTestResultDto>> TestBaleConnection()
        {
            return Ok(await _baleService.TestConnectionAsync());
        }

        /// <summary>کشف شناسه عددی گروه‌ها/کانال‌ها (شامل کانال‌های خصوصی بدون یوزرنیم).</summary>
        [HttpPost("bale-settings/discover-chats")]
        public async Task<ActionResult<BaleDiscoverChatsResultDto>> DiscoverBaleChats()
        {
            return Ok(await _baleService.DiscoverChatsAsync());
        }

        /// <summary>ارسال پیام آزمایشی به مقاصد فعال بله و گزارش نتیجه هر مقصد.</summary>
        [HttpPost("bale-settings/send-test")]
        public async Task<ActionResult<BaleTestSendResultDto>> SendBaleTest([FromBody] SendBaleTestMessageDto? dto)
        {
            return Ok(await _baleService.SendTestAsync(dto ?? new SendBaleTestMessageDto()));
        }

        [HttpGet("bale-logs")]
        public async Task<ActionResult<PaginatedResult<SmsDeliveryLogDto>>> GetBaleLogs([FromQuery] SmsDeliveryLogFilterDto filter)
        {
            filter.Channel = NotificationDeliveryChannel.Bale;
            return Ok(await _service.GetLogsAsync(filter));
        }

        #endregion
    }
}
