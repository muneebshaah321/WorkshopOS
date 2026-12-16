namespace WorkshopOS.Api.Contracts;

/// <summary>Request body for creating an appointment (POST /api/appointments).</summary>
public sealed record CreateAppointmentRequest(
    Guid ClientId,
    Guid VehicleId,
    string Service,
    DateTime? ScheduledAt,
    int? DurationMinutes,
    string? Technician,
    string? TechnicianName,
    string? Priority,
    string? Status,
    string Problem,
    string? Notes,
    bool IsDemo);

/// <summary>
/// Request body for PUT /api/appointments/{id}. The form always sends the
/// full object; null optional fields fall back to the stored values.
/// </summary>
public sealed record UpdateAppointmentRequest(
    string Service,
    DateTime? ScheduledAt,
    int? DurationMinutes,
    string? Technician,
    string? TechnicianName,
    string? Priority,
    string? Status,
    string Problem,
    string? Notes,
    bool IsDemo);

/// <summary>Request body for PATCH /api/appointments/{id}/status (quick actions).</summary>
public sealed record ChangeAppointmentStatusRequest(string Status);
