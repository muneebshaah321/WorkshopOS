namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// Work order lifecycle as offered by the Work Orders UI ("In Progress"
/// contains a space, so the enum is mapped to labels explicitly instead of
/// relying on ToString()). Completed and Cancelled are terminal states.
/// </summary>
public enum WorkOrderStatus
{
    Draft = 0,
    Pending = 1,
    InProgress = 2,
    Completed = 3,
    Cancelled = 4,
}

public static class WorkOrderStatusMapper
{
    private static readonly Dictionary<string, WorkOrderStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Draft"] = WorkOrderStatus.Draft,
        ["Pending"] = WorkOrderStatus.Pending,
        ["In Progress"] = WorkOrderStatus.InProgress,
        ["Completed"] = WorkOrderStatus.Completed,
        ["Cancelled"] = WorkOrderStatus.Cancelled,
    };

    public static string ToLabel(this WorkOrderStatus status) => status switch
    {
        WorkOrderStatus.InProgress => "In Progress",
        _ => status.ToString(),
    };

    public static bool TryFromLabel(string? label, out WorkOrderStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = WorkOrderStatus.Draft;
        return false;
    }

    public static bool IsTerminal(WorkOrderStatus status) =>
        status is WorkOrderStatus.Completed or WorkOrderStatus.Cancelled;
}
