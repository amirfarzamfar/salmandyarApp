using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.DTOs.Users;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Notifications;

/// <summary>
/// پیاده‌سازی ماژول «مدیریت اعلان‌های پیامکی».
/// تنظیمات هر رویداد را در جدول اختصاصی SmsNotificationRules ذخیره می‌کند و برای ارسال واقعی
/// از سرویس پیامک موجود پروژه استفاده می‌کند (بدون هیچ سرویس یا Provider جدید).
/// </summary>
public class SmsNotificationService : ISmsNotificationService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly ApplicationDbContext _context;
    private readonly INotificationSettingsService _notificationSettingsService;

    public SmsNotificationService(
        ApplicationDbContext context,
        INotificationSettingsService notificationSettingsService)
    {
        _context = context;
        _notificationSettingsService = notificationSettingsService;
    }

    public async Task<SmsNotificationMetadataDto> GetMetadataAsync()
    {
        var settings = await _notificationSettingsService.GetSettingsEntityAsync();

        return new SmsNotificationMetadataDto
        {
            RecipientRoleOptions = SmsNotificationEventCatalog.BuildRecipientRoleOptions(),
            RegistrationRoleOptions = SmsNotificationEventCatalog.BuildRegistrationRoleOptions(),
            SmsConfigured = settings.SmsEnabled,
            SmsProvider = string.IsNullOrWhiteSpace(settings.SmsProvider) ? "LogOnly" : settings.SmsProvider
        };
    }

    public async Task<List<SmsNotificationRuleDto>> GetRulesAsync()
    {
        var result = new List<SmsNotificationRuleDto>();
        foreach (var definition in SmsNotificationEventCatalog.Definitions)
        {
            var entity = await GetOrCreateEntityAsync(definition.EventKey);
            result.Add(MapToDto(definition, entity));
        }
        return result;
    }

    public async Task<SmsNotificationRuleDto> GetRuleAsync(string eventKey)
    {
        var definition = SmsNotificationEventCatalog.Find(eventKey)
            ?? throw new InvalidOperationException("رویداد درخواستی در ماژول اعلان‌های پیامکی وجود ندارد.");
        var entity = await GetOrCreateEntityAsync(definition.EventKey);
        return MapToDto(definition, entity);
    }

    public async Task<SmsNotificationRuleDto> UpdateRuleAsync(string eventKey, UpdateSmsNotificationRuleDto dto, string? updatedByUserId)
    {
        var definition = SmsNotificationEventCatalog.Find(eventKey)
            ?? throw new InvalidOperationException("رویداد درخواستی در ماژول اعلان‌های پیامکی وجود ندارد.");

        var entity = await GetOrCreateEntityAsync(definition.EventKey);

        var recipientRoles = (dto.RecipientRoles ?? new List<string>())
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        var invalidRoles = recipientRoles
            .Where(r => !SmsNotificationEventCatalog.RecipientRoleKeys.Contains(r, StringComparer.OrdinalIgnoreCase))
            .ToList();
        if (invalidRoles.Count > 0)
        {
            throw new InvalidOperationException($"نقش گیرنده نامعتبر است: {string.Join(", ", invalidRoles)}");
        }

        var triggerRoles = (dto.TriggerRoles ?? new List<string>())
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (triggerRoles.Count > 0)
        {
            if (!definition.SupportsTriggerRoles)
            {
                throw new InvalidOperationException("این رویداد از تعیین نقش‌های محرک ثبت‌نام پشتیبانی نمی‌کند.");
            }

            var invalidTrigger = triggerRoles
                .Where(r => !SmsNotificationEventCatalog.RegistrationRoleKeys.Contains(r, StringComparer.OrdinalIgnoreCase))
                .ToList();
            if (invalidTrigger.Count > 0)
            {
                throw new InvalidOperationException($"نقش محرک ثبت‌نام نامعتبر است: {string.Join(", ", invalidTrigger)}");
            }
        }

        var userIds = (dto.RecipientUserIds ?? new List<string>())
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (userIds.Count > 0)
        {
            var existingUserIds = await _context.Users
                .Where(u => userIds.Contains(u.Id))
                .Select(u => u.Id)
                .ToListAsync();
            var missing = userIds.Except(existingUserIds, StringComparer.OrdinalIgnoreCase).ToList();
            if (missing.Count > 0)
            {
                throw new InvalidOperationException("یک یا چند کاربر انتخاب‌شده در سیستم یافت نشد.");
            }
        }

        var manualRecipients = new List<ManualSmsRecipientDto>();
        var manualMobiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var manual in dto.ManualRecipients ?? new List<ManualSmsRecipientDto>())
        {
            var mobile = SmsPhoneNumber.Normalize(manual.Mobile);
            if (string.IsNullOrWhiteSpace(mobile))
            {
                throw new InvalidOperationException($"شماره موبایل مخاطب دستی «{manual.FullName}» نامعتبر است.");
            }

            if (!manualMobiles.Add(mobile))
            {
                throw new InvalidOperationException($"شماره موبایل {mobile} به‌صورت تکراری در مخاطبان دستی ثبت شده است.");
            }

            manualRecipients.Add(new ManualSmsRecipientDto
            {
                FirstName = (manual.FirstName ?? string.Empty).Trim(),
                LastName = (manual.LastName ?? string.Empty).Trim(),
                Mobile = mobile
            });
        }

        var totalRecipients = recipientRoles.Count + userIds.Count + manualRecipients.Count;
        if (totalRecipients == 0 && dto.IsEnabled)
        {
            throw new InvalidOperationException("برای فعال‌سازی اعلان، حداقل یک گیرنده (نقش، کاربر یا مخاطب دستی) انتخاب کنید.");
        }

        var template = (dto.SmsTemplate ?? string.Empty).Trim();
        if (dto.IsEnabled && string.IsNullOrWhiteSpace(template))
        {
            throw new InvalidOperationException("متن پیامک نمی‌تواند خالی باشد.");
        }

        entity.IsEnabled = dto.IsEnabled;
        entity.SmsTemplate = template;
        entity.RecipientRolesJson = JsonSerializer.Serialize(recipientRoles, JsonOptions);
        entity.RecipientUserIdsJson = JsonSerializer.Serialize(userIds, JsonOptions);
        entity.ManualRecipientsJson = JsonSerializer.Serialize(manualRecipients, JsonOptions);
        entity.TriggerRolesJson = JsonSerializer.Serialize(triggerRoles, JsonOptions);
        entity.MaxRecipients = Math.Clamp(dto.MaxRecipients <= 0 ? 50 : dto.MaxRecipients, 1, 200);
        entity.SendToBale = dto.SendToBale;
        entity.UpdatedAt = DateTime.UtcNow;
        entity.UpdatedByUserId = updatedByUserId;

        await _context.SaveChangesAsync();
        return MapToDto(definition, entity);
    }

    public async Task<List<SmsResolvedRecipientDto>> GetResolvedRecipientsAsync(string eventKey)
    {
        var definition = SmsNotificationEventCatalog.Find(eventKey)
            ?? throw new InvalidOperationException("رویداد درخواستی در ماژول اعلان‌های پیامکی وجود ندارد.");
        var entity = await GetOrCreateEntityAsync(definition.EventKey);
        return await ResolveRecipientsAsync(entity);
    }

    public async Task<List<SmsRecipientCandidateDto>> SearchUsersAsync(string? query, int take = 20)
    {
        var normalizedTake = Math.Clamp(take, 1, 50);
        var term = query?.Trim() ?? string.Empty;

        var usersQuery = _context.Users.AsNoTracking();
        if (term.Length > 0)
        {
            usersQuery = usersQuery.Where(u =>
                u.FirstName.Contains(term) ||
                u.LastName.Contains(term) ||
                (u.PhoneNumber != null && u.PhoneNumber.Contains(term)));
        }

        var users = await usersQuery
            .OrderBy(u => u.FirstName)
            .ThenBy(u => u.LastName)
            .Take(normalizedTake)
            .Select(u => new UserLite
            {
                Id = u.Id,
                FirstName = u.FirstName,
                LastName = u.LastName,
                PhoneNumber = u.PhoneNumber
            })
            .ToListAsync();

        return await ProjectCandidatesAsync(users);
    }

    public async Task<List<SmsRecipientCandidateDto>> GetUsersByIdsAsync(IEnumerable<string> ids)
    {
        var idList = (ids ?? Enumerable.Empty<string>())
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(200)
            .ToList();

        if (idList.Count == 0)
        {
            return new List<SmsRecipientCandidateDto>();
        }

        var users = await _context.Users
            .AsNoTracking()
            .Where(u => idList.Contains(u.Id))
            .Select(u => new UserLite
            {
                Id = u.Id,
                FirstName = u.FirstName,
                LastName = u.LastName,
                PhoneNumber = u.PhoneNumber
            })
            .ToListAsync();

        return await ProjectCandidatesAsync(users);
    }

    public async Task<List<SmsRecipientCandidateDto>> GetUsersByRolesAsync(IEnumerable<string> roles)
    {
        var roleList = (roles ?? Enumerable.Empty<string>())
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Where(r => SmsNotificationEventCatalog.RecipientRoleKeys
                .Contains(r, StringComparer.OrdinalIgnoreCase))
            .ToList();

        if (roleList.Count == 0)
        {
            return new List<SmsRecipientCandidateDto>();
        }

        var rows = await _context.Users
            .AsNoTracking()
            .Join(_context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { u, ur.RoleId })
            .Join(_context.Roles, x => x.RoleId, r => r.Id, (x, r) => new { x.u, RoleName = r.Name! })
            .Where(x => roleList.Contains(x.RoleName))
            .Select(x => new
            {
                x.u.Id,
                x.u.FirstName,
                x.u.LastName,
                x.u.PhoneNumber
            })
            .Distinct()
            .OrderBy(x => x.FirstName)
            .ThenBy(x => x.LastName)
            .ToListAsync();

        var users = rows.Select(r => new UserLite
        {
            Id = r.Id,
            FirstName = r.FirstName,
            LastName = r.LastName,
            PhoneNumber = r.PhoneNumber
        }).ToList();

        return await ProjectCandidatesAsync(users);
    }

    private async Task<List<SmsRecipientCandidateDto>> ProjectCandidatesAsync(List<UserLite> users)
    {
        if (users.Count == 0)
        {
            return new List<SmsRecipientCandidateDto>();
        }

        var ids = users.Select(u => u.Id).ToList();
        var roleMap = await _context.UserRoles
            .Where(ur => ids.Contains(ur.UserId))
            .Join(_context.Roles, ur => ur.RoleId, r => r.Id, (ur, r) => new { ur.UserId, r.Name })
            .ToListAsync();

        return users.Select(u => new SmsRecipientCandidateDto
        {
            UserId = u.Id,
            DisplayName = $"{u.FirstName} {u.LastName}".Trim(),
            Mobile = u.PhoneNumber,
            Roles = roleMap.Where(r => r.UserId == u.Id).Select(r => r.Name!).ToList()
        }).ToList();
    }

    private sealed class UserLite
    {
        public string Id { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
    }

    public async Task<PaginatedResult<SmsDeliveryLogDto>> GetLogsAsync(SmsDeliveryLogFilterDto filter)
    {
        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = Math.Clamp(filter.PageSize <= 0 ? 20 : filter.PageSize, 1, 100);

        var query = _context.NotificationDeliveryLogs
            .AsNoTracking()
            .Where(x => x.Channel == filter.Channel);

        if (!string.IsNullOrWhiteSpace(filter.EventKey))
        {
            query = query.Where(x => x.EventKey == filter.EventKey);
        }

        if (!string.IsNullOrWhiteSpace(filter.Mobile))
        {
            var normalized = SmsPhoneNumber.Normalize(filter.Mobile);
            var raw = filter.Mobile.Trim();
            query = query.Where(x => x.Recipient.Contains(raw) || (normalized != "" && x.Recipient == normalized));
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(x => x.Status == filter.Status.Value);
        }

        if (filter.From.HasValue)
        {
            var from = DateTime.SpecifyKind(filter.From.Value, DateTimeKind.Utc);
            query = query.Where(x => x.CreatedAtUtc >= from);
        }

        if (filter.To.HasValue)
        {
            var to = DateTime.SpecifyKind(filter.To.Value, DateTimeKind.Utc);
            query = query.Where(x => x.CreatedAtUtc <= to);
        }

        var total = await query.CountAsync();

        var items = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new SmsDeliveryLogDto
            {
                Id = x.Id,
                CreatedAtUtc = x.CreatedAtUtc,
                EventKey = x.EventKey,
                EventDisplayName = x.EventDisplayName,
                Status = x.Status,
                Provider = x.Provider,
                Recipient = x.Recipient,
                RecipientName = x.RecipientName,
                Message = x.Message,
                ErrorMessage = x.ErrorMessage,
                ReferenceId = x.ReferenceId,
                RecipientUserId = x.RecipientUserId
            })
            .ToListAsync();

        return new PaginatedResult<SmsDeliveryLogDto>
        {
            Items = items,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    private async Task<SmsNotificationRule> GetOrCreateEntityAsync(string eventKey)
    {
        var definition = SmsNotificationEventCatalog.Find(eventKey)
            ?? throw new InvalidOperationException("رویداد درخواستی در ماژول اعلان‌های پیامکی وجود ندارد.");

        var entity = await _context.SmsNotificationRules
            .FirstOrDefaultAsync(x => x.EventKey == definition.EventKey);

        if (entity == null)
        {
            entity = new SmsNotificationRule
            {
                EventKey = definition.EventKey,
                DisplayName = definition.DisplayName,
                IsEnabled = false,
                SmsTemplate = definition.DefaultTemplate,
                RecipientRolesJson = "[]",
                RecipientUserIdsJson = "[]",
                ManualRecipientsJson = "[]",
                TriggerRolesJson = "[]",
                MaxRecipients = 50,
                UpdatedAt = DateTime.UtcNow
            };
            _context.SmsNotificationRules.Add(entity);
            await _context.SaveChangesAsync();
        }

        return entity;
    }

    private Task<List<SmsResolvedRecipientDto>> ResolveRecipientsAsync(SmsNotificationRule entity) =>
        SmsRecipientResolver.ResolveAsync(_context, entity);

    private static SmsNotificationRuleDto MapToDto(SmsNotificationEventDefinition definition, SmsNotificationRule entity)
    {
        return new SmsNotificationRuleDto
        {
            EventKey = definition.EventKey,
            DisplayName = definition.DisplayName,
            Description = definition.Description,
            IsEnabled = entity.IsEnabled,
            SmsTemplate = string.IsNullOrWhiteSpace(entity.SmsTemplate) ? definition.DefaultTemplate : entity.SmsTemplate,
            RecipientRoles = SmsRecipientResolver.Deserialize<List<string>>(entity.RecipientRolesJson),
            RecipientUserIds = SmsRecipientResolver.Deserialize<List<string>>(entity.RecipientUserIdsJson),
            ManualRecipients = SmsRecipientResolver.Deserialize<List<ManualSmsRecipientDto>>(entity.ManualRecipientsJson),
            TriggerRoles = SmsRecipientResolver.Deserialize<List<string>>(entity.TriggerRolesJson),
            MaxRecipients = entity.MaxRecipients <= 0 ? 50 : entity.MaxRecipients,
            SendToBale = entity.SendToBale,
            SupportsTriggerRoles = definition.SupportsTriggerRoles,
            Variables = definition.Variables.ToList(),
            UpdatedAt = entity.UpdatedAt,
            UpdatedByUserId = entity.UpdatedByUserId
        };
    }
}
