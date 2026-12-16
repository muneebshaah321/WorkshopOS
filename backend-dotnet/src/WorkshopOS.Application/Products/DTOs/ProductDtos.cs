namespace WorkshopOS.Application.Products.DTOs;

/// <summary>
/// A catalogue entry as the product and inventory screens consume it: the
/// fields the form edits plus the stock figures the tables colour by. The
/// derived values (<see cref="StockStatus"/>, <see cref="Deficit"/>,
/// <see cref="StockValue"/>) are computed server-side from the same rules the
/// badges use, so a list page never has to re-derive them and cannot disagree
/// with the shelf.
/// </summary>
public sealed record ProductDto(
    string Id,
    string Name,
    string? Sku,
    string? Barcode,
    string? PartNumber,
    string Category,
    string? Brand,
    string? Model,
    string Unit,
    string Type,
    bool CarriesStock,
    decimal CostPrice,
    decimal SalePrice,
    decimal TaxPercentage,
    decimal StockQuantity,
    decimal MinimumStockLevel,
    decimal ReservedQuantity,
    decimal AvailableQuantity,
    string StockStatus,
    bool IsLowStock,
    bool IsOutOfStock,
    decimal Deficit,
    decimal StockValue,
    decimal TotalValue,
    string? Supplier,
    string? SupplierId,
    string? Description,
    string? Notes,
    string? ImageUrl,
    bool IsStockAlertEnabled,
    IReadOnlyList<ProductComponentDto> Components,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>One component line of a bundle (the product it consumes and how much).</summary>
public sealed record ProductComponentDto(string ProductId, decimal Quantity, string Kind);

/// <summary>
/// Counts behind the Products and Inventory stat cards. Split so both pages
/// read one call: the catalogue totals on top, the shelf condition below, the
/// money at the bottom.
/// </summary>
public sealed record ProductStatsDto(
    int TotalProducts,
    int StorableProducts,
    int ServiceProducts,
    int BundleProducts,
    int InStockCount,
    int LowStockCount,
    int OutOfStockCount,
    decimal TotalStockUnits,
    decimal TotalReservedUnits,
    decimal TotalAvailableUnits,
    decimal TotalStockValue,
    decimal TotalRetailValue,
    int NeedsAttentionCount);

/// <summary>
/// One row of the reorder list: what is short, by how much, and what to order.
/// Ordered by deficit, worst first, because the workshop buys in that order.
/// </summary>
public sealed record LowStockAlertDto(
    string Id,
    string Name,
    string? Sku,
    string Category,
    string Unit,
    decimal StockQuantity,
    decimal MinimumStockLevel,
    decimal ReservedQuantity,
    decimal AvailableQuantity,
    decimal Deficit,
    decimal RecommendedOrderQuantity,
    string StockStatus,
    decimal StockValue,
    string? Supplier,
    bool IsStockAlertEnabled);

/// <summary>Valuation of the shelf, in total and per category.</summary>
public sealed record StockValueSummaryDto(
    decimal TotalStockValue,
    decimal TotalRetailValue,
    decimal TotalStockUnits,
    decimal TotalReservedUnits,
    int ProductCount,
    int StorableCount,
    int LowStockCount,
    int OutOfStockCount,
    IReadOnlyList<CategoryStockValueDto> Categories);

/// <summary>What one category of the catalogue is worth.</summary>
public sealed record CategoryStockValueDto(
    string Category,
    int ProductCount,
    decimal StockUnits,
    decimal StockValue,
    decimal RetailValue);
