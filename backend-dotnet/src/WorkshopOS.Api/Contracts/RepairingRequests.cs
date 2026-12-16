using WorkshopOS.Application.Repairing.Commands;

namespace WorkshopOS.Api.Contracts;

public sealed record CreateRepairingRequest(
    string? Id,
    string? SequenceNumber,
    string? RepairNumber,
    string? Client,
    string? ClientId,
    string? Fleet,
    string? VehicleId,
    string? ClientName,
    string? VehicleName,
    DateTime? ReceivingDatetime,
    string Fault,
    string? Status,
    IReadOnlyList<EstimateItemInput>? EstimateItems);

public sealed record UpdateRepairingRequest(
    string? Fault,
    string? Status,
    DateTime? ReceivingDatetime,
    string? ClientName,
    string? VehicleName);

public sealed record UpdateJobCardRequest(
    string? AssignedEmployee,
    string? AssignedEmployeeName,
    decimal LaborHours,
    decimal LaborRate,
    string? Status,
    string? Notes);

public sealed record UpdateRepairEstimateRequest(IReadOnlyList<EstimateItemInput> Items);

public sealed record GenerateInvoiceRequest(DateTime? IssuedDate, string? Notes);

public sealed record UpdateInvoiceRequest(
    decimal TotalAmount,
    decimal? PaymentAmount,
    decimal? PaidAmount,
    string? PaymentMethod,
    string? PaymentStatus,
    string? Notes);
