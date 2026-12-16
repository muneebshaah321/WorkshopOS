using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>
/// Review state of a timesheet line. Legacy records already carried a status
/// and read as approved, so that stays the label shape; once approved a line
/// is locked, which is what makes the ledger usable for payroll.
/// </summary>
public enum TimeEntryStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

public static class TimeEntryStatusMapper
{
    private static readonly Dictionary<string, TimeEntryStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["pending"] = TimeEntryStatus.Pending,
        ["approved"] = TimeEntryStatus.Approved,
        ["rejected"] = TimeEntryStatus.Rejected,
    };

    public static string ToLabel(this TimeEntryStatus status) => status switch
    {
        TimeEntryStatus.Approved => "approved",
        TimeEntryStatus.Rejected => "rejected",
        _ => "pending",
    };

    public static bool TryFromLabel(string? label, out TimeEntryStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = TimeEntryStatus.Pending;
        return false;
    }

    public static TimeEntryStatus FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var status) ? status : TimeEntryStatus.Pending;

    public static TimeEntryStatus ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var status),
            "Status must be one of: pending, approved, rejected.");

        return status;
    }
}

/// <summary>Who wrote the line: an advisor at the keyboard, or the clock engine.</summary>
public enum TimeEntrySource
{
    Manual = 0,
    ClockSession = 1,
    JobCard = 2,
}

public static class TimeEntrySourceMapper
{
    private static readonly Dictionary<string, TimeEntrySource> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["manual"] = TimeEntrySource.Manual,
        ["clock_session"] = TimeEntrySource.ClockSession,
        ["job_card"] = TimeEntrySource.JobCard,
    };

    public static string ToLabel(this TimeEntrySource source) => source switch
    {
        TimeEntrySource.ClockSession => "clock_session",
        TimeEntrySource.JobCard => "job_card",
        _ => "manual",
    };

    public static bool TryFromLabel(string? label, out TimeEntrySource source)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            source = parsed;
            return true;
        }

        source = TimeEntrySource.Manual;
        return false;
    }

    public static TimeEntrySource FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var source) ? source : TimeEntrySource.Manual;
}
