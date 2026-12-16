using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Domain.Appointments;

namespace WorkshopOS.Application.Appointments.Mappings;

internal static class AppointmentMappings
{
    public static AppointmentDto ToDto(this Appointment appointment) => new(
        appointment.Id,
        appointment.SequenceNumber,
        appointment.ClientId,
        appointment.VehicleId,
        appointment.ClientName,
        appointment.VehicleName,
        appointment.Service,
        appointment.ScheduledAtUtc,
        appointment.DurationMinutes,
        appointment.TechnicianId,
        appointment.TechnicianName,
        appointment.Priority.ToLabel(),
        appointment.Status.ToLabel(),
        appointment.Problem,
        appointment.Notes,
        appointment.IsDemo,
        appointment.CreatedAtUtc,
        appointment.UpdatedAtUtc);
}
