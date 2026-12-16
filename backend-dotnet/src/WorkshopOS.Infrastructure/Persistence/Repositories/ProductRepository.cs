using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of <see cref="IProductRepository"/>.
/// </summary>
public sealed class ProductRepository : IProductRepository
{
    private readonly ApplicationDbContext _dbContext;

    public ProductRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Product?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Product>()
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Product>> GetByIdsAsync(
        IReadOnlyCollection<string> ids,
        CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0) return Array.Empty<Product>();
        return await _dbContext.Set<Product>()
            .Where(p => ids.Contains(p.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<Product> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? category,
        ProductType? type,
        StockStatus? stockStatus,
        bool lowStockOnly,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Product>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                EF.Functions.Like(p.Name, $"%{term}%") ||
                (p.Sku != null && EF.Functions.Like(p.Sku, $"%{term}%")) ||
                (p.Barcode != null && EF.Functions.Like(p.Barcode, $"%{term}%")) ||
                (p.PartNumber != null && EF.Functions.Like(p.PartNumber, $"%{term}%")) ||
                (p.Brand != null && EF.Functions.Like(p.Brand, $"%{term}%")) ||
                (p.Model != null && EF.Functions.Like(p.Model, $"%{term}%")) ||
                (p.Supplier != null && EF.Functions.Like(p.Supplier, $"%{term}%")) ||
                EF.Functions.Like(p.Category, $"%{term}%"));
        }

        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var cat = category.Trim();
            query = query.Where(p => p.Category == cat);
        }

        if (type.HasValue)
        {
            query = query.Where(p => p.Type == type.Value);
        }

        if (lowStockOnly)
        {
            query = query.Where(p => p.Type == ProductType.Part && p.StockQuantity <= p.MinimumStockLevel);
        }
        else if (stockStatus.HasValue)
        {
            switch (stockStatus.Value)
            {
                case StockStatus.OutOfStock:
                    query = query.Where(p => p.Type == ProductType.Part && p.StockQuantity <= 0);
                    break;
                case StockStatus.Low:
                    query = query.Where(p => p.Type == ProductType.Part && p.StockQuantity > 0 && p.StockQuantity <= p.MinimumStockLevel);
                    break;
                case StockStatus.InStock:
                    query = query.Where(p => p.Type == ProductType.Part && p.StockQuantity > p.MinimumStockLevel);
                    break;
            }
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderBy(p => p.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<IReadOnlyList<Product>> GetLowStockAsync(int? limit, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Product>()
            .Where(p => p.Type == ProductType.Part && p.StockQuantity <= p.MinimumStockLevel)
            .OrderBy(p => p.StockQuantity - p.MinimumStockLevel);

        if (limit.HasValue && limit.Value > 0)
        {
            return await query.Take(limit.Value).ToListAsync(cancellationToken);
        }

        return await query.ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<string>> GetCategoriesAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Set<Product>()
            .Select(p => p.Category)
            .Where(c => c != null && c != "")
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync(cancellationToken);
    }

    public async Task<ProductStatistics> GetStatisticsAsync(CancellationToken cancellationToken = default)
    {
        var all = await _dbContext.Set<Product>().ToListAsync(cancellationToken);

        int total = all.Count;
        int storable = all.Count(p => p.Type == ProductType.Part);
        int services = all.Count(p => p.Type == ProductType.Service);
        int bundles = all.Count(p => p.Type == ProductType.Bundle);

        var storableProducts = all.Where(p => p.Type == ProductType.Part).ToList();

        int inStock = storableProducts.Count(p => p.StockQuantity > p.MinimumStockLevel);
        int lowStock = storableProducts.Count(p => p.StockQuantity > 0 && p.StockQuantity <= p.MinimumStockLevel);
        int outOfStock = storableProducts.Count(p => p.StockQuantity <= 0);

        decimal totalStockUnits = storableProducts.Sum(p => p.StockQuantity);
        decimal totalStockValue = storableProducts.Sum(p => p.StockQuantity * p.CostPrice);
        decimal totalRetailValue = storableProducts.Sum(p => p.StockQuantity * p.SalePrice);
        decimal totalReservedUnits = storableProducts.Sum(p => p.ReservedQuantity);

        return new ProductStatistics(
            total,
            storable,
            services,
            bundles,
            inStock,
            lowStock,
            outOfStock,
            totalStockUnits,
            totalStockValue,
            totalRetailValue,
            totalReservedUnits);
    }

    public async Task<IReadOnlyList<CategoryStockValue>> GetValueByCategoryAsync(CancellationToken cancellationToken = default)
    {
        var storable = await _dbContext.Set<Product>()
            .Where(p => p.Type == ProductType.Part)
            .ToListAsync(cancellationToken);

        return storable
            .GroupBy(p => p.Category)
            .Select(g => new CategoryStockValue(
                g.Key,
                g.Count(),
                g.Sum(p => p.StockQuantity),
                g.Sum(p => p.StockQuantity * p.CostPrice),
                g.Sum(p => p.StockQuantity * p.SalePrice)))
            .OrderBy(c => c.Category)
            .ToList();
    }

    public async Task<bool> SkuExistsAsync(string sku, string? excludeProductId = null, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(sku)) return false;
        var trimmed = sku.Trim();

        return await _dbContext.Set<Product>().AnyAsync(p =>
            p.Sku != null && p.Sku == trimmed && (excludeProductId == null || p.Id != excludeProductId),
            cancellationToken);
    }

    public async Task<IReadOnlyList<string>> GetBundleNamesContainingAsync(string productId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(productId)) return Array.Empty<string>();

        // Load bundles and check components in memory
        var bundles = await _dbContext.Set<Product>()
            .Where(p => p.Type == ProductType.Bundle)
            .ToListAsync(cancellationToken);

        return bundles
            .Where(b => b.Components.Any(c => c.ProductId == productId))
            .Select(b => b.Name)
            .ToList();
    }

    public async Task AddAsync(Product product, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Product>().AddAsync(product, cancellationToken);
    }

    public void Remove(Product product)
    {
        _dbContext.Set<Product>().Remove(product);
    }
}

