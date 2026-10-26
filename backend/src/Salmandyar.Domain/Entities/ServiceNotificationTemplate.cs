namespace Salmandyar.Domain.Entities;

public class ServiceNotificationTemplate
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }

    public ServiceNotificationChannel Channel { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? EmailSubject { get; set; }

    public bool IsActive { get; set; } = true;

    public string? CreatedById { get; set; }
    public virtual User? CreatedBy { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }

    public virtual ICollection<ServiceNotificationTemplateRecipient> Recipients { get; set; } = new List<ServiceNotificationTemplateRecipient>();
}
