using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// Aggregate root of the Work Orders module: the workshop job opened for one
/// of a client's vehicles. Mirrors the UI — order number, assigned
/// technician, item grid, priority, schedule window and workflow status.
/// Created alongside an estimate from an inspection, or directly by the
/// service advisor. The vehicle check-in / ready-for-pickup side effects are
/// presentation-layer overlays (the frontend's vehicle tracker), not part of
/// this aggregate.
/// </summary>
public class WorkOrder : Entity, IAggregateRoot
{
    public const int OrderNumberMaxLength = 24;
    public const int NotesMaxLength = 2000;
    public const int PackageNameMaxLength = 120;
    public const int CancelledReasonMaxLength = 300;
    public const int TechnicianIdMaxLength = 64;
    public const int TechnicianNameMaxLength = 100;
    public const int ClientNameMaxLength = 140;
    public const int VehicleNameMaxLength = 200;

    private readonly List<WorkOrderItem> _items = new();

    // EF Core persistence seam — Infrastructure serialises this to the JSON items column.
    private List<WorkOrderItem> PersistedItems
    {
        get => _items;
        set
        {
            _items.Clear();
            if (value is not null)
            {
                _items.AddRange(value);
            }
        }
    }

    public string OrderNumber { get; private set; } = default!;
    public Guid ClientId { get; private set; }
    public string ClientName { get; private set; } = default!;
    public Guid VehicleId { get; private set; }
    public string VehicleName { get; private set; } = default!;
    public Guid? InspectionId { get; private set; }
    public Guid? EstimateId { get; private set; }
    public string? TechnicianId { get; private set; }
    public string? TechnicianName { get; private set; }
    public WorkOrderStatus Status { get; private set; }
    public WorkOrderPriority Priority { get; private set; }
    public string? Notes { get; private set; }
    public string? PackageName { get; private set; }
    public IReadOnlyList<WorkOrderItem> Items => _items.AsReadOnly();
    public decimal TotalAmount { get; private set; }
    public DateTime? StartDateUtc { get; private set; }
    public DateTime? DueDateUtc { get; private set; }
    public DateTime? ApprovedAtUtc { get; private set; }
    public DateTime? CompletedAtUtc { get; private set; }
    public string? CancelledReason { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private WorkOrder()
    {
        // Required by EF Core for materialisation.
    }

    public WorkOrder(
        string orderNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        Guid? inspectionId,
        Guid? estimateId,
        string? technicianId,
        string? technicianName,
        IEnumerable<WorkOrderItem> items,
        string? notes,
        string? packageName,
        WorkOrderStatus status,
        WorkOrderPriority priority,
        DateTime? startDateUtc,
        DateTime? dueDateUtc)
    {
        SetDetails(
            orderNumber, clientId, clientName, vehicleId, vehicleName, inspectionId, estimateId,
            technicianId, technicianName, items, notes, packageName, priority, startDateUtc, dueDateUtc);
        Status = status;
        RecalculateTotal();
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Replaces the work order's details (the UI's edit form). Status flows through transition rules.</summary>
    public void UpdateDetails(
        string? technicianId,
        string? technicianName,
        IEnumerable<WorkOrderItem> items,
        string? notes,
        string? packageName,
        WorkOrderPriority priority,
        WorkOrderStatus status,
        DateTime? startDateUtc,
        DateTime? dueDateUtc)
    {
        SetDetails(
            OrderNumber, ClientId, ClientName, VehicleId, VehicleName, InspectionId, EstimateId,
            technicianId, technicianName, items, notes, packageName, priority, startDateUtc, dueDateUtc);

        // The UI edit form always re-submits the current status, so re-asserting it is a
        // no-op rather than a transition — otherwise Completed / Cancelled orders, which
        // stay editable for details like the technician, could never be saved. Only an
        // actual status change goes through the transition rules.
        if (status != Status)
        {
            ApplyTransition(status, CancelledReason);
        }
        else
        {
            UpdatedAtUtc = DateTime.UtcNow;
        }
    }

    /// <summary>
    /// Quick status change. Rules: terminal orders (Completed / Cancelled)
    /// are locked; a cancelled order may carry a reason; Completed stamps the
    /// completion time.
    /// </summary>
    public void ChangeStatus(WorkOrderStatus target, string? cancelledReason = null)
    {
        ApplyTransition(target, cancelledReason);
    }

    /// <summary>Records estimate approval: the linked work order moves to In Progress with an approval timestamp.</summary>
    public void MarkApproved()
    {
        if (WorkOrderStatusMapper.IsTerminal(Status))
        {
            throw new DomainException($"Work order {OrderNumber} is already {Status.ToLabel()} and cannot be started.");
        }

        Status = WorkOrderStatus.InProgress;
        ApprovedAtUtc = DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    private void ApplyTransition(WorkOrderStatus target, string? cancelledReason)
    {
        if (WorkOrderStatusMapper.IsTerminal(Status))
        {
            throw new DomainException($"Work order {OrderNumber} is already {Status.ToLabel()} — its status can no longer change.");
        }

        if (target == Status)
        {
            return;
        }

        switch (target)
        {
            case WorkOrderStatus.Draft:
                throw new DomainException("A work order cannot go back to Draft once submitted.");
            case WorkOrderStatus.Pending:
                if (Status != WorkOrderStatus.Draft)
                {
                    throw new DomainException($"Work order {OrderNumber} cannot move from {Status.ToLabel()} back to Pending.");
                }

                break;
            case WorkOrderStatus.InProgress:
            case WorkOrderStatus.Completed:
            case WorkOrderStatus.Cancelled:
                // Allowed from any non-terminal state; completion / cancellation timestamps recorded below.
                break;
        }

        Status = target;

        if (target == WorkOrderStatus.Completed)
        {
            CompletedAtUtc = DateTime.UtcNow;
        }

        if (target == WorkOrderStatus.Cancelled)
        {
            CancelledReason = Guard.Optional(cancelledReason, CancelledReasonMaxLength);
        }

        UpdatedAtUtc = DateTime.UtcNow;
    }

    private void SetDetails(
        string orderNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        Guid? inspectionId,
        Guid? estimateId,
        string? technicianId,
        string? technicianName,
        IEnumerable<WorkOrderItem> items,
        string? notes,
        string? packageName,
        WorkOrderPriority priority,
        DateTime? startDateUtc,
        DateTime? dueDateUtc)
    {
        OrderNumber = Guard.NotNullOrWhiteSpace(orderNumber, "Order number", OrderNumberMaxLength);

        if (clientId == Guid.Empty)
        {
            throw new DomainException("A work order must reference a client.");
        }

        if (vehicleId == Guid.Empty)
        {
            throw new DomainException("A work order must reference a vehicle.");
        }

        ClientId = clientId;
        ClientName = Guard.NotNullOrWhiteSpace(clientName, "Client name", ClientNameMaxLength);
        VehicleId = vehicleId;
        VehicleName = Guard.NotNullOrWhiteSpace(vehicleName, "Vehicle name", VehicleNameMaxLength);
        InspectionId = inspectionId == Guid.Empty ? null : inspectionId;
        EstimateId = estimateId == Guid.Empty ? null : estimateId;
        TechnicianId = Guard.Optional(technicianId, TechnicianIdMaxLength);
        TechnicianName = Guard.Optional(technicianName, TechnicianNameMaxLength);

        var materialisedItems = items?.ToList() ?? new List<WorkOrderItem>();
        _items.Clear();
        _items.AddRange(materialisedItems);
        RecalculateTotal();

        Notes = Guard.Optional(notes, NotesMaxLength);
        PackageName = Guard.Optional(packageName, PackageNameMaxLength);
        Priority = priority;
        StartDateUtc = startDateUtc?.ToUniversalTime();
        DueDateUtc = dueDateUtc?.ToUniversalTime();
    }

    private void RecalculateTotal()
    {
        TotalAmount = Math.Round(_items.Sum(item => item.TotalPrice), 2, MidpointRounding.AwayFromZero);
    }
}
