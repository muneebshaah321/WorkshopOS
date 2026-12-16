namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// Workshop priority of a work order. The enum member names match the
/// frontend labels exactly, so ToString() round-trips them.
/// </summary>
public enum WorkOrderPriority
{
    Low = 0,
    Medium = 1,
    High = 2,
}

public static class WorkOrderPriorityMapper
{
    private static readonly Dictionary<string, WorkOrderPriority> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Low"] = WorkOrderPriority.Low,
        ["Medium"] = WorkOrderPriority.Medium,
        ["High"] = WorkOrderPriority.High,
    };

    public static string ToLabel(this WorkOrderPriority priority) => priority.ToString();

    public static bool TryFromLabel(string? label, out WorkOrderPriority priority)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            priority = parsed;
            return true;
        }

        priority = WorkOrderPriority.Medium;
        return false;
    }
}
