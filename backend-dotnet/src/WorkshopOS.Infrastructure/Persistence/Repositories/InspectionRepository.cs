using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the Inspection repository: paged listing with
/// free-text search (reference, client/vehicle names, notes,
/// recommendations), overall-status filter and client/vehicle identity
/// filters (vehicle history).
/// </summary>
internal sealed class InspectionRepository : IInspectionRepository
{
    private readonly ApplicationDbContext _context;

    public InspectionRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<Inspection?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        _context.Inspections.FirstOrDefaultAsync(inspection => inspection.Id == id, cancellationToken);

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        const string prefix = "INS-";
        var numbers = await _context.Inspections
            .AsNoTracking()
            .Where(inspection => inspection.SequenceNumber.StartsWith(prefix))
            .Select(inspection => inspection.SequenceNumber)
            .ToListAsync(cancellationToken);
        var highest = numbers
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.Inspection)
            .Max();
        return SequenceNumbers.Format(prefix, highest + 1, padding: 3);
    }

    public async Task<(IReadOnlyList<Inspection> Items, int TotalCount)> GetPagedAsync(
        string? search,
        InspectionOverallStatus? overall,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Inspections.AsNoTracking();

        if (overall.HasValue)
        {
            query = query.Where(inspection => inspection.OverallStatus == overall.Value);
        }

        if (clientId.HasValue)
        {
            query = query.Where(inspection => inspection.ClientId == clientId.Value);
        }

        if (vehicleId.HasValue)
        {
            query = query.Where(inspection => inspection.VehicleId == vehicleId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(inspection =>
                EF.Functions.Like(inspection.SequenceNumber, pattern) ||
                EF.Functions.Like(inspection.ClientName, pattern) ||
                EF.Functions.Like(inspection.VehicleName, pattern) ||
                (inspection.Notes != null && EF.Functions.Like(inspection.Notes, pattern)) ||
                (inspection.Recommendations != null && EF.Functions.Like(inspection.Recommendations, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(inspection => inspection.InspectedAtUtc)
            .ThenByDescending(inspection => inspection.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task AddAsync(Inspection inspection, CancellationToken cancellationToken = default) =>
        await _context.Inspections.AddAsync(inspection, cancellationToken);

    public void Remove(Inspection inspection) => _context.Inspections.Remove(inspection);
}
