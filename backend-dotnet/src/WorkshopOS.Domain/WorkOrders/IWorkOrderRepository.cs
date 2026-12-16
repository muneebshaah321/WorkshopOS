using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// Repository contract for the WorkOrder aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface IWorkOrderRepository
{
    /// <summary>Loads one work order by id.</summary>
    Task<WorkOrder?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Computes the next free order number for the current year
    /// (e.g. "WO-2026-109"). Derived from the highest existing suffix rather
    /// than the row count, so deletions can never produce duplicates; the
    /// unique index stays as the concurrency backstop.
    /// </summary>
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of work orders, optionally filtered by free-text
    /// search (order number, client/vehicle names, package, notes), status
    /// and client/vehicle identity.
    /// </summary>
    Task<(IReadOnlyList<WorkOrder> Items, int TotalCount)> GetPagedAsync(
        string? search,
        WorkOrderStatus? status,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Finds the open (not completed, not cancelled) work order linked to the
    /// given estimate — the one moved to In Progress when the customer
    /// approves the quote.
    /// </summary>
    Task<WorkOrder?> GetOpenByEstimateIdAsync(Guid estimateId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Technician links of every job (id or legacy display name plus status).
    /// Powers the workload columns on the Technicians list and the guard
    /// behind "cannot delete a technician with assigned work".
    /// </summary>
    Task<IReadOnlyList<WorkOrderAssignment>> GetAssignmentsAsync(CancellationToken cancellationToken = default);

    /// <summary>Appends a new work order to the repository.</summary>
    Task AddAsync(WorkOrder workOrder, CancellationToken cancellationToken = default);

    /// <summary>Removes a work order.</summary>
    void Remove(WorkOrder workOrder);
}
