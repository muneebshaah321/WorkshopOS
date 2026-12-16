namespace WorkshopOS.Domain.Appointments;

/// <summary>
/// Booking priority as offered by the Appointments UI. The enum member names
/// match the frontend labels exactly, so ToString() round-trips them.
/// </summary>
public enum AppointmentPriority
{
    Low = 0,
    Medium = 1,
    High = 2,
    Urgent = 3,
}

public static class AppointmentPriorityMapper
{
    private static readonly Dictionary<string, AppointmentPriority> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Low"] = AppointmentPriority.Low,
        ["Medium"] = AppointmentPriority.Medium,
        ["High"] = AppointmentPriority.High,
        ["Urgent"] = AppointmentPriority.Urgent,
    };

    public static string ToLabel(this AppointmentPriority priority) => priority.ToString();

    public static bool TryFromLabel(string? label, out AppointmentPriority priority)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            priority = parsed;
            return true;
        }

        priority = AppointmentPriority.Medium;
        return false;
    }
}
