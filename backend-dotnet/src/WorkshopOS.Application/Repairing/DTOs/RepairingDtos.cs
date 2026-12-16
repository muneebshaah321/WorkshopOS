namespace WorkshopOS.Application.Repairing.DTOs;

public sealed record RepairEstimateItemDto(
    string Id,
    string? ProductId,
    string Description,
    decimal Quantity,
    decimal Price,
    decimal TotalPrice);

public sealed record JobCardDto(
    string? AssignedEmployee,
    string? AssignedEmployeeName,
    decimal LaborHours,
    decimal LaborRate,
    decimal LaborCost,
    string Status,
    string? Notes);

public sealed record PaymentEntryDto(
    decimal Amount,
    string Method,
    decimal CreditApplied,
    DateTime PaidAt);

public sealed record RepairInvoiceDto(
    string InvoiceNumber,
    decimal TotalAmount,
    decimal PaidAmount,
    string PaymentMethod,
    string PaymentStatus,
    DateTime? IssuedDate,
    string? Notes,
    IReadOnlyList<PaymentEntryDto> Payments);

public sealed record RepairingDto(
    string Id,
    string SequenceNumber,
    string ClientId,
    string VehicleId,
    string? ClientName,
    string? VehicleName,
    DateTime ReceivingDatetime,
    string Fault,
    string Status,
    decimal EstimateTotal,
    DateTime? StartDatetime,
    DateTime? CloseDatetime,
    JobCardDto JobCard,
    RepairInvoiceDto Invoice,
    bool StockDeducted,
    IReadOnlyList<RepairEstimateItemDto> EstimateItems,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

