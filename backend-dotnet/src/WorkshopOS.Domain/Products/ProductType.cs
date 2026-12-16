using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Products;

/// <summary>
/// What a product <em>is</em> for the workshop's purposes, which decides
/// whether it holds stock at all:
///
/// <list type="bullet">
/// <item><description><see cref="Part"/> — a physical item kept on the shelf
/// (oil, filters, rotors). The only kind that carries a stock balance.</description></item>
/// <item><description><see cref="Service"/> — labour or a procedure sold by
/// the hour (legacy <c>prod_11</c>, "Standard Diagnostic &amp; Mechanical
/// Labor Rate"). Never stocked, never movement-eligible.</description></item>
/// <item><description><see cref="Bundle"/> — a combo package that expands into
/// its component products when it is quoted, so its own stock is the sum of
/// its parts rather than a balance of its own.</description></item>
/// </list>
///
/// The UI labels are what the frontend stores and filters on ("Storable",
/// "Service", "Bundle"), so those are the persisted strings; <c>Part</c> is
/// the domain's name for the label "Storable" because "storable" describes the
/// behaviour while "part" describes the thing.
/// </summary>
public enum ProductType
{
    Part = 0,
    Service = 1,
    Bundle = 2,
}

public static class ProductTypeMapper
{
    /// <summary>The label the inventory and product screens show for a stocked part.</summary>
    public const string PartLabel = "Storable";

    public const string ServiceLabel = "Service";

    public const string BundleLabel = "Bundle";

    private static readonly Dictionary<string, ProductType> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["storable"] = ProductType.Part,
        ["part"] = ProductType.Part,
        ["parts"] = ProductType.Part,
        ["physical"] = ProductType.Part,
        ["product"] = ProductType.Part,
        ["service"] = ProductType.Service,
        ["labour"] = ProductType.Service,
        ["labor"] = ProductType.Service,
        ["bundle"] = ProductType.Bundle,
        ["combo"] = ProductType.Bundle,
        ["package"] = ProductType.Bundle,
        ["kit"] = ProductType.Bundle,
    };

    public static string ToLabel(this ProductType type) => type switch
    {
        ProductType.Service => ServiceLabel,
        ProductType.Bundle => BundleLabel,
        _ => PartLabel,
    };

    public static bool TryFromLabel(string? label, out ProductType type)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            type = parsed;
            return true;
        }

        type = ProductType.Part;
        return false;
    }

    /// <summary>Blank or unknown values read as a stocked part — the list page's default row.</summary>
    public static ProductType FromLabelOrDefault(string? label) =>
        TryFromLabel(label, out var type) ? type : ProductType.Part;

    /// <summary>Used where a typo must not silently become "Storable".</summary>
    public static ProductType ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var type),
            "Product type must be one of: Storable, Service, Bundle.");

        return type;
    }

    /// <summary>Only physical parts keep a stock balance of their own.</summary>
    public static bool CarriesStock(ProductType type) => type == ProductType.Part;
}

/// <summary>
/// How much of a product is on the shelf relative to its own minimum. Derived
/// from the stock figures rather than stored, so a movement can never leave a
/// stale badge behind.
/// </summary>
public enum StockStatus
{
    InStock = 0,
    Low = 1,
    OutOfStock = 2,
}

public static class StockStatusMapper
{
    private static readonly Dictionary<string, StockStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["in_stock"] = StockStatus.InStock,
        ["instock"] = StockStatus.InStock,
        ["healthy"] = StockStatus.InStock,
        ["in stock"] = StockStatus.InStock,
        ["low"] = StockStatus.Low,
        ["low_stock"] = StockStatus.Low,
        ["lowstock"] = StockStatus.Low,
        ["out_of_stock"] = StockStatus.OutOfStock,
        ["outofstock"] = StockStatus.OutOfStock,
        ["out of stock"] = StockStatus.OutOfStock,
        ["zero"] = StockStatus.OutOfStock,
    };

    public static string ToLabel(this StockStatus status) => status switch
    {
        StockStatus.Low => "low",
        StockStatus.OutOfStock => "out_of_stock",
        _ => "in_stock",
    };

    public static bool TryFromLabel(string? label, out StockStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = StockStatus.InStock;
        return false;
    }

    public static StockStatus ParseRequired(string? label)
    {
        Guard.AggregateShouldSatisfy(
            TryFromLabel(label, out var status),
            "Stock status must be one of: in_stock, low, out_of_stock.");

        return status;
    }
}
