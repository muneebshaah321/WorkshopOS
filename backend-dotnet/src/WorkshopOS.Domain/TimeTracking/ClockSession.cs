using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>
/// One clock-in / clock-out pair for a technician. The session is the durable
/// half of attendance: while it is open the workshop knows who is on the
/// floor and what job they pulled, and when it closes the worked time becomes
/// a normal ledger line (<see cref="TimeEntry"/>) that costing and reports
/// already understand.
///
/// A technician can only hold one open session, which is the rule the old
/// frontend never had — it let the same person clock in repeatedly and left
/// the day open forever.
/// </summary>
public class ClockSession : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int TechnicianIdMaxLength = 64;
    public const int TechnicianNameMaxLength = 140;
    public const int JobCardIdMaxLength = 64;
    public const int JobRefMaxLength = 32;
    public const int NotesMaxLength = 500;

    /// <summary>A full working day; anything beyond it is overtime.</summary>
    public const int StandardDayMinutes = 480;

    /// <summary>Sessions left open longer than this are treated as a missed clock-out.</summary>
    public const int MaxOpenHours = 24;

    /// <summary>How far ahead of the server clock a clock-out may be stamped.</summary>
    public static readonly TimeSpan CloseFutureTolerance = TimeSpan.FromMinutes(5);

    public string TechnicianId { get; private set; } = default!;
    public string TechnicianName { get; private set; } = default!;
    public string? JobCardId { get; private set; }
    public string? JobRef { get; private set; }
    public DateTime StartedAtUtc { get; private set; }
    public DateTime? EndedAtUtc { get; private set; }

    /// <summary>Unpaid minutes taken during the shift (prayers, lunch, tool changeover).</summary>
    public int BreakMinutes { get; private set; }

    public ClockSessionStatus Status { get; private set; }
    public string? Notes { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private ClockSession()
    {
        // Required by EF Core for materialisation.
    }

    public ClockSession(
        string? id,
        string technicianId,
        string? technicianName,
        string? jobCardId,
        string? jobRef,
        DateTime? startedAtUtc,
        string? notes)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(
            Id.Length <= IdMaxLength,
            $"Clock session id cannot exceed {IdMaxLength} characters.");

        TechnicianId = Guard.NotNullOrWhiteSpace(technicianId, "Technician", TechnicianIdMaxLength);
        TechnicianName = Guard.NotNullOrWhiteSpace(technicianName, "Technician name", TechnicianNameMaxLength);
        JobCardId = Guard.Optional(jobCardId, JobCardIdMaxLength);
        JobRef = Guard.Optional(jobRef, JobRefMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);

        StartedAtUtc = DateTime.SpecifyKind(startedAtUtc ?? DateTime.UtcNow, DateTimeKind.Utc);

        // Backdating a shift is legitimate (the import, or a forgotten
        // clock-in), starting one in the future is not.
        Guard.AggregateShouldSatisfy(
            StartedAtUtc <= DateTime.UtcNow.Add(CloseFutureTolerance),
            "Clock-in cannot be in the future.");

        BreakMinutes = 0;
        Status = ClockSessionStatus.Open;
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Minutes worked so far: elapsed wall time minus the break taken.</summary>
    public int ElapsedMinutes(DateTime nowUtc)
    {
        var finishedAt = EndedAtUtc ?? nowUtc;
        var elapsed = (int)Math.Round((finishedAt - StartedAtUtc).TotalMinutes, MidpointRounding.AwayFromZero);

        return Math.Max(0, elapsed - BreakMinutes);
    }

    /// <summary>Worked minutes; zero while nobody has closed the session.</summary>
    public int WorkedMinutes => EndedAtUtc.HasValue ? ElapsedMinutes(EndedAtUtc.Value) : 0;

    public int OvertimeMinutes => Math.Max(0, WorkedMinutes - StandardDayMinutes);

    public bool IsOpen => Status == ClockSessionStatus.Open;

    /// <summary>Moves the session's focus to another job card mid-shift.</summary>
    public void ReassignJob(string? jobCardId, string? jobRef)
    {
        Guard.AggregateShouldSatisfy(Status == ClockSessionStatus.Open, "Only an open session can change job card.");

        JobCardId = Guard.Optional(jobCardId, JobCardIdMaxLength);
        JobRef = Guard.Optional(jobRef, JobRefMaxLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Records break time while the shift is running.</summary>
    public void SetBreak(int breakMinutes)
    {
        Guard.AggregateShouldSatisfy(Status == ClockSessionStatus.Open, "Only an open session can change its break.");
        Guard.AggregateShouldSatisfy(breakMinutes >= 0, "Break minutes cannot be negative.");

        var elapsedSoFar = (int)Math.Round(
            (DateTime.UtcNow - StartedAtUtc).TotalMinutes,
            MidpointRounding.AwayFromZero);

        Guard.AggregateShouldSatisfy(
            breakMinutes <= Math.Max(0, elapsedSoFar),
            "Break cannot be longer than the time clocked in so far.");

        BreakMinutes = breakMinutes;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateNotes(string? notes)
    {
        Notes = Guard.Optional(notes, NotesMaxLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Ends the shift and returns the worked minutes to book as labour.
    /// Closing twice is rejected — the handler only calls this on an open
    /// session, but a replayed request must not quietly rewrite the day.
    /// </summary>
    public int Close(DateTime? endedAtUtc, int? breakMinutes)
    {
        Guard.AggregateShouldSatisfy(Status == ClockSessionStatus.Open, "This session is already closed.");

        var finishedAt = DateTime.SpecifyKind(endedAtUtc ?? DateTime.UtcNow, DateTimeKind.Utc);

        Guard.AggregateShouldSatisfy(
            finishedAt >= StartedAtUtc,
            "Clock-out cannot happen before the session started.");

        // A small tolerance absorbs clock skew between the workshop tablet and
        // the server; anything beyond it would invent hours that were not worked.
        Guard.AggregateShouldSatisfy(
            finishedAt <= DateTime.UtcNow.Add(CloseFutureTolerance),
            "Clock-out cannot be in the future.");

        if (breakMinutes.HasValue)
        {
            Guard.AggregateShouldSatisfy(breakMinutes.Value >= 0, "Break minutes cannot be negative.");
            BreakMinutes = breakMinutes.Value;
        }

        var elapsed = (int)Math.Round((finishedAt - StartedAtUtc).TotalMinutes, MidpointRounding.AwayFromZero);

        Guard.AggregateShouldSatisfy(
            BreakMinutes <= Math.Max(0, elapsed),
            "Break cannot be longer than the time clocked in.");

        Guard.AggregateShouldSatisfy(
            elapsed - BreakMinutes > 0,
            "This session has no worked minutes to record.");

        EndedAtUtc = finishedAt;
        Status = ClockSessionStatus.Closed;
        UpdatedAtUtc = DateTime.UtcNow;

        return Math.Max(0, elapsed - BreakMinutes);
    }

    /// <summary>Drops an accidental clock-in. Nothing is booked to the ledger.</summary>
    public void Cancel()
    {
        Guard.AggregateShouldSatisfy(Status == ClockSessionStatus.Open, "Only an open session can be cancelled.");

        Status = ClockSessionStatus.Cancelled;
        EndedAtUtc = DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Closed sessions stay for audit; cancellations and mistakes can be removed.</summary>
    public void EnsureDeletable()
    {
        Guard.AggregateShouldSatisfy(
            Status != ClockSessionStatus.Closed,
            "A closed session is already on the timesheet. Reject that line instead of deleting the session.");
    }
}

/// <summary>Attendance state of a clock session.</summary>
public enum ClockSessionStatus
{
    Open = 0,
    Closed = 1,
    Cancelled = 2,
}

public static class ClockSessionStatusMapper
{
    private static readonly Dictionary<string, ClockSessionStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["open"] = ClockSessionStatus.Open,
        ["in_progress"] = ClockSessionStatus.Open,
        ["closed"] = ClockSessionStatus.Closed,
        ["clocked_out"] = ClockSessionStatus.Closed,
        ["cancelled"] = ClockSessionStatus.Cancelled,
    };

    public static string ToLabel(this ClockSessionStatus status) => status switch
    {
        ClockSessionStatus.Closed => "closed",
        ClockSessionStatus.Cancelled => "cancelled",
        _ => "open",
    };

    public static bool TryFromLabel(string? label, out ClockSessionStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = ClockSessionStatus.Open;
        return false;
    }
}
