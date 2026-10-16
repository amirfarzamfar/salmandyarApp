namespace Salmandyar.Domain.Entities;

public class ServiceNotificationTemplateRecipient
{
    public int Id { get; set; }

    public int TemplateId { get; set; }
    public virtual ServiceNotificationTemplate Template { get; set; } = null!;

    public string DisplayName { get; set; } = string.Empty;
    public string? Role { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public string? UserId { get; set; }
    public virtual User? User { get; set; }

    public ServiceNotificationRecipientType RecipientType { get; set; } = ServiceNotificationRecipientType.All;

    public int OrderIndex { get; set; }
}
