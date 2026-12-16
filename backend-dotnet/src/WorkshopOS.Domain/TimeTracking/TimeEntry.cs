using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>
/// Aggregate root of a single line in the workshop time ledger: one person,
/// one action, one span of minutes — booked against a job card when the work
/// was for a vehicle. The Time Tracking page, the job-card stopwatch and the
/// clock in / clock out buttons all end up here, which is what lets labour
/// hours, technician workload and job costing read from one source.
///
/// A line is either typed by a person (manual) or produced by another
/// workflow (a closed clock session, later a completed job card). Derived
/// lines are owned by that workflow and cannot be edited here; manual lines
/// freeze once a supervisor approves them, because payroll reports read this
/// ledger and a silent edit after approval is how workshops get sued.
/// </summary>
public class TimeEntry : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int EmployeeIdMaxLength = 64;
    public const int EmployeeNameMaxLength = 140;
    public const int JobCardIdMaxLength = 64;
    public const int JobRefMaxLength = 32;
    public const int NotesMaxLength = 500;

    /// <summary>A single line may not claim more than a day; longer spans belong to several entries.</summary>
    public const int MaxDurationMinutes = 24 * 60;

    public string EmployeeId { get; private set; } = default!;
    public string EmployeeName { get; private set; } = default!;
    public TimeEntryAction Action { get; private set; }
    public string? JobCardId { get; private set; }
    public string? JobRef { get; private set; }
    public string? Notes { get; private set; }
    public int DurationMinutes { get; private set; }
    public DateTime StartedAtUtc { get; private set; }

    /// <summary>Working day the line is booked to (payroll groups by this, not by the timestamp).</summary>
    public DateOnly WorkDate { get; private set; }

    public TimeEntrySource Source { get; private set; }
    public TimeEntryStatus Status { get; private set; }

    /// <summary>Set when a clock session produced this line; the session stays the source of truth.</summary>
    public string? ClockSessionId { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    /// <summary>Hours as the UI reports them — minutes over 60, two decimals.</summary>
    public decimal Hours => Math.Round(DurationMinutes / 60m, 2, MidpointRounding.AwayFromZero);

    private TimeEntry()
    {
        // Required by EF Core for materialisation.
    }

    public TimeEntry(
        string? id,
        string employeeId,
        string? employeeName,
        string? action,
        string? jobCardId,
        string? jobRef,
        string? notes,
        int? durationMinutes,
        DateTime? startedAtUtc,
        DateOnly? workDate,
        string? source,
        string? status)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Time entry id cannot exceed {IdMaxLength} characters.");

        Action = TimeEntryActionMapper.FromLabelOrDefault(action);
        Source = TimeEntrySourceMapper.FromLabelOrDefault(source);
        Status = TimeEntryStatusMapper.FromLabelOrDefault(status);

        ApplyDetails(employeeId, employeeName, jobCardId, jobRef, notes, durationMinutes, startedAtUtc, workDate);

        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Books the worked time of a closed clock session. The line is owned by
    /// the session, so it arrives pre-approved-by-workflow but still pending
    /// review, and it carries the session id for traceability.
    /// </summary>
    public static TimeEntry FromSession(ClockSession session)
    {
        var entry = new TimeEntry(
            id: null,
            employeeId: session.TechnicianId,
            employeeName: session.TechnicianName,
            action: null,
            jobCardId: session.JobCardId,
            jobRef: session.JobRef,
            notes: session.Notes,
            durationMinutes: session.WorkedMinutes,
            startedAtUtc: session.StartedAtUtc,
            workDate: DateOnly.FromDateTime(session.StartedAtUtc),
            source: TimeEntrySource.ClockSession.ToLabel(),
            status: null)
        {
            ClockSessionId = session.Id,
        };

        return entry;
    }

    /// <summary>Edits a line before approval (the timesheet "correct entry" action).</summary>
    public void Update(
        string? employeeId,
        string? employeeName,
        string? jobCardId,
        string? jobRef,
        string? notes,
        int? durationMinutes,
        DateTime? startedAtUtc,
        DateOnly? workDate)
    {
        EnsureEditable("changed");
        ApplyDetails(employeeId, employeeName, jobCardId, jobRef, notes, durationMinutes, startedAtUtc, workDate);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Re-book a line onto another job card without touching its duration.</summary>
    public void ReassignJob(string? jobCardId, string? jobRef)
    {
        EnsureEditable("reassigned");
        JobCardId = Guard.Optional(jobCardId, JobCardIdMaxLength);
        JobRef = Guard.Optional(jobRef, JobRefMaxLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void Approve()
    {
        Guard.AggregateShouldSatisfy(
            Status != TimeEntryStatus.Approved,
            "This time entry is already approved.");

        Status = TimeEntryStatus.Approved;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void Reject()
    {
        Guard.AggregateShouldSatisfy(
            Status != TimeEntryStatus.Rejected,
            "This time entry is already rejected.");

        Status = TimeEntryStatus.Rejected;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Sends an approved or rejected line back for correction.</summary>
    public void Reopen()
    {
        Guard.AggregateShouldSatisfy(
            Status != TimeEntryStatus.Pending,
            "This time entry is already awaiting review.");

        Status = TimeEntryStatus.Pending;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Only unreviewed, hand-written lines may leave the ledger.</summary>
    public void EnsureDeletable()
    {
        Guard.AggregateShouldSatisfy(
            Source == TimeEntrySource.Manual,
            "Time entries produced by a clock session or job card are removed through that workflow.");

        Guard.AggregateShouldSatisfy(
            Status != TimeEntryStatus.Approved,
            "Approved time entries cannot be deleted. Reopen the line first.");
    }

    public bool IsWorkingTime => TimeEntryActionMapper.IsWorkingTime(Action);

    private void ApplyDetails(
        string? employeeId,
        string? employeeName,
        string? jobCardId,
        string? jobRef,
        string? notes,
        int? durationMinutes,
        DateTime? startedAtUtc,
        DateOnly? workDate)
    {
        EmployeeId = Guard.NotNullOrWhiteSpace(employeeId, "Technician", EmployeeIdMaxLength);
        EmployeeName = Guard.NotNullOrWhiteSpace(employeeName, "Technician name", EmployeeNameMaxLength);

        Guard.AggregateShouldSatisfy(
            durationMinutes is null || durationMinutes >= 0,
            "Duration cannot be negative.");

        var minutes = durationMinutes ?? 0;

        Guard.AggregateShouldSatisfy(
            minutes <= MaxDurationMinutes,
            $"A single time entry cannot exceed {MaxDurationMinutes} minutes.");

        DurationMinutes = minutes;

        var started = startedAtUtc ?? DateTime.UtcNow;
        StartedAtUtc = DateTime.SpecifyKind(started, DateTimeKind.Utc);
        WorkDate = workDate ?? DateOnly.FromDateTime(StartedAtUtc);

        JobCardId = Guard.Optional(jobCardId, JobCardIdMaxLength);
        JobRef = Guard.Optional(jobRef, JobRefMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);
    }

    private void EnsureEditable(string verb)
    {
        Guard.AggregateShouldSatisfy(
            Source == TimeEntrySource.Manual,
            $"Time entries produced by a clock session or job card are maintained by that workflow and cannot be {verb} here.");

        Guard.AggregateShouldSatisfy(
            Status != TimeEntryStatus.Approved,
            $"Approved time entries are locked and cannot be {verb}. Reopen the line first.");
    }
}
