namespace WorkshopOS.Api.Contracts;

public sealed record CreateSupplierRequest(
    string Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Address,
    string? Notes,
    decimal? OutstandingAmount,
    bool? IsDemo);

public sealed record UpdateSupplierRequest(
    string Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Address,
    string? Notes,
    decimal? OutstandingAmount,
    bool? IsDemo);

public sealed record PurchaseOrderLinePayload(
    string? Id,
    string? ProductId,
    string? Product,
    string? Name,
    string? Description,
    decimal? Quantity,
    decimal? Qty,
    decimal? UnitCost,
    decimal? Cost,
    decimal? Price);

public sealed record CreatePurchaseOrderRequest(
    string? SupplierId,
    string? Supplier,
    string? SupplierName,
    List<PurchaseOrderLinePayload>? Lines,
    List<PurchaseOrderLinePayload>? Items,
    decimal? TaxAmount,
    decimal? Tax,
    string? Status,
    DateTime? OrderedAt,
    DateTime? OrderDate,
    string? Notes,
    bool? IsDemo);

public sealed record UpdatePurchaseOrderRequest(
    string? SupplierId,
    string? Supplier,
    string? SupplierName,
    List<PurchaseOrderLinePayload>? Lines,
    List<PurchaseOrderLinePayload>? Items,
    decimal? TaxAmount,
    decimal? Tax,
    string? Status,
    DateTime? OrderedAt,
    DateTime? OrderDate,
    string? Notes,
    bool? IsDemo);

