using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت تقویم کاری، ظرفیت و بررسی در دسترس بودن ارائه‌دهنده.</summary>
public class ProviderAvailabilityService : IProviderAvailabilityService
{
    private readonly ApplicationDbContext _context;

    public ProviderAvailabilityService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<ProviderAvailabilityDto>> GetMyAvailabilityAsync(string userId)
    {
        var provider = await GetMyProviderAsync(userId);
        var items = await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.ProviderProfileId == provider.Id)
            .OrderBy(a => a.WeekDay).ThenBy(a => a.StartTime)
            .ToListAsync();
        return items.Select(Map).ToList();
    }

    public async Task<ProviderAvailabilityDto> AddAvailabilityAsync(string userId, CreateProviderAvailabilityDto dto)
    {
        var provider = await GetMyProviderAsync(userId);
        ValidateRange(dto.StartTime, dto.EndTime);

        var entity = new ProviderAvailability
        {
            Id = Guid.NewGuid(),
            ProviderProfileId = provider.Id,
            WeekDay = dto.WeekDay,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            Capacity = dto.Capacity < 1 ? 1 : dto.Capacity,
            IsActive = dto.IsActive,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.MarketplaceProviderAvailabilities.Add(entity);
        await _context.SaveChangesAsync();
        return Map(entity);
    }

    public async Task<ProviderAvailabilityDto> UpdateAvailabilityAsync(string userId, Guid id, UpdateProviderAvailabilityDto dto)
    {
        var provider = await GetMyProviderAsync(userId);
        var entity = await _context.MarketplaceProviderAvailabilities
            .FirstOrDefaultAsync(a => a.Id == id && a.ProviderProfileId == provider.Id)
            ?? throw new KeyNotFoundException("بازهٔ کاری یافت نشد.");

        ValidateRange(dto.StartTime, dto.EndTime);
        entity.WeekDay = dto.WeekDay;
        entity.StartTime = dto.StartTime;
        entity.EndTime = dto.EndTime;
        entity.Capacity = dto.Capacity < 1 ? 1 : dto.Capacity;
        entity.IsActive = dto.IsActive;
        entity.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return Map(entity);
    }

    public async Task DeleteAvailabilityAsync(string userId, Guid id)
    {
        var provider = await GetMyProviderAsync(userId);
        var entity = await _context.MarketplaceProviderAvailabilities
            .FirstOrDefaultAsync(a => a.Id == id && a.ProviderProfileId == provider.Id)
            ?? throw new KeyNotFoundException("بازهٔ کاری یافت نشد.");

        _context.MarketplaceProviderAvailabilities.Remove(entity);
        await _context.SaveChangesAsync();
    }

    public async Task<List<ProviderTimeOffDto>> GetMyTimeOffsAsync(string userId)
    {
        var provider = await GetMyProviderAsync(userId);
        var items = await _context.MarketplaceProviderTimeOffs.AsNoTracking()
            .Where(t => t.ProviderProfileId == provider.Id)
            .OrderBy(t => t.StartAt)
            .ToListAsync();
        return items.Select(MapTimeOff).ToList();
    }

    public async Task<ProviderTimeOffDto> AddTimeOffAsync(string userId, CreateProviderTimeOffDto dto)
    {
        var provider = await GetMyProviderAsync(userId);
        if (dto.EndAt <= dto.StartAt)
        {
            throw new InvalidOperationException("پایان بازه باید بعد از شروع باشد.");
        }

        var entity = new ProviderTimeOff
        {
            Id = Guid.NewGuid(),
            ProviderProfileId = provider.Id,
            StartAt = dto.StartAt,
            EndAt = dto.EndAt,
            Reason = dto.Reason,
            CreatedAt = DateTime.UtcNow
        };

        _context.MarketplaceProviderTimeOffs.Add(entity);
        await _context.SaveChangesAsync();
        return MapTimeOff(entity);
    }

    public async Task DeleteTimeOffAsync(string userId, Guid id)
    {
        var provider = await GetMyProviderAsync(userId);
        var entity = await _context.MarketplaceProviderTimeOffs
            .FirstOrDefaultAsync(t => t.Id == id && t.ProviderProfileId == provider.Id)
            ?? throw new KeyNotFoundException("بازهٔ مرخصی یافت نشد.");

        _context.MarketplaceProviderTimeOffs.Remove(entity);
        await _context.SaveChangesAsync();
    }

    public async Task<ProviderCalendarDto> GetMyCalendarAsync(string userId)
    {
        var provider = await GetMyProviderAsync(userId);

        var slots = await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.ProviderProfileId == provider.Id)
            .OrderBy(a => a.WeekDay).ThenBy(a => a.StartTime)
            .ToListAsync();

        var timeOffs = await _context.MarketplaceProviderTimeOffs.AsNoTracking()
            .Where(t => t.ProviderProfileId == provider.Id && t.EndAt >= DateTime.UtcNow)
            .OrderBy(t => t.StartAt)
            .ToListAsync();

        var now = DateTime.UtcNow;
        var bookings = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.ProviderProfileId == provider.Id
                && b.ScheduledStartAt >= now
                && b.Status != MarketplaceBookingStatus.Cancelled
                && b.Status != MarketplaceBookingStatus.NoShow)
            .OrderBy(b => b.ScheduledStartAt)
            .Take(50)
            .ToListAsync();

        return new ProviderCalendarDto
        {
            ProviderProfileId = provider.Id,
            WeeklySlots = slots.Select(Map).ToList(),
            TimeOffs = timeOffs.Select(MapTimeOff).ToList(),
            UpcomingBookings = bookings.Select(b => new ProviderCalendarBookingDto
            {
                BookingId = b.Id,
                Code = b.Code,
                Title = b.Title,
                ScheduledStartAt = b.ScheduledStartAt,
                DurationMinutes = b.DurationMinutes,
                Status = b.Status
            }).ToList()
        };
    }

    public async Task<ProviderSlotCheckResultDto> CheckSlotAsync(Guid providerProfileId, ProviderSlotCheckDto dto)
    {
        var duration = dto.DurationMinutes <= 0 ? 60 : dto.DurationMinutes;
        var result = new ProviderSlotCheckResultDto();

        var (available, reason) = await EvaluateSlotAsync(providerProfileId, dto.StartAt, duration);
        result.IsAvailable = available;
        result.Reason = reason;

        if (!available)
        {
            result.SuggestedSlots = await SuggestSlotsAsync(providerProfileId, dto.StartAt, duration, 3);
        }

        return result;
    }

    // ================= Helpers =================

    private async Task<(bool Available, string? Reason)> EvaluateSlotAsync(Guid providerProfileId, DateTime startAt, int durationMinutes)
    {
        var endAt = startAt.AddMinutes(durationMinutes);

        if (await _context.MarketplaceProviderTimeOffs.AsNoTracking().AnyAsync(t =>
                t.ProviderProfileId == providerProfileId && t.StartAt < endAt && t.EndAt > startAt))
        {
            return (false, "این بازه در مرخصی ارائه‌دهنده قرار دارد.");
        }

        var slots = await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.ProviderProfileId == providerProfileId && a.IsActive && a.WeekDay == ToWeekDay(startAt))
            .ToListAsync();

        var fits = slots.Any(s => s.StartTime <= startAt.TimeOfDay && s.EndTime >= endAt.TimeOfDay);
        if (!fits)
        {
            return (false, "درخواست خارج از ساعات کاری ارائه‌دهنده است.");
        }

        var conflict = await _context.MarketplaceBookings.AsNoTracking().AnyAsync(b =>
            !b.IsDeleted && b.ProviderProfileId == providerProfileId
            && b.Status != MarketplaceBookingStatus.Cancelled
            && b.Status != MarketplaceBookingStatus.NoShow
            && b.ScheduledStartAt != null
            && b.ScheduledStartAt < endAt
            && b.ScheduledStartAt.Value.AddMinutes(b.DurationMinutes ?? 60) > startAt);

        if (conflict)
        {
            return (false, "در این بازه رزرو دیگری ثبت شده است.");
        }

        return (true, null);
    }

    private async Task<List<ProviderSlotDto>> SuggestSlotsAsync(Guid providerProfileId, DateTime from, int durationMinutes, int count)
    {
        var suggestions = new List<ProviderSlotDto>();
        var slots = await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.ProviderProfileId == providerProfileId && a.IsActive)
            .ToListAsync();

        if (slots.Count == 0) return suggestions;

        var cursor = from.Date;
        for (var day = 0; day < 14 && suggestions.Count < count; day++)
        {
            var date = cursor.AddDays(day);
            var weekday = ToWeekDay(date);
            var daySlots = slots.Where(s => s.WeekDay == weekday).OrderBy(s => s.StartTime);

            foreach (var slot in daySlots)
            {
                var candidate = date.Add(slot.StartTime);
                if (candidate <= DateTime.UtcNow) continue;

                var candidateEnd = candidate.AddMinutes(durationMinutes);
                if (candidateEnd.TimeOfDay > slot.EndTime) continue;

                var (ok, _) = await EvaluateSlotAsync(providerProfileId, candidate, durationMinutes);
                if (ok)
                {
                    suggestions.Add(new ProviderSlotDto { StartAt = candidate, EndAt = candidateEnd });
                    break;
                }
            }
        }

        return suggestions;
    }

    private static MarketplaceWeekDay ToWeekDay(DateTime dateTime) => (MarketplaceWeekDay)(((int)dateTime.DayOfWeek + 1) % 7);

    private static void ValidateRange(TimeSpan start, TimeSpan end)
    {
        if (end <= start)
        {
            throw new InvalidOperationException("ساعت پایان باید بعد از ساعت شروع باشد.");
        }
    }

    private async Task<MarketplaceProviderProfile> GetMyProviderAsync(string userId) =>
        await _context.MarketplaceProviderProfiles.FirstOrDefaultAsync(p => p.UserId == userId)
        ?? throw new InvalidOperationException("ابتدا پروفایل ارائه‌دهندهٔ خود را تکمیل کنید.");

    private static ProviderAvailabilityDto Map(ProviderAvailability a) => new()
    {
        Id = a.Id,
        ProviderProfileId = a.ProviderProfileId,
        WeekDay = a.WeekDay,
        StartTime = a.StartTime,
        EndTime = a.EndTime,
        Capacity = a.Capacity,
        IsActive = a.IsActive
    };

    private static ProviderTimeOffDto MapTimeOff(ProviderTimeOff t) => new()
    {
        Id = t.Id,
        ProviderProfileId = t.ProviderProfileId,
        StartAt = t.StartAt,
        EndAt = t.EndAt,
        Reason = t.Reason,
        CreatedAt = t.CreatedAt
    };
}
