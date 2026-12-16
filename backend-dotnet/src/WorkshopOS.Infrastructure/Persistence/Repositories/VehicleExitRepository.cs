using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.VehicleExits;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class VehicleExitRepository : IVehicleExitRepository
{
    private readonly ApplicationDbContext _dbContext;

    public VehicleExitRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<VehicleExit?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<VehicleExit>().FirstOrDefaultAsync(e => e.Id == id, cancellationToken);
    }

    public async Task<VehicleExit?> GetByGatePassNumberAsync(string gatePassNumber, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(gatePassNumber)) return null;
        return await _dbContext.Set<VehicleExit>().FirstOrDefaultAsync(e => e.GatePassNumber == gatePassNumber, cancellationToken);
    }

    public async Task<(IReadOnlyList<VehicleExit> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<VehicleExit>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var st = status.Trim();
            query = query.Where(e => e.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(e =>
                EF.Functions.Like(e.GatePassNumber, $"%{term}%") ||
                (e.ClientName != null && EF.Functions.Like(e.ClientName, $"%{term}%")) ||
                (e.VehicleName != null && EF.Functions.Like(e.VehicleName, $"%{term}%")) ||
                (e.Notes != null && EF.Functions.Like(e.Notes, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(e => e.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task<string> NextGatePassNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = SequenceNumbers.YearPrefix("GP");
        var existing = await _dbContext.Set<VehicleExit>()
            .AsNoTracking()
            .Where(e => e.GatePassNumber.StartsWith(prefix))
            .Select(e => e.GatePassNumber)
            .ToListAsync(cancellationToken);

        return SequenceNumbers.Next(existing, prefix, seed: 90, padding: 4);
    }

    public async Task AddAsync(VehicleExit vehicleExit, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<VehicleExit>().AddAsync(vehicleExit, cancellationToken);
    }

    public void Remove(VehicleExit vehicleExit)
    {
        _dbContext.Set<VehicleExit>().Remove(vehicleExit);
    }
}

