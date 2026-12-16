namespace WorkshopOS.Application.TimeTracking.DTOs;

/// <summary>
/// One line of the time ledger. Minutes and hours travel together because the
/// screens disagree: the timesheet sums minutes, the job card shows hours and
/// the reports multiply hours by a technician's rate.
/// </summary>
public sealed record TimeEntryDto(
    string Id,
    string EmployeeId,
    string EmployeeName,
    string Action,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    int DurationMinutes,
    decimal Hours,
    DateTime StartedAtUtc,
    DateOnly WorkDate,
    string Source,
    string Status,
    bool IsLocked,
    string? ClockSessionId,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);

/// <summary>
/// A clock in / clock out pair. Elapsed minutes are computed when the payload
/// is built so an open session keeps counting while the page is open.
/// </summary>
public sealed record ClockSessionDto(
    string Id,
    string TechnicianId,
    string TechnicianName,
    string? JobCardId,
    string? JobRef,
    DateTime StartedAtUtc,
    DateTime? EndedAtUtc,
    int BreakMinutes,
    string Status,
    int ElapsedMinutes,
    int WorkedMinutes,
    int OvertimeMinutes,
    string? Notes,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);

/// <summary>Hours logged by one technician inside the summary window.</summary>
public sealed record TechnicianSummaryLineDto(
    string TechnicianId,
    string? TechnicianName,
    int TotalMinutes,
    decimal TotalHours,
    int EntryCount);

/// <summary>Timesheet totals for a period.</summary>
public sealed record TimeTrackingSummaryDto(
    DateOnly? From,
    DateOnly? To,
    int TotalMinutes,
    decimal TotalHours,
    int EntryCount,
    decimal EstimatedLabourCost,
    IReadOnlyList<TechnicianSummaryLineDto> Technicians);

/// <summary>
/// What a clock-out returns: the finished session and the labour line it
/// booked, so the page can show both without a second round trip.
/// </summary>
public sealed record ClockOutResultDto(ClockSessionDto Session, TimeEntryDto TimeEntry);
