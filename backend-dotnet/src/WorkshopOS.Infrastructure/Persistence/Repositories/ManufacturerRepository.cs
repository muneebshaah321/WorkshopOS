using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Manufacturers;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class ManufacturerRepository : IManufacturerRepository
{
    private readonly ApplicationDbContext _dbContext;

    public ManufacturerRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Manufacturer?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Manufacturer>().FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Manufacturer>> GetAllAsync(string? search = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Manufacturer>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(m => EF.Functions.Like(m.Name, $"%{term}%"));
        }

        return await query.OrderBy(m => m.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<Manufacturer> Items, int TotalCount)> GetPagedAsync(
        string? search, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Manufacturer>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(m => EF.Functions.Like(m.Name, $"%{term}%"));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(m => m.Name)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task<bool> ExistsByNameAsync(string name, string? excludeId = null, CancellationToken cancellationToken = default)
    {
        var trimmed = name.Trim();
        return await _dbContext.Set<Manufacturer>().AnyAsync(
            m => m.Name == trimmed && (excludeId == null || m.Id != excludeId),
            cancellationToken);
    }

    public async Task AddAsync(Manufacturer manufacturer, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Manufacturer>().AddAsync(manufacturer, cancellationToken);
    }

    public void Remove(Manufacturer manufacturer)
    {
        _dbContext.Set<Manufacturer>().Remove(manufacturer);
    }
}

