using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.TimeTracking;

/// <summary>
/// What a time entry records. The frontend's stopwatch buttons ("Start job",
/// "Pause", "Complete") and the timesheet form ("Job labour") all write the
/// same ledger, so the action is stored as the label the UI sends.
/// </summary>
public enum TimeEntryAction
{
    JobLabour = 0,
    ClockIn = 1,
    ClockOut = 2,
    JobStart = 3,
    JobPause = 4,
    JobComplete = 5,
}

public static class TimeEntryActionMapper
{
    private static readonly Dictionary<string, TimeEntryAction> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["job_labour"] = TimeEntryAction.JobLabour,
        ["clock_in"] = TimeEntryAction.ClockIn,
        ["clock_out"] = TimeEntryAction.ClockOut,
        ["job_start"] = TimeEntryAction.JobStart,
        ["job_pause"] = TimeEntryAction.JobPause,
        ["job_complete"] = TimeEntryAction.JobComplete,
        // Some browsers post the button captions instead of the stored key.
        ["labour"] = TimeEntryAction.JobLabour,
        ["start"] = TimeEntryAction.JobStart,
        ["pause"] = TimeEntryAction.JobPause,
        ["complete"] = TimeEntryAction.JobComplete,
    };

    public static string ToLabel(this TimeEntryAction action) => action switch
    {
        TimeEntryAction.JobLabour => "job_labour",
        TimeEntryAction.ClockIn => "clock_in",
        TimeEntryAction.ClockOut => "clock_out",
        TimeEntryAction.JobStart => "job_start",
        TimeEntryAction.JobPause => "job_pause",
        _ => "job_complete",
    };

    public static bool TryFromLabel(string? label, out TimeEntryAction action)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            action = parsed;
            return true;
        }

        action = TimeEntryAction.JobLabour;
        return false;
    }

    public static TimeEntryAction FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var action) ? action : TimeEntryAction.JobLabour;

    public static TimeEntryAction ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var action),
            "Action must be one of: job_labour, clock_in, clock_out, job_start, job_pause, job_complete.");

        return action;
    }

    /// <summary>
    /// Minutes booked against a job. Clock events mark presence rather than
    /// productive time, so the reporting totals only read the working actions.
    /// </summary>
    public static bool IsWorkingTime(TimeEntryAction action) =>
        action is TimeEntryAction.JobLabour
            or TimeEntryAction.JobStart
            or TimeEntryAction.JobPause
            or TimeEntryAction.JobComplete;
}
