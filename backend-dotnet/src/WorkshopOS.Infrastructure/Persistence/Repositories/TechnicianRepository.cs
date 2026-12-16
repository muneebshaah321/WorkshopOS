using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Technicians;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the Technician repository. Search covers the
/// fields the list page's box matches on (name, designation, speciality, phone,
/// e-mail) and the status filter backs the Active / Inactive tabs.
/// </summary>
internal sealed class TechnicianRepository : ITechnicianRepository
{
    private readonly ApplicationDbContext _context;

    public TechnicianRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<Technician?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        _context.Technicians.FirstOrDefaultAsync(technician => technician.Id == id, cancellationToken);

    public async Task<(IReadOnlyList<Technician> Items, int TotalCount)> GetPagedAsync(
        string? search,
        TechnicianStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Technicians.AsNoTracking();

        if (status.HasValue)
        {
            query = query.Where(technician => technician.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(technician =>
                EF.Functions.Like(technician.Name, pattern) ||
                EF.Functions.Like(technician.Designation, pattern) ||
                (technician.Speciality != null && EF.Functions.Like(technician.Speciality, pattern)) ||
                EF.Functions.Like(technician.Phone, pattern) ||
                (technician.Email != null && EF.Functions.Like(technician.Email, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(technician => technician.Name)
            .ThenBy(technician => technician.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<(int Total, int Active, int HourlyPaid)> GetStatsAsync(
        CancellationToken cancellationToken = default)
    {
        var row = await _context.Technicians
            .AsNoTracking()
            .GroupBy(technician => 1)
            .Select(group => new
            {
                Total = group.Count(),
                Active = group.Count(technician => technician.Status == TechnicianStatus.Active),
                HourlyPaid = group.Count(technician => technician.IsHourlyPaid),
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? (0, 0, 0)
            : (row.Total, row.Active, row.HourlyPaid);
    }

    public async Task<IReadOnlyList<Technician>> GetByIdsAsync(
        IReadOnlyCollection<string> ids,
        CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        return await _context.Technicians
            .AsNoTracking()
            .Where(technician => ids.Contains(technician.Id))
            .OrderBy(technician => technician.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(Technician technician, CancellationToken cancellationToken = default) =>
        await _context.Technicians.AddAsync(technician, cancellationToken);

    public void Remove(Technician technician) => _context.Technicians.Remove(technician);
}
