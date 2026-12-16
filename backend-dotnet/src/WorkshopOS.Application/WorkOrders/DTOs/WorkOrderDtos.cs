using System.Text.Json.Serialization;

namespace WorkshopOS.Application.WorkOrders.DTOs;

/// <summary>One job line as exchanged with the frontend ("total_price" is the frontend's exact key).</summary>
public sealed record WorkOrderItemDto(
    string Name,
    decimal Quantity,
    decimal Price,
    [property: JsonPropertyName("total_price")] decimal TotalPrice);

/// <summary>
/// Work order payload as consumed by the Work Orders UI. Field names mirror
/// the frontend model ("sequence_number", "total_price"); the frontend
/// adapter fills its legacy client/fleet ids from ClientId/VehicleId.
/// </summary>
public sealed record WorkOrderDto(
    Guid Id,
    string OrderNumber,
    [property: JsonPropertyName("sequence_number")] string SequenceNumber,
    Guid ClientId,
    Guid VehicleId,
    string ClientName,
    string VehicleName,
    Guid? InspectionId,
    Guid? EstimateId,
    string? Technician,
    string? TechnicianName,
    string Status,
    string Priority,
    string? Notes,
    string? PackageName,
    IReadOnlyList<WorkOrderItemDto> Items,
    decimal TotalAmount,
    [property: JsonPropertyName("total_price")] decimal TotalPrice,
    DateTime? StartDate,
    DateTime? DueDate,
    DateTime? ApprovedAt,
    DateTime? CompletedAt,
    string? CancelledReason,
    DateTime CreatedAt,
    DateTime? UpdatedAt);
