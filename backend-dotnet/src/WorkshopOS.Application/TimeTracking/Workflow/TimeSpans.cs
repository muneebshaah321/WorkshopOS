namespace WorkshopOS.Application.TimeTracking.Workflow;

/// <summary>
/// Conversions between the two ways the workshop expresses time. The
/// stopwatch counts minutes, the timesheet form asks for hours, and the
/// ledger stores minutes — so every request goes through here and the
/// rounding rule lives in exactly one place.
/// </summary>
internal static class TimeSpans
{
    /// <summary>Minutes win over hours; both absent leaves the value unset.</summary>
    public static int? ToMinutes(int? durationMinutes, decimal? hours)
    {
        if (durationMinutes.HasValue)
        {
            return durationMinutes;
        }

        return hours.HasValue
            ? (int)Math.Round(hours.Value * 60m, MidpointRounding.AwayFromZero)
            : null;
    }

    public static int ToMinutes(decimal? hours, int fallback) =>
        hours.HasValue
            ? (int)Math.Round(hours.Value * 60m, MidpointRounding.AwayFromZero)
            : fallback;

    public static decimal ToHours(int minutes) =>
        Math.Round(minutes / 60m, 2, MidpointRounding.AwayFromZero);
}
