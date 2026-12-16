using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Models;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class VehicleModelRepository : IVehicleModelRepository
{
    private readonly ApplicationDbContext _dbContext;

    public VehicleModelRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<VehicleModel?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<VehicleModel>().FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleModel>> GetAllAsync(string? search = null, string? manufacturerId = null, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<VehicleModel>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(manufacturerId))
        {
            var mid = manufacturerId.Trim();
            query = query.Where(m => m.ManufacturerId == mid);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(m => EF.Functions.Like(m.Name, $"%{term}%"));
        }

        return await query.OrderBy(m => m.Name).ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<VehicleModel> Items, int TotalCount)> GetPagedAsync(
        string? search, string? manufacturerId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<VehicleModel>().AsQueryable();
        if (!string.IsNullOrWhiteSpace(manufacturerId))
        {
            var mid = manufacturerId.Trim();
            query = query.Where(m => m.ManufacturerId == mid);
        }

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

    public async Task<bool> ExistsByNameAsync(string name, string manufacturerId, string? excludeId = null, CancellationToken cancellationToken = default)
    {
        var trimmed = name.Trim();
        var mid = manufacturerId.Trim();
        return await _dbContext.Set<VehicleModel>().AnyAsync(
            m => m.Name == trimmed && m.ManufacturerId == mid && (excludeId == null || m.Id != excludeId),
            cancellationToken);
    }

    public async Task AddAsync(VehicleModel model, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<VehicleModel>().AddAsync(model, cancellationToken);
    }

    public void Remove(VehicleModel model)
    {
        _dbContext.Set<VehicleModel>().Remove(model);
    }
}

