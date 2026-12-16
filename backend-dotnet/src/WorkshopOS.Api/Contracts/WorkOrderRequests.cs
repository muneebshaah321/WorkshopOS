namespace WorkshopOS.Api.Contracts;

/// <summary>One work order line as submitted by the work order form.</summary>
public sealed record WorkOrderItemRequest(
    string Name,
    decimal Quantity,
    decimal? Price);

/// <summary>Request body for creating a work order (POST /api/work-orders).</summary>
public sealed record CreateWorkOrderRequest(
    Guid ClientId,
    Guid VehicleId,
    Guid? InspectionId,
    Guid? EstimateId,
    string? Technician,
    string? TechnicianName,
    string? Status,
    string? Priority,
    string? Notes,
    string? PackageName,
    IReadOnlyList<WorkOrderItemRequest>? Items,
    DateTime? StartDate,
    DateTime? DueDate);

/// <summary>Request body for PUT /api/work-orders/{id}.</summary>
public sealed record UpdateWorkOrderRequest(
    string? Technician,
    string? TechnicianName,
    IReadOnlyList<WorkOrderItemRequest>? Items,
    string? Notes,
    string? PackageName,
    string? Priority,
    string? Status,
    DateTime? StartDate,
    DateTime? DueDate);

/// <summary>Request body for PATCH /api/work-orders/{id}/status (quick actions).</summary>
public sealed record ChangeWorkOrderStatusRequest(
    string Status,
    string? CancelledReason);
