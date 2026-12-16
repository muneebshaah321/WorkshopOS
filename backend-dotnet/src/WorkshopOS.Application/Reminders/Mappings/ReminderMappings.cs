using WorkshopOS.Application.Reminders.DTOs;
using WorkshopOS.Domain.Reminders;

namespace WorkshopOS.Application.Reminders.Mappings;

public static class ReminderMappings
{
    public static ServiceReminderDto ToDto(this ServiceReminder r)
    {
        return new ServiceReminderDto(
            r.Id,
            r.ClientId,
            r.ClientId,
            r.ClientName,
            r.VehicleId,
            r.VehicleId,
            r.VehicleName,
            r.Type,
            r.Type,
            r.CustomLabel,
            r.DueDate,
            r.NotificationMethod,
            r.Notes,
            r.Status,
            r.CompletedAt,
            r.LastNotifiedAt,
            r.IsDemo,
            r.CreatedAtUtc,
            r.UpdatedAtUtc);
    }
}

