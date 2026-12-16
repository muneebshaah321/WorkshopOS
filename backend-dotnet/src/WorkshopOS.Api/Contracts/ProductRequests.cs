using WorkshopOS.Application.Products.Commands.CreateProduct;

namespace WorkshopOS.Api.Contracts;

public sealed record CreateProductRequest(
    string? Id,
    string Name,
    string? Sku,
    string? Barcode,
    string? PartNumber,
    string? Category,
    string? Brand,
    string? Model,
    string? Unit,
    string? Type,
    decimal CostPrice,
    decimal SalePrice,
    decimal? TaxPercentage,
    decimal StockQuantity,
    decimal MinimumStockLevel,
    string? Supplier,
    string? SupplierId,
    string? Description,
    string? Notes,
    string? ImageUrl,
    bool? IsStockAlertEnabled,
    IReadOnlyList<ProductComponentInput>? Components,
    decimal? OpeningStock = null,
    decimal? MinimumStock = null);

public sealed record UpdateProductRequest(
    string Name,
    string? Sku,
    string? Barcode,
    string? PartNumber,
    string? Category,
    string? Brand,
    string? Model,
    string? Unit,
    string? Type,
    decimal CostPrice,
    decimal SalePrice,
    decimal? TaxPercentage,
    decimal MinimumStockLevel,
    string? Supplier,
    string? SupplierId,
    string? Description,
    string? Notes,
    string? ImageUrl,
    bool? IsStockAlertEnabled,
    IReadOnlyList<ProductComponentInput>? Components);

public sealed record AdjustStockRequest(
    decimal? Quantity,
    decimal? CountedQuantity,
    decimal? Delta,
    string? Reason,
    string? ReferenceId,
    string? ReferenceType,
    string? Type,
    decimal? ExpectedPreviousStock);

