using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the Estimate repository: paged listing with
/// free-text search (number, client/vehicle names, notes), status filter,
/// inspection lookup and the full-list read behind the stats card.
/// </summary>
internal sealed class EstimateRepository : IEstimateRepository
{
    private readonly ApplicationDbContext _context;

    public EstimateRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<Estimate?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        _context.Estimates.FirstOrDefaultAsync(estimate => estimate.Id == id, cancellationToken);

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = $"EST-{DateTime.UtcNow.Year}-";
        var numbers = await _context.Estimates
            .AsNoTracking()
            .Where(estimate => estimate.EstimateNumber.StartsWith(prefix))
            .Select(estimate => estimate.EstimateNumber)
            .ToListAsync(cancellationToken);
        var highest = numbers
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.Estimate)
            .Max();
        return SequenceNumbers.Format(prefix, highest + 1, padding: 4);
    }

    public async Task<(IReadOnlyList<Estimate> Items, int TotalCount)> GetPagedAsync(
        string? search,
        EstimateStatus? status,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Estimates.AsNoTracking();

        if (status.HasValue)
        {
            query = query.Where(estimate => estimate.Status == status.Value);
        }

        if (clientId.HasValue)
        {
            query = query.Where(estimate => estimate.ClientId == clientId.Value);
        }

        if (vehicleId.HasValue)
        {
            query = query.Where(estimate => estimate.VehicleId == vehicleId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(estimate =>
                EF.Functions.Like(estimate.EstimateNumber, pattern) ||
                EF.Functions.Like(estimate.ClientName, pattern) ||
                EF.Functions.Like(estimate.VehicleName, pattern) ||
                (estimate.Notes != null && EF.Functions.Like(estimate.Notes, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(estimate => estimate.CreatedAtUtc)
            .ThenBy(estimate => estimate.EstimateNumber)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<Estimate?> GetByInspectionIdAsync(Guid inspectionId, CancellationToken cancellationToken = default) =>
        await _context.Estimates
            .AsNoTracking()
            .Where(estimate => estimate.InspectionId == inspectionId)
            .OrderByDescending(estimate => estimate.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<Estimate>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await _context.Estimates
            .AsNoTracking()
            .OrderByDescending(estimate => estimate.CreatedAtUtc)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(Estimate estimate, CancellationToken cancellationToken = default) =>
        await _context.Estimates.AddAsync(estimate, cancellationToken);

    public void Remove(Estimate estimate) => _context.Estimates.Remove(estimate);
}
