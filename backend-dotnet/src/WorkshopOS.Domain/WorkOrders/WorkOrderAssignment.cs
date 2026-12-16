namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// Minimal projection of one job's technician link, used to answer workload
/// questions ("how many open jobs is Alex carrying?") without loading whole
/// aggregates. Legacy rows stored a display name in the technician column
/// rather than a key, so both spellings travel with the status and the
/// Application layer resolves which technician is meant.
/// </summary>
public sealed record WorkOrderAssignment(
    string? TechnicianId,
    string? TechnicianName,
    WorkOrderStatus Status)
{
    /// <summary>Draft, Pending or In Progress — the states that still need the technician.</summary>
    public bool IsOpen => Status is WorkOrderStatus.Draft
        or WorkOrderStatus.Pending
        or WorkOrderStatus.InProgress;
}
