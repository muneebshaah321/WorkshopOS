namespace WorkshopOS.Application.Purchases.DTOs;

public sealed record PurchaseOrderLineDto(
    string Id,
    string ProductId,
    string Name,
    decimal Quantity,
    decimal ReceivedQuantity,
    decimal UnitCost,
    decimal Total);

public sealed record PurchaseOrderDto(
    string Id,
    string SequenceNumber,
    string PoNumber,
    string SupplierId,
    string? SupplierName,
    decimal Subtotal,
    decimal TaxAmount,
    decimal Total,
    string Status,
    DateTime? OrderedAt,
    DateTime? OrderDate,
    DateTime? ReceivedAt,
    DateTime? ReceivedDate,
    string? Notes,
    bool IsDemo,
    IReadOnlyList<PurchaseOrderLineDto> Lines,
    IReadOnlyList<PurchaseOrderLineDto> Items,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

