namespace WorkshopOS.Api.Contracts;

/// <summary>One estimate line as submitted by the estimate builder.</summary>
public sealed record EstimateLineRequest(
    string Description,
    decimal Quantity,
    decimal? UnitPrice,
    string? Kind,
    string? SourceItem,
    string? Severity);

/// <summary>Request body for creating an estimate (POST /api/estimates).</summary>
public sealed record CreateEstimateRequest(
    Guid ClientId,
    Guid VehicleId,
    Guid? InspectionId,
    IReadOnlyList<EstimateLineRequest>? Lines,
    decimal TaxPercent,
    decimal DiscountPercent,
    string? Status,
    DateTime? ValidUntil,
    string? Notes);

/// <summary>Request body for PUT /api/estimates/{id}.</summary>
public sealed record UpdateEstimateRequest(
    IReadOnlyList<EstimateLineRequest>? Lines,
    decimal TaxPercent,
    decimal DiscountPercent,
    string? Status,
    DateTime? ValidUntil,
    string? Notes);
