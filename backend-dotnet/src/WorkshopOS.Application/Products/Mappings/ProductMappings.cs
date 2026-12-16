using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Mappings;

internal static class ProductMappings
{
    /// <summary>
    /// Maps the catalogue row with its live stock figures. The derived values
    /// come off the aggregate rather than being recomputed here — that is the
    /// point of putting them on the aggregate in the first place.
    /// </summary>
    public static ProductDto ToDto(this Product product) => new(
        product.Id,
        product.Name,
        product.Sku,
        product.Barcode,
        product.PartNumber,
        product.Category,
        product.Brand,
        product.Model,
        product.Unit,
        product.Type.ToLabel(),
        product.CarriesStock,
        product.CostPrice,
        product.SalePrice,
        product.TaxPercentage,
        product.StockQuantity,
        product.MinimumStockLevel,
        product.ReservedQuantity,
        product.AvailableQuantity,
        product.Status.ToLabel(),
        product.IsLowStock,
        product.IsOutOfStock,
        product.Deficit,
        product.StockValue,
        product.TotalValue,
        product.Supplier,
        product.SupplierId,
        product.Description,
        product.Notes,
        product.ImageUrl,
        product.IsStockAlertEnabled,
        product.Components
            .Select(component => new ProductComponentDto(component.ProductId, component.Quantity, component.Kind))
            .ToList(),
        product.CreatedAtUtc,
        product.UpdatedAtUtc);

    /// <summary>
    /// Maps the reorder row. The recommended order is the deficit plus one
    /// reorder point's worth of headroom, rounded up to a whole unit — the
    /// figure the alerts tab prints, computed once on the server so the
    /// reminder e-mail and the screen never disagree.
    /// </summary>
    public static LowStockAlertDto ToAlertDto(this Product product)
    {
        var headroom = Math.Ceiling(product.MinimumStockLevel / 4m);
        var recommended = Math.Ceiling(product.Deficit + headroom);

        return new LowStockAlertDto(
            product.Id,
            product.Name,
            product.Sku,
            product.Category,
            product.Unit,
            product.StockQuantity,
            product.MinimumStockLevel,
            product.ReservedQuantity,
            product.AvailableQuantity,
            product.Deficit,
            recommended,
            product.Status.ToLabel(),
            product.StockValue,
            product.Supplier,
            product.IsStockAlertEnabled);
    }

    public static ProductStatsDto ToDto(this ProductStatistics statistics) => new(
        statistics.Total,
        statistics.Storable,
        statistics.Services,
        statistics.Bundles,
        statistics.InStock,
        statistics.LowStock,
        statistics.OutOfStock,
        statistics.TotalStockUnits,
        statistics.TotalReservedUnits,
        Math.Round(statistics.TotalStockUnits - statistics.TotalReservedUnits, 3, MidpointRounding.AwayFromZero),
        statistics.TotalStockValue,
        statistics.TotalRetailValue,
        statistics.LowStock + statistics.OutOfStock);}
