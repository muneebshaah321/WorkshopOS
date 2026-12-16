namespace WorkshopOS.Domain.Appointments;

/// <summary>
/// Lifecycle of an appointment, mirroring the Appointments UI's exact status
/// labels ("Checked In", "In Progress" and "No Show" contain spaces, so the
/// enum is mapped to labels explicitly instead of relying on ToString()).
/// Completed, Cancelled and No Show are terminal states.
/// </summary>
public enum AppointmentStatus
{
    New = 0,
    Scheduled = 1,
    Confirmed = 2,
    CheckedIn = 3,
    InProgress = 4,
    Completed = 5,
    Cancelled = 6,
    NoShow = 7,
}

public static class AppointmentStatusMapper
{
    private static readonly Dictionary<string, AppointmentStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["New"] = AppointmentStatus.New,
        ["Scheduled"] = AppointmentStatus.Scheduled,
        ["Confirmed"] = AppointmentStatus.Confirmed,
        ["Checked In"] = AppointmentStatus.CheckedIn,
        ["In Progress"] = AppointmentStatus.InProgress,
        ["Completed"] = AppointmentStatus.Completed,
        ["Cancelled"] = AppointmentStatus.Cancelled,
        ["No Show"] = AppointmentStatus.NoShow,
    };

    public static string ToLabel(this AppointmentStatus status) => status switch
    {
        AppointmentStatus.CheckedIn => "Checked In",
        AppointmentStatus.InProgress => "In Progress",
        AppointmentStatus.NoShow => "No Show",
        _ => status.ToString(),
    };

    public static bool TryFromLabel(string? label, out AppointmentStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = AppointmentStatus.New;
        return false;
    }

    public static bool IsTerminal(AppointmentStatus status) =>
        status is AppointmentStatus.Completed or AppointmentStatus.Cancelled or AppointmentStatus.NoShow;
}
