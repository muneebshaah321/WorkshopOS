using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Suppliers;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class SupplierRepository : ISupplierRepository
{
    private readonly ApplicationDbContext _dbContext;

    public SupplierRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Supplier?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Supplier>().FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Supplier>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Supplier>().AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(s =>
                EF.Functions.Like(s.Name, $"%{term}%") ||
                (s.Company != null && EF.Functions.Like(s.Company, $"%{term}%")) ||
                (s.Email != null && EF.Functions.Like(s.Email, $"%{term}%")) ||
                (s.Phone != null && EF.Functions.Like(s.Phone, $"%{term}%")));
        }

        return await query.OrderBy(s => s.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<Supplier> Items, int TotalCount)> GetPagedAsync(
        string? search, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Supplier>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(s =>
                EF.Functions.Like(s.Name, $"%{term}%") ||
                (s.Company != null && EF.Functions.Like(s.Company, $"%{term}%")) ||
                (s.Email != null && EF.Functions.Like(s.Email, $"%{term}%")) ||
                (s.Phone != null && EF.Functions.Like(s.Phone, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(s => s.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(Supplier supplier, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Supplier>().AddAsync(supplier, cancellationToken);
    }

    public void Remove(Supplier supplier)
    {
        _dbContext.Set<Supplier>().Remove(supplier);
    }
}

