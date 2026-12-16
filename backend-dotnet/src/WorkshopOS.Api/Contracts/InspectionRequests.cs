namespace WorkshopOS.Api.Contracts;

/// <summary>One checklist row as submitted by the inspection form.</summary>
public sealed record ChecklistItemRequest(
    string Label,
    string? Category,
    string? Status,
    string? Notes);

/// <summary>Request body for creating an inspection (POST /api/inspections).</summary>
/// <remarks>
/// SuppressWorkflowAutomation is for historical imports: the imported
/// estimate / work order records already represent the auto-generated
/// work package, so creating another one would duplicate them.
/// </remarks>
public sealed record CreateInspectionRequest(
    Guid ClientId,
    Guid VehicleId,
    int? Mileage,
    string? Inspector,
    string? InspectorName,
    DateTime InspectedAt,
    IReadOnlyList<ChecklistItemRequest>? Checklist,
    IReadOnlyList<string>? Photos,
    string? Notes,
    string? Recommendations,
    bool SuppressWorkflowAutomation = false);

/// <summary>Request body for PUT /api/inspections/{id}.</summary>
public sealed record UpdateInspectionRequest(
    int? Mileage,
    string? Inspector,
    string? InspectorName,
    DateTime InspectedAt,
    IReadOnlyList<ChecklistItemRequest>? Checklist,
    IReadOnlyList<string>? Photos,
    string? Notes,
    string? Recommendations);

/// <summary>Request body for PATCH /api/inspections/{id}/links.</summary>
public sealed record StampInspectionLinksRequest(
    Guid? EstimateId,
    Guid? WorkOrderId);
