using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Mappings;

internal static class TimeTrackingMappings
{
    public static TimeEntryDto ToDto(this TimeEntry entry) => new(
        entry.Id,
        entry.EmployeeId,
        entry.EmployeeName,
        entry.Action.ToLabel(),
        entry.JobCardId,
        entry.JobRef,
        entry.Notes,
        entry.DurationMinutes,
        entry.Hours,
        entry.StartedAtUtc,
        entry.WorkDate,
        entry.Source.ToLabel(),
        entry.Status.ToLabel(),
        IsLocked(entry),
        entry.ClockSessionId,
        entry.CreatedAtUtc,
        entry.UpdatedAtUtc);

    public static ClockSessionDto ToDto(this ClockSession session, DateTime nowUtc) => new(
        session.Id,
        session.TechnicianId,
        session.TechnicianName,
        session.JobCardId,
        session.JobRef,
        session.StartedAtUtc,
        session.EndedAtUtc,
        session.BreakMinutes,
        session.Status.ToLabel(),
        session.ElapsedMinutes(nowUtc),
        session.WorkedMinutes,
        session.OvertimeMinutes,
        session.Notes,
        session.CreatedAtUtc,
        session.UpdatedAtUtc);

    /// <summary>
    /// Whether the UI should grey out edit and delete. Derived lines belong to
    /// their session and approved lines belong to payroll; in both cases the
    /// fix is to reverse the workflow, not to rewrite history.
    /// </summary>
    public static bool IsLocked(TimeEntry entry) =>
        entry.Source != TimeEntrySource.Manual || entry.Status == TimeEntryStatus.Approved;

    public static decimal HoursFrom(int minutes) =>
        Math.Round(minutes / 60m, 2, MidpointRounding.AwayFromZero);
}
