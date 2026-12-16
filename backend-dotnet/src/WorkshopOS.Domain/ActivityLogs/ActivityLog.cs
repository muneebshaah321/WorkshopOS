using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.ActivityLogs;

public class ActivityLog : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int UserMaxLength = 150;
    public const int ActionMaxLength = 100;
    public const int DetailsMaxLength = 2000;
    public const int IpMaxLength = 50;

    public string User { get; private set; } = default!;
    public string Action { get; private set; } = default!;
    public string Details { get; private set; } = default!;
    public string? Ip { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    private ActivityLog() { }

    public ActivityLog(string? id, string user, string action, string details, string? ip = null)
    {
        Id = RecordIds.Normalize(id);
        User = Guard.NotNullOrWhiteSpace(user, "User", UserMaxLength);
        Action = Guard.NotNullOrWhiteSpace(action, "Action", ActionMaxLength);
        Details = Guard.NotNullOrWhiteSpace(details, "Details", DetailsMaxLength);
        Ip = string.IsNullOrWhiteSpace(ip) ? null : ip.Trim();
        CreatedAtUtc = DateTime.UtcNow;
    }
}

