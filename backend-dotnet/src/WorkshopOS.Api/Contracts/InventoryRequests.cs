namespace WorkshopOS.Api.Contracts;

public sealed record StockInRequest(
    string ProductId,
    decimal Quantity,
    string? Reason,
    string? ReferenceId);

public sealed record StockOutRequest(
    string ProductId,
    decimal Quantity,
    string? Reason,
    string? ReferenceId);

public sealed record InventoryAdjustRequest(
    string ProductId,
    decimal NewStockQuantity,
    string? Reason);

public sealed record InventoryMovementRequest(
    string ProductId,
    string Type,
    decimal Quantity,
    string? Reason,
    string? ReferenceId,
    string? ReferenceType);

