using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Reminders;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class ServiceReminderRepository : IServiceReminderRepository
{
    private readonly ApplicationDbContext _dbContext;

    public ServiceReminderRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<ServiceReminder?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<ServiceReminder>().FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<ServiceReminder>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Set<ServiceReminder>()
            .AsNoTracking()
            .OrderBy(r => r.DueDate)
            .ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<ServiceReminder> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, string? type, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<ServiceReminder>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var st = status.Trim();
            query = query.Where(r => r.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(type) && !type.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var t = type.Trim();
            query = query.Where(r => r.Type == t);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(r =>
                (r.ClientName != null && EF.Functions.Like(r.ClientName, $"%{term}%")) ||
                (r.VehicleName != null && EF.Functions.Like(r.VehicleName, $"%{term}%")) ||
                EF.Functions.Like(r.Type, $"%{term}%") ||
                (r.CustomLabel != null && EF.Functions.Like(r.CustomLabel, $"%{term}%")) ||
                (r.Notes != null && EF.Functions.Like(r.Notes, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(r => r.DueDate)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task AddAsync(ServiceReminder reminder, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<ServiceReminder>().AddAsync(reminder, cancellationToken);
    }

    public void Remove(ServiceReminder reminder)
    {
        _dbContext.Set<ServiceReminder>().Remove(reminder);
    }
}

