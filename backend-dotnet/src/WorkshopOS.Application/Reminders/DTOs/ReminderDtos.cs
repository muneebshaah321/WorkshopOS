namespace WorkshopOS.Application.Reminders.DTOs;

public sealed record ServiceReminderDto(
    string Id,
    string ClientId,
    string Client,
    string? ClientName,
    string VehicleId,
    string Fleet,
    string? VehicleName,
    string Type,
    string ReminderType,
    string? CustomLabel,
    DateTime DueDate,
    string NotificationMethod,
    string? Notes,
    string Status,
    DateTime? CompletedAt,
    DateTime? LastNotifiedAt,
    bool IsDemo,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

