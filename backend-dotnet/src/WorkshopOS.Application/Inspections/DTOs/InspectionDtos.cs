using System.Text.Json.Serialization;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.WorkOrders.DTOs;

namespace WorkshopOS.Application.Inspections.DTOs;

/// <summary>One checklist line as exchanged with the frontend (lowercase status codes).</summary>
public sealed record ChecklistItemDto(
    string Label,
    string Category,
    string Status,
    string? Notes);

/// <summary>
/// Inspection payload as consumed by the Inspections UI. Field names mirror
/// the frontend model ("sequence_number", "inspector" holding the employee
/// id); the frontend adapter fills its legacy client/fleet ids from
/// ClientId/VehicleId.
/// </summary>
public sealed record InspectionDto(
    Guid Id,
    [property: JsonPropertyName("sequence_number")] string SequenceNumber,
    Guid ClientId,
    Guid VehicleId,
    string ClientName,
    string VehicleName,
    int? Mileage,
    string? Inspector,
    string? InspectorName,
    DateTime InspectedAt,
    IReadOnlyList<ChecklistItemDto> Checklist,
    IReadOnlyList<string> Photos,
    string? Notes,
    string? Recommendations,
    string OverallStatus,
    Guid? EstimateId,
    Guid? WorkOrderId,
    bool HasIssues,
    int FailCount,
    int AttentionCount,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>
/// Result of the inspection → estimate → work order workflow: the saved
/// inspection plus, when it detected issues, the generated estimate and work
/// order (null when the inspection passed cleanly or links already existed).
/// </summary>
public sealed record InspectionWorkflowResultDto(
    InspectionDto Inspection,
    EstimateDto? Estimate,
    WorkOrderDto? WorkOrder);
