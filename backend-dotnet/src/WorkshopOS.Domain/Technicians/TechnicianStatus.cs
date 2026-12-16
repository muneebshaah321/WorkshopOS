using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Technicians;

/// <summary>
/// Whether a technician takes on new work. The frontend uses the lowercase
/// labels below and treats any other value as active, so they are persisted
/// verbatim rather than as the enum's <c>ToString()</c>.
/// </summary>
public enum TechnicianStatus
{
    Active = 0,
    Inactive = 1,
}

public static class TechnicianStatusMapper
{
    private static readonly Dictionary<string, TechnicianStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["active"] = TechnicianStatus.Active,
        ["inactive"] = TechnicianStatus.Inactive,
    };

    public static string ToLabel(this TechnicianStatus status) => status switch
    {
        TechnicianStatus.Inactive => "inactive",
        _ => "active",
    };

    public static bool TryFromLabel(string? label, out TechnicianStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = TechnicianStatus.Active;
        return false;
    }

    /// <summary>Blank or unknown values read as active, matching the UI's filter semantics.</summary>
    public static TechnicianStatus FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var status) ? status : TechnicianStatus.Active;

    /// <summary>Used by the quick activate / retire action, where a typo must not pass silently.</summary>
    public static TechnicianStatus ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var status),
            "Status must be one of: active, inactive.");

        return status;
    }
}
