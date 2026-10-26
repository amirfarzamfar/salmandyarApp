using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.PatientServices;

public class ServiceNotificationTemplateService : IServiceNotificationTemplateService
{
    private readonly ApplicationDbContext _context;

    public ServiceNotificationTemplateService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<ServiceNotificationTemplateDto>> GetAllAsync(
        bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.ServiceNotificationTemplates
            .Include(t => t.Recipients)
            .AsQueryable();

        if (isActive.HasValue)
            query = query.Where(t => t.IsActive == isActive.Value);

        var templates = await query
            .OrderByDescending(t => t.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return templates.Select(MapToDto).ToList();
    }

    public async Task<ServiceNotificationTemplateDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var template = await _context.ServiceNotificationTemplates
            .Include(t => t.Recipients)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        return template == null ? null : MapToDto(template);
    }

    public async Task<ServiceNotificationTemplateDto> CreateAsync(
        CreateServiceNotificationTemplateDto dto,
        string? currentUserId = null,
        CancellationToken cancellationToken = default)
    {
        var template = new ServiceNotificationTemplate
        {
            Name = dto.Name,
            Description = dto.Description,
            Channel = dto.Channel,
            Title = dto.Title,
            Message = dto.Message,
            EmailSubject = dto.EmailSubject,
            IsActive = dto.IsActive,
            CreatedById = currentUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        if (dto.Recipients != null)
        {
            var order = 0;
            foreach (var r in dto.Recipients)
            {
                template.Recipients.Add(new ServiceNotificationTemplateRecipient
                {
                    DisplayName = r.Name,
                    Role = r.Role,
                    PhoneNumber = r.PhoneNumber,
                    Email = r.Email,
                    UserId = r.UserId,
                    RecipientType = r.RecipientType,
                    OrderIndex = order++
                });
            }
        }

        _context.ServiceNotificationTemplates.Add(template);
        await _context.SaveChangesAsync(cancellationToken);

        return MapToDto(template);
    }

    public async Task<ServiceNotificationTemplateDto> UpdateAsync(
        int id,
        UpdateServiceNotificationTemplateDto dto,
        CancellationToken cancellationToken = default)
    {
        var template = await _context.ServiceNotificationTemplates
            .Include(t => t.Recipients)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (template == null)
            throw new KeyNotFoundException($"الگوی اعلان با شناسه {id} یافت نشد.");

        template.Name = dto.Name;
        template.Description = dto.Description;
        template.Channel = dto.Channel;
        template.Title = dto.Title;
        template.Message = dto.Message;
        template.EmailSubject = dto.EmailSubject;
        template.IsActive = dto.IsActive;
        template.UpdatedAtUtc = DateTime.UtcNow;

        // Replace recipients
        _context.ServiceNotificationTemplateRecipients.RemoveRange(template.Recipients);
        template.Recipients.Clear();

        if (dto.Recipients != null)
        {
            var order = 0;
            foreach (var r in dto.Recipients)
            {
                template.Recipients.Add(new ServiceNotificationTemplateRecipient
                {
                    DisplayName = r.Name,
                    Role = r.Role,
                    PhoneNumber = r.PhoneNumber,
                    Email = r.Email,
                    UserId = r.UserId,
                    RecipientType = r.RecipientType,
                    OrderIndex = order++
                });
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        return MapToDto(template);
    }

    public async Task DeleteAsync(int id, CancellationToken cancellationToken = default)
    {
        var template = await _context.ServiceNotificationTemplates
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (template == null)
            throw new KeyNotFoundException($"الگوی اعلان با شناسه {id} یافت نشد.");

        _context.ServiceNotificationTemplates.Remove(template);
        await _context.SaveChangesAsync(cancellationToken);
    }

    private static ServiceNotificationTemplateDto MapToDto(ServiceNotificationTemplate t) => new()
    {
        Id = t.Id,
        Name = t.Name,
        Description = t.Description,
        Channel = t.Channel,
        Title = t.Title,
        Message = t.Message,
        EmailSubject = t.EmailSubject,
        IsActive = t.IsActive,
        CreatedAtUtc = t.CreatedAtUtc,
        UpdatedAtUtc = t.UpdatedAtUtc,
        Recipients = t.Recipients
            .OrderBy(r => r.OrderIndex)
            .Select(r => new ServiceNotificationTemplateRecipientDto
            {
                Id = r.Id,
                Name = r.DisplayName,
                Role = r.Role,
                PhoneNumber = r.PhoneNumber,
                Email = r.Email,
                UserId = r.UserId,
                RecipientType = r.RecipientType
            }).ToList()
    };
}
