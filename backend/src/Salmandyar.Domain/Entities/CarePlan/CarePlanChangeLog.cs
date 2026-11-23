namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>تاریخچه تغییرات سطح فیلد برای برنامه و اجزای بالینی آن</summary>
public class CarePlanChangeLog
{
    public long Id { get; set; }

    public int CarePlanId { get; set; }

    public string EntityName { get; set; } = string.Empty;
    public string? EntityId { get; set; }

    /// <summary>Create, Update, Publish, Delete, Execute, Approve, Skip, ...</summary>
    public string Action { get; set; } = string.Empty;

    public string? OldValueJson { get; set; }
    public string? NewValueJson { get; set; }
    public string? Reason { get; set; }

    public string ActorUserId { get; set; } = string.Empty;
    public string ActorName { get; set; } = string.Empty;
    public string ActorRole { get; set; } = string.Empty;
    public string? IpAddress { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
