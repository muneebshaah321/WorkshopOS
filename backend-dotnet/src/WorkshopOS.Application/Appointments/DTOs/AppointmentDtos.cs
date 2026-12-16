using System.Text.Json.Serialization;

namespace WorkshopOS.Application.Appointments.DTOs;

/// <summary>
/// Appointment payload as consumed by the Appointments UI. Field names mirror
/// the frontend model ("sequence_number" is the frontend's exact key); the
/// frontend adapter fills its legacy client/fleet ids from ClientId/VehicleId.
/// </summary>
public sealed record AppointmentDto(
    Guid Id,
    [property: JsonPropertyName("sequence_number")] string SequenceNumber,
    Guid ClientId,
    Guid VehicleId,
    string ClientName,
    string VehicleName,
    string Service,
    DateTime? ScheduledAt,
    int DurationMinutes,
    string? Technician,
    string? TechnicianName,
    string Priority,
    string Status,
    string Problem,
    string? Notes,
    bool IsDemo,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>Counts behind the Appointments page's stat cards.</summary>
public sealed record AppointmentStatsDto(
    int Today,
    int Upcoming,
    int InWorkshop,
    int Completed,
    int Cancelled);
