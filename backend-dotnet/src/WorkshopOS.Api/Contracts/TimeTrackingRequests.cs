namespace WorkshopOS.Api.Contracts;

/// <summary>Request body for POST /api/time-entries. Hours may be sent instead of minutes.</summary>
public sealed record CreateTimeEntryRequest(
    string? Id,
    string EmployeeId,
    string? EmployeeName,
    string? Action,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    int? DurationMinutes,
    decimal? Hours,
    DateTime? StartedAtUtc,
    DateOnly? Date,
    string? Status);

/// <summary>Request body for PUT /api/time-entries/{id} (correct an unapproved line).</summary>
public sealed record UpdateTimeEntryRequest(
    string? EmployeeId,
    string? EmployeeName,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    int? DurationMinutes,
    decimal? Hours,
    DateTime? StartedAtUtc,
    DateOnly? Date);

/// <summary>Request body for PATCH /api/time-entries/{id}/status (approve / reject / reopen).</summary>
public sealed record ChangeTimeEntryStatusRequest(string Status);

/// <summary>Request body for POST /api/clock-sessions/start.</summary>
public sealed record StartClockSessionRequest(
    string TechnicianId,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    DateTime? StartedAtUtc);

/// <summary>
/// Request body for closing a shift. Either the session id or the technician
/// id is enough — the page that shows "clock out" next to a person usually
/// only knows who they are.
/// </summary>
public sealed record EndClockSessionRequest(
    string? SessionId,
    string? TechnicianId,
    DateTime? EndedAtUtc,
    int? BreakMinutes,
    string? Notes);

/// <summary>Request body for PATCH /api/clock-sessions/{id} (retarget the job or set the break).</summary>
public sealed record UpdateClockSessionRequest(
    string? JobCardId,
    string? JobRef,
    int? BreakMinutes,
    string? Notes);

/// <summary>Optional note attached to POST /api/clock-sessions/{id}/cancel.</summary>
public sealed record CancelClockSessionRequest(string? Reason);
