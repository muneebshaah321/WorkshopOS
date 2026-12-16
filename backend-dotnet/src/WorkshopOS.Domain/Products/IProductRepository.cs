using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Products;

/// <summary>
/// Repository contract for the Product aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
///
/// The reads are shaped around the three screens that use them: the product
/// picker (paged + filtered), the reorder alerts (deficit-ordered) and the
/// stat cards (server-side aggregates, so a workshop with 40 000 parts does
/// not download them to count four numbers).
/// </summary>
public interface IProductRepository
{
    /// <summary>Loads one product by its business key ("prod_1", "item_…").</summary>
    Task<Product?> GetByIdAsync(string id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Loads a known set of products. Used by multi-line stock operations,
    /// which need every row of one request up front and tracked, so a bad line
    /// can be rejected before anything is written.
    /// </summary>
    Task<IReadOnlyList<Product>> GetByIdsAsync(
        IReadOnlyCollection<string> ids,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// One page of the catalogue, narrowed by free-text search (name, SKU,
    /// barcode, part number, brand, model, supplier, category), category,
    /// product type and stock status.
    /// </summary>
    /// <param name="lowStockOnly">Keeps only products at or below their reorder point (services are never listed).</param>
    Task<(IReadOnlyList<Product> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? category,
        ProductType? type,
        StockStatus? stockStatus,
        bool lowStockOnly,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Products at or below their minimum, worst deficit first — the reorder
    /// list behind the alerts tab, the dashboard banner and the reminders.
    /// Only stocked items qualify: a service has no shelf to be short of.
    /// </summary>
    /// <param name="limit">Caps the list for the dashboard rail; null returns every row.</param>
    Task<IReadOnlyList<Product>> GetLowStockAsync(int? limit, CancellationToken cancellationToken = default);

    /// <summary>Category names present in the catalogue, for the filter dropdowns.</summary>
    Task<IReadOnlyList<string>> GetCategoriesAsync(CancellationToken cancellationToken = default);

    /// <summary>Everything behind the Products / Inventory stat cards.</summary>
    Task<ProductStatistics> GetStatisticsAsync(CancellationToken cancellationToken = default);

    /// <summary>Stock value grouped per category, for the valuation summary.</summary>
    Task<IReadOnlyList<CategoryStockValue>> GetValueByCategoryAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// True when another catalogue entry already uses the SKU. Comparison is
    /// case-insensitive; blank SKUs never collide.
    /// </summary>
    Task<bool> SkuExistsAsync(string sku, string? excludeProductId = null, CancellationToken cancellationToken = default);

    /// <summary>
    /// Names of the bundles whose component list contains the product — the
    /// second half of "is this part still used by anything?".
    /// </summary>
    Task<IReadOnlyList<string>> GetBundleNamesContainingAsync(string productId, CancellationToken cancellationToken = default);

    /// <summary>Appends a new product. The key is assigned in code, never generated.</summary>
    Task AddAsync(Product product, CancellationToken cancellationToken = default);

    /// <summary>Removes a product. Callers run the deletion guards first.</summary>
    void Remove(Product product);
}

/// <summary>
/// Counts for the Products and Inventory stat cards. Split between what the
/// shelf holds and what the money in it is worth, because the cards disagree
/// on which they need.
/// </summary>
/// <param name="Total">Catalogue entries of every kind.</param>
/// <param name="Storable">Physical parts.</param>
/// <param name="Services">Labour / procedure items.</param>
/// <param name="Bundles">Combo packages.</param>
/// <param name="InStock">Parts above their reorder point.</param>
/// <param name="LowStock">Parts at or below their reorder point but not empty.</param>
/// <param name="OutOfStock">Parts with nothing on the shelf.</param>
/// <param name="TotalStockUnits">Units on the shelf across every part.</param>
/// <param name="TotalStockValue">Cost value of that stock.</param>
/// <param name="TotalRetailValue">Shelf price of that stock.</param>
/// <param name="TotalReservedUnits">Units promised to open documents.</param>
public readonly record struct ProductStatistics(
    int Total,
    int Storable,
    int Services,
    int Bundles,
    int InStock,
    int LowStock,
    int OutOfStock,
    decimal TotalStockUnits,
    decimal TotalStockValue,
    decimal TotalRetailValue,
    decimal TotalReservedUnits);

/// <summary>What one category's stock is worth, for the valuation table.</summary>
public readonly record struct CategoryStockValue(
    string Category,
    int ProductCount,
    decimal StockUnits,
    decimal StockValue,
    decimal RetailValue);
