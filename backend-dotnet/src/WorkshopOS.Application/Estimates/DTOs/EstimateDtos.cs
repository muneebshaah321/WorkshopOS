using System.Text.Json.Serialization;
using WorkshopOS.Application.WorkOrders.DTOs;

namespace WorkshopOS.Application.Estimates.DTOs;

/// <summary>One priced estimate line as exchanged with the frontend (lowercase kind codes).</summary>
public sealed record EstimateLineDto(
    string Description,
    decimal Quantity,
    decimal UnitPrice,
    string Kind,
    string? SourceItem,
    string? Severity,
    decimal Total);

/// <summary>
/// Estimate payload as consumed by the Estimates UI. Field names mirror the
/// frontend model ("sequence_number" mirrors the estimate number); the
/// frontend adapter fills its legacy client/fleet ids from
/// ClientId/VehicleId. Money figures are computed by the domain.
/// </summary>
public sealed record EstimateDto(
    Guid Id,
    string EstimateNumber,
    [property: JsonPropertyName("sequence_number")] string SequenceNumber,
    Guid ClientId,
    Guid VehicleId,
    string ClientName,
    string VehicleName,
    Guid? InspectionId,
    IReadOnlyList<EstimateLineDto> Lines,
    decimal TaxPercent,
    decimal DiscountPercent,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal TaxAmount,
    decimal Total,
    string Status,
    DateTime? ValidUntil,
    string? Notes,
    DateTime? ApprovedAt,
    DateTime? DeclinedAt,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>Result of approving / declining an estimate, including the linked work order when one exists.</summary>
public sealed record EstimateDecisionResultDto(
    bool Success,
    EstimateDto Estimate,
    WorkOrderDto? WorkOrder);

/// <summary>Counts behind the Estimates page's stat cards.</summary>
public sealed record EstimateStatsDto(
    int Count,
    int Pending,
    int Approved,
    int Declined,
    decimal QuotedValue);
