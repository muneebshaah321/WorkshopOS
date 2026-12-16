using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Packages;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class PackageRepository : IPackageRepository
{
    private readonly ApplicationDbContext _dbContext;

    public PackageRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Package?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Package>().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Package>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Package>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p => EF.Functions.Like(p.Name, $"%{term}%"));
        }

        return await query.OrderBy(p => p.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<Package> Items, int TotalCount)> GetPagedAsync(
        string? search, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Package>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p => EF.Functions.Like(p.Name, $"%{term}%"));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(p => p.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(Package package, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Package>().AddAsync(package, cancellationToken);
    }

    public void Remove(Package package)
    {
        _dbContext.Set<Package>().Remove(package);
    }
}

