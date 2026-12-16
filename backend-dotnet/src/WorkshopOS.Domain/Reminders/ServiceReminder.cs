using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Reminders;

public class ServiceReminder : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int ClientIdMaxLength = 64;
    public const int VehicleIdMaxLength = 64;
    public const int TypeMaxLength = 100;
    public const int CustomLabelMaxLength = 150;
    public const int NotificationMethodMaxLength = 60;
    public const int StatusMaxLength = 40;
    public const int NotesMaxLength = 1000;

    public string ClientId { get; private set; } = default!;
    public string? ClientName { get; private set; }
    public string VehicleId { get; private set; } = default!;
    public string? VehicleName { get; private set; }
    public string Type { get; private set; } = "General Service";
    public string? CustomLabel { get; private set; }
    public DateTime DueDate { get; private set; }
    public string NotificationMethod { get; private set; } = "SMS & Email";
    public string? Notes { get; private set; }
    public string Status { get; private set; } = "Upcoming";
    public DateTime? CompletedAt { get; private set; }
    public DateTime? LastNotifiedAt { get; private set; }
    public bool IsDemo { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private ServiceReminder() { }

    public ServiceReminder(
        string? id,
        string clientId,
        string? clientName,
        string vehicleId,
        string? vehicleName,
        string? type,
        string? customLabel,
        DateTime dueDate,
        string? notificationMethod,
        string? notes,
        string? status,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Reminder id cannot exceed {IdMaxLength} characters.");
        ClientId = Guard.NotNullOrWhiteSpace(clientId, "Client", ClientIdMaxLength);
        ClientName = clientName;
        VehicleId = Guard.NotNullOrWhiteSpace(vehicleId, "Vehicle", VehicleIdMaxLength);
        VehicleName = vehicleName;
        Type = string.IsNullOrWhiteSpace(type) ? "General Service" : type.Trim();
        CustomLabel = string.IsNullOrWhiteSpace(customLabel) ? null : customLabel.Trim();
        DueDate = dueDate;
        NotificationMethod = string.IsNullOrWhiteSpace(notificationMethod) ? "SMS & Email" : notificationMethod.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "Upcoming" : status.Trim();
        IsDemo = isDemo;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(
        string clientId,
        string? clientName,
        string vehicleId,
        string? vehicleName,
        string? type,
        string? customLabel,
        DateTime dueDate,
        string? notificationMethod,
        string? notes,
        string? status,
        bool isDemo)
    {
        ClientId = Guard.NotNullOrWhiteSpace(clientId, "Client", ClientIdMaxLength);
        ClientName = clientName;
        VehicleId = Guard.NotNullOrWhiteSpace(vehicleId, "Vehicle", VehicleIdMaxLength);
        VehicleName = vehicleName;
        if (!string.IsNullOrWhiteSpace(type)) Type = type.Trim();
        CustomLabel = string.IsNullOrWhiteSpace(customLabel) ? null : customLabel.Trim();
        DueDate = dueDate;
        if (!string.IsNullOrWhiteSpace(notificationMethod)) NotificationMethod = notificationMethod.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        if (!string.IsNullOrWhiteSpace(status))
        {
            Status = status.Trim();
            if (Status.Equals("Completed", StringComparison.OrdinalIgnoreCase) && CompletedAt is null)
                CompletedAt = DateTime.UtcNow;
        }
        IsDemo = isDemo;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkCompleted(DateTime? when = null)
    {
        Status = "Completed";
        CompletedAt = when ?? DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void RecordNotification(DateTime? when = null)
    {
        LastNotifiedAt = when ?? DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

